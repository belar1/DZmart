# -*- coding: utf-8 -*-
"""
E-COM Delivery — API مباشر (ecom-dz.net)

Endpoint map:
  Auth      headers: Token + Key
  Create    POST Api_v1/Colis    (PascalCase فرنسي)
  Track     GET  Api_v1/Colis/Tracking/{t}
  History   GET  Api_v1/Historique/Tracking/{t}
  Ship      PUT  Api_v1/aExpédier
  Cancel    PUT  Api_v1/Supprimer

ملاحظات من التوثيق (courier-dz):
  - واجهة بنمط Procolis الفرنسي؛ 23 حالة موثقة نرسم أهمها
  - لا يوجد ملصق عبر API (getLabel غير مدعوم) — يطبع من لوحتهم
"""
import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr, resolve_wilaya_fr

BASE_URL = "https://ecom-dz.net"

STATUS_MAP = {
    "livre": "delivered",
    "livree": "delivered",
    "livré": "delivered",
    "retour": "returned",
    "retour fournisseur": "returned",
    "annuler": "cancelled",
    "annule": "cancelled",
    "en préparation": "shipped",
    "au bureau": "shipped",
    "sorti en livraison": "shipped",
    "dispatché": "shipped",
}


@register_provider
class EcomDeliveryProvider(BaseDeliveryProvider):
    """E-COM Delivery عبر API المباشر — توكن + مفتاح، واجهة فرنسية"""

    provider_id = "ecom_delivery"
    name = "E-COM Delivery"
    description = "توصيل إي-كوم — API مباشر: توكن + مفتاح (نمط Procolis الفرنسي)"
    logo = "delivery/ecom_dz.png"
    required_fields = [
        {"key": "token", "label": "Token", "type": "password",
         "placeholder": "التوكن من لوحة E-COM"},
        {"key": "key", "label": "Key", "type": "password",
         "placeholder": "المفتاح من لوحة E-COM"},
    ]

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Token": self.credentials.get("token", ""),
            "Key": self.credentials.get("key", ""),
        }

    def _request(self, method, path, json_body=None):
        resp = requests.request(
            method, f"{BASE_URL}/{path.lstrip('/')}",
            json=json_body, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"E-COM HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"E-COM HTTP {resp.status_code}")
        return data

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """لا جدول أسعار موثق — التسعيرة من أسعار البائع اليدوية"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            payload = {
                "echange": 0,
                "stopdesk": 1 if order_data.get("delivery_type") == "desk" else 0,
                "codeStopdesk": order_data.get("stopdesk_code") or None,
                "nomComplet": order_data.get("client_name", ""),
                "mobile1": str(order_data.get("phone", "")),
                "adresse": order_data.get("address", ""),
                "wilaya": resolve_wilaya_fr(self.provider_id, int(order_data.get("wilaya_id") or 0)),
                "commune": resolve_commune_fr(self.provider_id, order_data.get("wilaya_id"), order_data.get("commune", "")),
                "article": order_data.get("product_name", ""),
                "refArticle": str(order_data.get("external_id", "")),
                "noteFournisseur": order_data.get("note", "") or None,
                "total": float(order_data.get("total") or 0),
                "idExterne": str(order_data.get("external_id", "")),
                "source": "dzmart",
            }
            payload = {k: v for k, v in payload.items() if v is not None}
            res = self._request("POST", "Api_v1/Colis", payload)
            tracking = str(res.get("Tracking") or res.get("tracking")
                           or res.get("TrackingNumber") or "")
            if not tracking:
                raise RuntimeError(res.get("message") or "E-COM: لم يُعد رقم تتبع")
            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            order = self._request("GET", f"Api_v1/Colis/Tracking/{tracking_id}")
            raw = str(order.get("Status") or order.get("status") or order.get("last_status") or "")
            key = raw.strip().lower()
            status = STATUS_MAP.get(key)
            if status is None:
                for needle, mapped in STATUS_MAP.items():
                    if needle in key:
                        status = mapped
                        break
            return {"success": True, "status": status or "shipped",
                    "carrier_activity": raw, "raw": order}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def ship_order(self, tracking_id: str) -> dict:
        """PUT Api_v1/aExpédier — تعليم الطرد جاهزاً للإرسال"""
        try:
            self._request("PUT", "Api_v1/aExpédier", {"Tracking": tracking_id})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def cancel_shipment(self, tracking_id: str) -> dict:
        try:
            self._request("PUT", "Api_v1/Supprimer", {"Tracking": [tracking_id]})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        return {"success": False,
                "error": "E-COM: الطباعة من لوحة الشركة — لا يوجد ملصق عبر API"}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "Api_v1/Commune")
            return {"ok": True, "message": "الاتصال ناجح — التوكن والمفتاح صحيحان"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
