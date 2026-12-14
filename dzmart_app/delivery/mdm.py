# -*- coding: utf-8 -*-
"""
MDM Express — API مباشر (api.mdm.express /api/v2)

Endpoint map:
  Auth      header: x-api-key
  Create    POST /api/v2/orders
            {storeId?, totalPrice, notes, client:{name, phone},
             destination:{streetAddress, cityId}, products:[{price,
             displayName, quantity}], freeShipping, isStopDesk, stopDeskId,
             weight?, fragile?}
  Track     GET /api/v2/orders/{tracking}
  History   GET /api/v2/orders/{tracking}/status-history
  Labels    POST /api/prints/parcel-slips -> {fileId} -> GET /api/prints/files/{fileId}

ملاحظات من التوثيق (courier-dz):
  - الوجهة تُحدد بـ cityId خاص بالمنصة (لا أسماء ولايات) — يدعم freeShipping
    وfragile أصلاً، والحالات نصوص مباشرة مطابقة لحالاتنا
  - لا يوجد cancel عبر API
"""
import base64

import requests
from .base import BaseDeliveryProvider, register_provider

BASE_URL = "https://api.mdm.express"

# حالات MDM نصية مطابقة لحالاتنا تقريباً
STATUS_MAP = {
    "pending": "shipped",
    "confirmed": "shipped",
    "shipped": "shipped",
    "delivered": "delivered",
    "cancelled": "cancelled",
    "returned": "returned",
    "expired": "cancelled",
    "archived": "shipped",
}


@register_provider
class MdmProvider(BaseDeliveryProvider):
    """MDM Express عبر API المباشر v2 — x-api-key"""

    provider_id = "mdm"
    name = "MDM Express"
    description = "توصيل إم دي إم — API مباشر v2: مفتاح API + cityId للوجهة"
    logo = "delivery/mdm.png"
    required_fields = [
        {"key": "api_key", "label": "API Key", "type": "password",
         "placeholder": "مفتاح API من لوحة MDM"},
        {"key": "store_id", "label": "معرف المتجر (Store ID)", "type": "text",
         "placeholder": "معرف متجرك في MDM"},
        {"key": "city_id", "label": "cityId الافتراضي للوجهات", "type": "text",
         "placeholder": "معرف الوجهة عند MDM (إلزامي — لا يوجد دليل ولايات لديهم)"},
    ]

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "x-api-key": self.credentials.get("api_key", ""),
        }

    def _request(self, method, path, json_body=None):
        resp = requests.request(
            method, f"{BASE_URL}{path}",
            json=json_body, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"MDM HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"MDM HTTP {resp.status_code}")
        return data

    def _resolve_city_id(self, order_data):
        """cityId خاص بالمنصة — رقمي من البلدية أو افتراضي من إعدادات البائع"""
        commune = str(order_data.get("commune") or "").strip()
        if commune.isdigit():
            return commune
        city_id = self.credentials.get("city_id", "").strip()
        if city_id:
            return city_id
        raise RuntimeError(
            "MDM: الوجهة تُحدد بـ cityId خاص بهم — أدخله في الإعدادات أو اجعل البلدية رقمية")

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """لا جدول أسعار موثق — التسعيرة من أسعار البائع اليدوية"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            city_id = self._resolve_city_id(order_data)
            payload = {
                "totalPrice": float(order_data.get("total") or 0),
                "notes": order_data.get("note", "") or "",
                "client": {
                    "name": order_data.get("client_name", ""),
                    "phone": str(order_data.get("phone", "")),
                },
                "destination": {
                    "streetAddress": order_data.get("address", ""),
                    "cityId": city_id,
                },
                "products": [{
                    "displayName": order_data.get("product_name", ""),
                    "price": float(order_data.get("total") or 0),
                    "quantity": 1,
                }],
                "freeShipping": False,
                "isStopDesk": order_data.get("delivery_type") == "desk",
                "stopDeskId": order_data.get("stopdesk_id") or None,
            }
            if self.credentials.get("store_id"):
                payload["storeId"] = self.credentials["store_id"]
            payload = {k: v for k, v in payload.items() if v is not None}
            res = self._request("POST", "/api/v2/orders", payload)
            tracking = str(res.get("tracking") or res.get("trackingNumber")
                           or res.get("id") or "")
            if not tracking:
                raise RuntimeError(res.get("message") or "MDM: لم يُعد رقم تتبع")
            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            order = self._request("GET", f"/api/v2/orders/{tracking_id}")
            raw = str(order.get("status") or "")
            status = STATUS_MAP.get(raw.strip().lower(), "shipped")
            return {"success": True, "status": status,
                    "carrier_activity": raw, "raw": order}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        """توليد ملصق على دفعتين: parcel-slips ثم تحميل الملف"""
        try:
            res = self._request("POST", "/api/prints/parcel-slips",
                                {"trackings": [tracking_id]})
            file_id = res.get("fileId") or res.get("file_id") or res.get("id")
            if not file_id:
                raise RuntimeError("MDM: لم يُعرف معرف ملف الملصق")
            resp = requests.get(
                f"{BASE_URL}/api/prints/files/{file_id}",
                headers=self._headers(), timeout=30,
            )
            if resp.status_code != 200 or resp.content[:4] != b"%PDF":
                return {"success": False, "error": "MDM: تعذر تحميل الملصق"}
            return {"success": True,
                    "label_base64": base64.b64encode(resp.content).decode(),
                    "content_type": "application/pdf"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "/api/v2/orders/statistics/statuses")
            return {"ok": True, "message": "الاتصال ناجح — المفتاح صحيح"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
