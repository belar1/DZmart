# -*- coding: utf-8 -*-
"""
إضافة ZRExpress (procolis.com) لشركة التوصيل
"""
import re
import unicodedata

import requests
from .base import BaseDeliveryProvider, register_provider

PROCOLIS_BASE_URL = "https://procolis.com/api_v1"


@register_provider
class ZRExpressProvider(BaseDeliveryProvider):
    provider_id = "zrexpress"
    name = "ZRExpress (Procolis)"
    description = "شركة التوصيل ZRExpress — تسليم منزلي ومكتب (Stop Desk) عبر Procolis API"
    logo = "delivery/zrexpress.png"
    required_fields = [
        {"key": "token", "label": "Token API", "type": "password", "placeholder": "أدخل توكن Procolis"},
        {"key": "key",   "label": "Clé API",   "type": "password", "placeholder": "أدخل المفتاح السري"},
    ]

    def _headers(self):
        return {
            "token": self.credentials.get("token", ""),
            "key":   self.credentials.get("key",   ""),
            "Content-Type": "application/json",
        }

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str) -> float | None:
        """جلب تعريفة التوصيل لولاية معينة"""
        try:
            resp = requests.get(
                f"{PROCOLIS_BASE_URL}/tarification",
                headers=self._headers(),
                timeout=8,
            )
            resp.raise_for_status()
            data = resp.json()
            # البيانات عادةً قائمة [{"IDWilaya": "16", "Domicile": 400, "Stopdesk": 300}, ...]
            for row in data:
                if str(row.get("IDWilaya")) == str(wilaya_id):
                    if delivery_type == "desk":
                        return float(row.get("Stopdesk", 0))
                    return float(row.get("Domicile", 0))
        except Exception:
            pass
        return None

    def create_shipment(self, order_data: dict) -> dict:
        """
        إرسال طرد لـ ZRExpress
        order_data يحتوي على:
          - client_name, phone, wilaya_id, commune, address, total,
            delivery_type ('home'|'desk'), note, product_name, external_id
        """
        delivery_type_code = "1" if order_data.get("delivery_type") == "desk" else "0"
        payload = {
            "Colis": [
                {
                    "Tracking":      "",  # سيُعيّن من الشركة
                    "TypeLivraison": delivery_type_code,
                    "TypeColis":     "0",
                    "Confrimee":     "1",
                    "Client":        order_data.get("client_name", ""),
                    "MobileA":       order_data.get("phone", ""),
                    "MobileB":       "",
                    "Adresse":       order_data.get("address", ""),
                    "IDWilaya":      str(order_data.get("wilaya_id", "")),
                    "Commune":       order_data.get("commune", ""),
                    "Total":         str(order_data.get("total", 0)),
                    "Note":          order_data.get("note", ""),
                    "TProduit":      order_data.get("product_name", ""),
                    "id_Externe":    str(order_data.get("external_id", "")),
                    "Source":        "Ebaz",
                }
            ]
        }
        try:
            resp = requests.post(
                f"{PROCOLIS_BASE_URL}/add_colis",
                json=payload,
                headers=self._headers(),
                timeout=10,
            )
            resp.raise_for_status()
            result = resp.json()
            # استخرج رقم التتبع من الاستجابة
            colis = result.get("Colis", [{}])
            tracking = colis[0].get("Tracking", "") if colis else ""
            return {"success": True, "tracking": tracking, "raw": result}
        except Exception as e:
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        """
        تتبع حالة الطرد من بروكوليس وترجمتها إلى حالات Ebaz.
        التوثيق: POST /lire — يرجع حقل Situation نصاً فرنسياً.
        """
        payload = {"Colis": [{"Tracking": tracking_id}]}
        try:
            resp = requests.post(
                f"{PROCOLIS_BASE_URL}/lire",
                json=payload,
                headers=self._headers(),
                timeout=8,
            )
            resp.raise_for_status()
            data = resp.json()
            colis = data.get("Colis", [{}])
            info = colis[0] if colis else {}
            if not info:
                return {"success": False, "status": "unknown", "error": "لا توجد بيانات لهذا التتبع"}
            return {
                "success": True,
                "status": self.map_carrier_status(info),
                "carrier_activity": info.get("Situation", ""),
                "raw": info,
            }
        except Exception as e:
            return {"success": False, "status": "unknown", "error": str(e)}

    @staticmethod
    def map_carrier_status(data: dict) -> str:
        """
        ترجمة حالة Procolis (حقل Situation) إلى حالات Ebaz.
        نصوص فرنسية: Livre/Livré = تم التسليم، Retour* = إرجاع،
        و«En cours de livraison / chez le livreur» تعني ما زال في الطريق.
        """
        raw = str((data or {}).get("Situation") or "")
        text = unicodedata.normalize("NFKD", raw).encode("ascii", "ignore").decode().lower()
        if "retour" in text:
            return "returned"
        # «non livré» = محاولة تسليم فاشلة — الطرد لم يُسلَّم بعد
        if "non livr" in text:
            return "shipped"
        # كلمة livre مستقلة (وليست livreur/livraison) تعني تم التسليم
        if re.search(r"\blivr[eé]?\b", text):
            return "delivered"
        return "shipped"
