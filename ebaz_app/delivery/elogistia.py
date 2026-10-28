# -*- coding: utf-8 -*-
"""
Elogistia — API مباشر (api.elogistia.com)

Endpoint map:
  Auth      header: key <api_key>
  Create    POST insertCommande
  Track     GET getOrders/{tracking}
  History   GET getTracking
  Label     GET printBordereau_10x15 / printBordereau_15x20 (PDF)
  Cancel    GET deleteOrder
  Fees      GET getShippingCost

ملاحظات من التوثيق (courier-dz):
  - الوجهة تُحدد باسم الولاية الفرنسي لا الرقم — نملك جدول 58 تحويل
  - modeDeLivraison: استبدال = 4؛ home/desk نرسل الرقمين 0/1
"""
import base64

import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr, resolve_wilaya_fr

BASE_URL = "https://api.elogistia.com"

# أكواد الولايات 1-58 بالفرنسية — إيلوجستيا تحدد الوجهة بالاسم
WILAYA_FR = {
    1: "Adrar", 2: "Chlef", 3: "Laghouat", 4: "Oum El Bouaghi", 5: "Batna",
    6: "Béjaïa", 7: "Biskra", 8: "Béchar", 9: "Blida", 10: "Bouira",
    11: "Tamanrasset", 12: "Tébessa", 13: "Tlemcen", 14: "Tiaret",
    15: "Tizi Ouzou", 16: "Alger", 17: "Djelfa", 18: "Jijel", 19: "Sétif",
    20: "Saïda", 21: "Skikda", 22: "Sidi Bel Abbès", 23: "Annaba",
    24: "Guelma", 25: "Constantine", 26: "Médéa", 27: "Mostaganem",
    28: "M'Sila", 29: "Mascara", 30: "Ouargla", 31: "Oran", 32: "El Bayadh",
    33: "Illizi", 34: "Bordj Bou Arreridj", 35: "Boumerdès", 36: "El Tarf",
    37: "Tindouf", 38: "Tissemsilt", 39: "El Oued", 40: "Khenchela",
    41: "Souk Ahras", 42: "Tipaza", 43: "Mila", 44: "Aïn Defla",
    45: "Naâma", 46: "Aïn Témouchent", 47: "Ghardaïa", 48: "Relizane",
    49: "Timimoun", 50: "Bordj Badji Mokhtar", 51: "Ouled Djellal",
    52: "Béni Abbès", 53: "In Salah", 54: "In Guezzam", 55: "Touggourt",
    56: "Djanet", 57: "El M'Ghair", 58: "El Meniaa",
}

STATUS_MAP = {
    "livree": "delivered",
    "livree & reglee": "delivered",
    "livre": "delivered",
    "retour remis": "returned",
    "retour": "returned",
    "annule": "cancelled",
    "ramassee": "shipped",
    "en hub": "shipped",
    "en livraison": "shipped",
    "sortie en livraison": "shipped",
    "mise en distribution": "shipped",
}


@register_provider
class ElogistiaProvider(BaseDeliveryProvider):
    """Elogistia عبر API المباشر — مفتاح api_key في header"""

    provider_id = "elogistia"
    name = "Elogistia"
    description = "توصيل إيلوجستيا — API مباشر: مفتاح API + ملصقات PDF"
    logo = "delivery/elogistia.png"
    required_fields = [
        {"key": "api_key", "label": "API Key", "type": "password",
         "placeholder": "مفتاح API من لوحة Elogistia"},
    ]

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "key": self.credentials.get("api_key", ""),
        }

    def _request(self, method, path, json_body=None, params=None):
        resp = requests.request(
            method, f"{BASE_URL}/{path.lstrip('/')}",
            json=json_body, params=params, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Elogistia HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Elogistia HTTP {resp.status_code}")
        return data

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """getShippingCost يتطلب معطيات إضافية — التسعيرة من أسعار البائع"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            client = order_data.get("client_name", "").strip()
            parts = client.split(" ", 1)
            firstname = parts[0] if parts else "Client"
            name = parts[1] if len(parts) > 1 else firstname
            wilaya_code = int(order_data.get("wilaya_id") or 0)
            payload = {
                "name": name,
                "firstname": firstname,
                "phone": str(order_data.get("phone", "")),
                "address": order_data.get("address", ""),
                "commune": resolve_commune_fr(self.provider_id, order_data.get("wilaya_id"), order_data.get("commune", "")),
                "wilaya": resolve_wilaya_fr(self.provider_id, wilaya_code) or WILAYA_FR.get(wilaya_code, f"Wilaya {wilaya_code}"),
                "modeDeLivraison": 1 if order_data.get("delivery_type") == "desk" else 0,
                "price": float(order_data.get("total") or 0),
                "remarque": order_data.get("note", "") or None,
                "product": order_data.get("product_name", "") or None,
                "idCommande": str(order_data.get("external_id", "")) or None,
            }
            payload = {k: v for k, v in payload.items() if v is not None}
            res = self._request("POST", "insertCommande", payload)
            tracking = str(res.get("tracking") or res.get("idCommande")
                           or res.get("id") or "")
            if not tracking:
                raise RuntimeError(res.get("message") or "Elogistia: لم يُعد رقم تتبع")
            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            order = self._request("GET", f"getOrders/{tracking_id}")
            raw = str(order.get("status") or order.get("statut") or "")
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

    def cancel_shipment(self, tracking_id: str) -> dict:
        try:
            self._request("GET", "deleteOrder", params={"tracking": tracking_id})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        try:
            resp = requests.get(
                f"{BASE_URL}/printBordereau_10x15",
                params={"tracking": tracking_id},
                headers=self._headers(), timeout=30,
            )
            if resp.status_code != 200 or resp.content[:4] != b"%PDF":
                return {"success": False, "error": "Elogistia: لا يوجد ملصق"}
            return {"success": True,
                    "label_base64": base64.b64encode(resp.content).decode(),
                    "content_type": "application/pdf"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "getWilayas")
            return {"ok": True, "message": "الاتصال ناجح — المفتاح صحيح"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}
