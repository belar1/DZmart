# -*- coding: utf-8 -*-
"""
Near Delivery — API مباشر (api.neardelivery.app/api/v1)

Endpoint map:
  Auth      headers: ApiKey + ApiSecret
  Create    POST parcels   {recipient_name, recipient_phone, recipient_wilaya,
             recipient_commune, payment_preference, pickup_location_type,
             buralist_id (إلزامي), recipient_address, reference, items}
  Track     GET track/{tracking}
  History   GET parcels/{tracking}/status-history/sender
  Label     GET sender/parcels/{tracking}/bordereau (PDF)
  Fees      GET sender/delivery-fees
  Cancel    DELETE parcels/{id}

ملاحظات من التوثيق (courier-dz):
  - كل طلب يتطلب buralist_id (نقطة ترحيل/بوراليست) — من getOffices
    أو من إعدادات البائع كمفتاح ثابت
  - الحالات أرقام: 0=Pending … 7=Delivered، 10-15 مسار الإرجاع، 14 مؤكد
"""
import base64

import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr

BASE_URL = "https://api.neardelivery.app/api/v1"

STATUS_MAP = {
    7: "delivered",
    10: "returned", 11: "returned", 12: "returned", 13: "returned",
    14: "returned",   # Return confirmed
    15: "returned",
    0: "shipped", 1: "shipped", 2: "shipped", 3: "shipped",
    4: "shipped", 5: "shipped", 6: "shipped",
}


@register_provider
class NearProvider(BaseDeliveryProvider):
    """Near Delivery عبر API المباشر — مفتاحان + نقطة ترحيل إلزامية"""

    provider_id = "near_delivery"
    name = "Near Delivery"
    description = "توصيل نير — API مباشر: يتطلب مفتاحين + نقطة ترحيل (بوراليست)"
    logo = "delivery/near_delivery.png"
    required_fields = [
        {"key": "api_key", "label": "API Key", "type": "password",
         "placeholder": "مفتاح API من لوحة Near"},
        {"key": "api_secret", "label": "API Secret", "type": "password",
         "placeholder": "المفتاح السري من لوحة Near"},
        {"key": "buralist_id", "label": "معرف نقطة الترحيل (اختياري)", "type": "text",
         "placeholder": "بوراليست ثابت إن تعملين مع نقطة واحدة — وإلا نطابقه آلياً"},
    ]

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "ApiKey": self.credentials.get("api_key", ""),
            "ApiSecret": self.credentials.get("api_secret", ""),
        }

    def _request(self, method, path, json_body=None, params=None):
        resp = requests.request(
            method, f"{BASE_URL}/{path.lstrip('/')}",
            json=json_body, params=params, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Near HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Near HTTP {resp.status_code}")
        return data

    def _resolve_buralist(self, commune_name):
        """buralist_id إلزامي — ثابت من الإعدادات أو مطابقة البلدية في getOffices"""
        fixed = self.credentials.get("buralist_id", "")
        if fixed:
            return int(fixed)
        offices = self._request("GET", "offices") or []
        if isinstance(offices, dict):
            offices = offices.get("results") or offices.get("data") or []
        wanted = (commune_name or "").strip().lower()
        for office in offices:
            names = {
                str(office.get("commune", "")).strip().lower(),
                str(office.get("commune_name", "")).strip().lower(),
                str(office.get("city", "")).strip().lower(),
            }
            if wanted and wanted in names:
                return office.get("id") or office.get("buralist_id")
        raise RuntimeError(
            f"Near: لا توجد نقطة ترحيل لبلدية '{commune_name}' — حدد buralist_id في الإعدادات")

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """الأسعار من sender/delivery-fees — but التسعيرة تعتمد أسعار البائع"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            buralist = self._resolve_buralist(order_data.get("commune", ""))
            payload = {
                "recipient_name": order_data.get("client_name", ""),
                "recipient_phone": str(order_data.get("phone", "")),
                "recipient_wilaya": str(order_data.get("wilaya_id") or ""),
                "recipient_commune": resolve_commune_fr(self.provider_id, order_data.get("wilaya_id"), order_data.get("commune", "")),
                "payment_preference": 1,  # COD عند الاستلام
                "pickup_location_type": 2 if order_data.get("delivery_type") == "desk" else 1,
                "buralist_id": buralist,
                "recipient_address": order_data.get("address", ""),
                "reference": str(order_data.get("external_id", "")),
                "items": [{
                    "name": order_data.get("product_name", ""),
                    "quantity": 1,
                }],
            }
            res = self._request("POST", "parcels", payload)
            tracking = str(res.get("tracking") or res.get("tracking_number")
                           or res.get("id") or "")
            if not tracking:
                raise RuntimeError(res.get("message") or "Near: لم يُعد رقم تتبع")
            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            order = self._request("GET", f"track/{tracking_id}")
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
            parcel = self._request("GET", f"track/{tracking_id}")
            parcel_id = parcel.get("id")
            if not parcel_id:
                raise RuntimeError("Near: لم أعثر على معرف الطرد للحذف")
            self._request("DELETE", f"parcels/{parcel_id}")
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        try:
            resp = requests.get(
                f"{BASE_URL}/sender/parcels/{tracking_id}/bordereau",
                headers=self._headers(), timeout=30,
            )
            if resp.status_code != 200 or resp.content[:4] != b"%PDF":
                return {"success": False, "error": "Near: لا يوجد ملصق"}
            return {"success": True,
                    "label_base64": base64.b64encode(resp.content).decode(),
                    "content_type": "application/pdf"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "offices")
            return {"ok": True, "message": "الاتصال ناجح — المفتاحان صحيحان"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
