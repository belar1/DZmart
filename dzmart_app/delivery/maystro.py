# -*- coding: utf-8 -*-
"""
Maystro Delivery — API مباشر (b.maystro-delivery.com/api)

Endpoint map:
  Auth      Authorization: Token <token>  (DRF — ليس Bearer)
  Create    POST orders/   {wilaya, commune (رقمي), destination_text,
             customer_phone, customer_name, product_price, delivery_type,
             express, note_to_driver, products:[{product_id, quantity,
             logistical_description}], source, external_order_id}
  Get       GET orders/{id}/
  History   GET orders/history_order/{id}
  Cancel    PATCH orders/{id}/status/  {status: 50}
  Label     POST starter_bordureau/    -> PDF

قواعد حرجة من التوثيق (courier-dz + vargo):
  - createOrder يتطلب product_id من كتالوغ مايسترو — يأتي من إعدادات البائع
  - البلدية رقمية (commune id) — نحللها من getCommunes بمطابقة الاسم
  - الحالات أرقام: 41=Livré، 50=Annulé، 52=Récupéré
"""
import requests
from .base import BaseDeliveryProvider, register_provider

BASE_URL = "https://b.maystro-delivery.com/api"

# حالات مايسترو الرقمية -> حالتنا (الموثقة فقط؛ البقية تبقى shipped)
STATUS_MAP = {
    4: "shipped",       # Créé
    41: "delivered",    # Livré
    50: "cancelled",    # Annulé
    52: "returned",     # Récupéré par le magasin
}


@register_provider
class MaystroProvider(BaseDeliveryProvider):
    """Maystro Delivery عبر API المباشر — DRF Token + كتالوغ منتجات"""

    provider_id = "maystro"
    name = "Maystro Delivery"
    description = "توصيل مايسترو — API مباشر: يتطلب توكن + معرف منتج من كتالوغ مايسترو"
    logo = "delivery/maystro_delivery.png"
    required_fields = [
        {"key": "token", "label": "Access Token", "type": "password",
         "placeholder": "توكن مايسترو (Token — ليس Bearer)"},
        {"key": "product_id", "label": "معرف المنتج في كتالوغ مايسترو", "type": "text",
         "placeholder": "UUID أو معرف المنتج من لوحة مايسترو"},
    ]

    def _base(self):
        base = (self.credentials.get("base_url") or BASE_URL).rstrip("/")
        return base

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            # DRF TokenAuthentication — الصيغة "Token <token>"
            "Authorization": f"Token {self.credentials.get('token', '')}",
        }

    def _request(self, method, path, json_body=None):
        resp = requests.request(
            method, f"{self._base()}{path}",
            json=json_body, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Maystro HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("detail") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Maystro HTTP {resp.status_code}")
        return data

    def _resolve_commune_id(self, wilaya_id, commune_name):
        """بلدية مايسترو رقمية — نطابق اسم بلديتنا ضمن قائمتهم،
        مع ترجمة عربي→لاتيني عبر الجدول المرجعي عندنا عند الحاجة"""
        rows = self._request("GET", "/communes/") or []
        if isinstance(rows, dict):
            rows = rows.get("results") or rows.get("data") or []

        def _match(name):
            wanted = (name or "").strip().lower()
            if not wanted:
                return None
            for row in rows:
                names = {
                    str(row.get("name", "")).strip().lower(),
                    str(row.get("name_ar", "")).strip().lower(),
                    str(row.get("commune_name", "")).strip().lower(),
                }
                if wanted in names:
                    return row.get("id")
            return None

        found = _match(commune_name)
        if found:
            return found
        # الترجمة عبر الجدول المرجعي: اسمنا العربي ← اللاتيني الرسمي
        try:
            from dzmart_app.models import Commune
            code = int(wilaya_id or 0)
            row = (Commune.objects.filter(wilaya_id=code)
                   .filter(name_ar=commune_name.strip()).first()
                   or Commune.objects.filter(wilaya_id=code)
                   .filter(name_fr__iexact=commune_name.strip()).first())
            if row:
                found = _match(row.name_fr)
                if found:
                    return found
        except Exception:  # noqa: BLE001 — الجدول المرجعي مساعد لا حاجز
            pass
        raise RuntimeError(
            f"Maystro: لم أجد بلدية '{commune_name}' في قائمة مايسترو للولاية {wilaya_id}")

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """مايسترو لا توفر جدول ولايات — التسعيرة من أسعار البائع اليدوية"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            token_ok = bool(self.credentials.get("token"))
            product_id = self.credentials.get("product_id", "")
            if not token_ok or not product_id:
                return {"success": False, "tracking": "",
                        "error": "Maystro: توكن ومعرف المنتج من كتالوغ مايسترو مطلوبان"}
            commune_id = self._resolve_commune_id(
                order_data.get("wilaya_id"), order_data.get("commune", ""))
            payload = {
                "wilaya": int(order_data.get("wilaya_id") or 0),
                "commune": commune_id,
                "destination_text": order_data.get("address", ""),
                "customer_phone": str(order_data.get("phone", "")),
                "customer_name": order_data.get("client_name", ""),
                "product_price": float(order_data.get("total") or 0),
                "delivery_type": 2 if order_data.get("delivery_type") == "desk" else 1,
                "express": False,
                "note_to_driver": order_data.get("note", "") or "",
                "products": [{
                    "product_id": str(product_id),
                    "quantity": 1,
                    "logistical_description": order_data.get("product_name", ""),
                }],
                "source": 4,
                "external_order_id": str(order_data.get("external_id", "")),
            }
            res = self._request("POST", "/orders/", payload)
            tracking = str(res.get("id") or "")
            if not tracking:
                raise RuntimeError(res.get("detail") or "Maystro: لم يُعد معرف طلب")
            display = str(res.get("display_id") or tracking)
            return {"success": True, "tracking": tracking,
                    "display_id": display, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            order = self._request("GET", f"/orders/{tracking_id}/")
            raw_status = order.get("status")
            try:
                status = STATUS_MAP.get(int(raw_status), "shipped")
            except (TypeError, ValueError):
                status = "shipped"
            return {"success": True, "status": status,
                    "carrier_activity": str(raw_status or ""), "raw": order}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def cancel_shipment(self, tracking_id: str) -> dict:
        try:
            self._request("PATCH", f"/orders/{tracking_id}/status/", {"status": 50})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        try:
            resp = requests.post(
                f"{self._base()}/starter_bordureau/",
                json={"orders": [tracking_id]},
                headers=self._headers(), timeout=30,
            )
            if resp.status_code != 200:
                return {"success": False,
                        "error": f"Maystro label HTTP {resp.status_code}"}
            if resp.content[:4] == b"%PDF":
                import base64
                return {"success": True,
                        "label_base64": base64.b64encode(resp.content).decode(),
                        "content_type": "application/pdf"}
            data = resp.json()
            url = data.get("url") or data.get("file")
            if url:
                return {"success": True, "label_url": url}
            return {"success": False, "error": "Maystro: لا يوجد ملصق"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "/products/")
            return {"ok": True, "message": "الاتصال ناجح — التوكن صحيح"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
