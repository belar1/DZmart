# -*- coding: utf-8 -*-
"""
Zimou Express — API مباشر (zimou.express/api)

Endpoint map:
  Auth      Authorization: Bearer <token>
  Verify    GET /v3/user
  Create    POST /v3/packages   -> {error: 0, data: {tracking_code, order_id}}
  Track     GET /v3/packages/{id}  أو  GET /v3/packages/status?tracking_code=
  Label     print_url من بيانات الطرد (PDF URL)
  Cancel    DELETE /v3/packages/bulk

ملاحظات من التوثيق (courier-dz):
  - زيمو موزع طلبات: يسند الشحنة لشريك (يالidine/DHD...) — التتبع يرجع
    tracking_partner_company إضافة إلى tracking_code الخاص به
  - الحالات أرقام status_id 1–118 والخريطة الرقمية هي المرجع — نرسم
    الحالات النهائية الموثقة فقط والبقية تبقى shipped
"""
import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr

BASE_URL = "https://zimou.express/api"

# الحالات النهائية الموثقة فقط — البقية تبقى "shipped" بلا انحدار
STATUS_MAP = {
    "delivered": "delivered",
    "livre": "delivered",
    "returned": "returned",
    "retour": "returned",
    "cancelled": "cancelled",
    "annule": "cancelled",
    "returned_to_sender": "returned",
}


@register_provider
class ZimouProvider(BaseDeliveryProvider):
    """Zimou Express عبر API المباشر v3 — Bearer token"""

    provider_id = "zimou"
    name = "Zimou Express"
    description = "توصيل زيمو — API مباشر v3: موزع طلبات ذكي بين شركاء التوصيل"
    logo = "delivery/zimouexpress.png"
    required_fields = [
        {"key": "api_token", "label": "API Token", "type": "password",
         "placeholder": "توكن زيمو من لوحة التاجر"},
    ]

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.credentials.get('api_token', '')}",
        }

    def _request(self, method, path, json_body=None):
        resp = requests.request(
            method, f"{BASE_URL}{path}",
            json=json_body, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Zimou HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Zimou HTTP {resp.status_code}")
        return data

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """أسعار زيمو تُعاد لكل شريك — نعتمد أسعار البائع اليدوية"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            payload = {
                "first_name": order_data.get("client_name", "").strip() or "زبون",
                "last_name": "",
                "phone": str(order_data.get("phone", "")),
                "address": order_data.get("address", ""),
                "to_wilaya_id": int(order_data.get("wilaya_id") or 0),
                "to_commune": resolve_commune_fr(self.provider_id, order_data.get("wilaya_id"), order_data.get("commune", "")),
                "product_description": order_data.get("product_name", ""),
                "price": float(order_data.get("total") or 0),
                "delivery_type": 2 if order_data.get("delivery_type") == "desk" else 1,
                "order_id": str(order_data.get("external_id", "")),
            }
            if order_data.get("delivery_type") == "desk" and order_data.get("stopdesk_id"):
                payload["stopdesk_id"] = order_data.get("stopdesk_id")
            res = self._request("POST", "/v3/packages", payload)
            data = res.get("data") or {}
            tracking = data.get("tracking_code") or ""
            if res.get("error") not in (0, None) or not tracking:
                raise RuntimeError(res.get("message") or "Zimou: فشل إنشاء الطرد")
            result = {"success": True, "tracking": tracking, "raw": res}
            partner = data.get("delivery_company_tracking_code")
            if partner:
                result["partner_tracking"] = partner
            return result
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            if tracking_id.isdigit():
                order = self._request("GET", f"/v3/packages/{tracking_id}")
                raw = order.get("status_name") or order.get("status") or ""
            else:
                res = self._request(
                    "GET", "/v3/packages/status",
                    params={"tracking_code": tracking_id})
                rows = res if isinstance(res, list) else res.get("data") or []
                row = rows[0] if rows else {}
                raw = row.get("status_name") or row.get("status") or ""
            key = str(raw).strip().lower().replace("é", "e")
            status = STATUS_MAP.get(key)
            if status is None:
                for needle, mapped in STATUS_MAP.items():
                    if needle in key:
                        status = mapped
                        break
            return {"success": True, "status": status or "shipped",
                    "carrier_activity": str(raw), "raw": raw}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def cancel_shipment(self, tracking_id: str) -> dict:
        try:
            self._request("DELETE", "/v3/packages/bulk",
                          {"trackings": [tracking_id]})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        """زيمو يوفر print_url ضمن بيانات الطرد"""
        try:
            order = self._request("GET", f"/v3/packages/{tracking_id}") \
                if tracking_id.isdigit() else \
                self._request("GET", "/v3/packages/status",
                              params={"tracking_code": tracking_id})
            data = order if isinstance(order, dict) else {}
            url = data.get("print_url") or (data.get("data") or {}).get("print_url")
            if not url:
                return {"success": False, "error": "Zimou: لا يوجد ملصق متاح"}
            return {"success": True, "label_url": url, "content_type": "application/pdf"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "/v3/user")
            return {"ok": True, "message": "الاتصال ناجح — التوكن صحيح"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
