# -*- coding: utf-8 -*-
"""
محرك Procolis القديم (procolis.com/api_v1) — يخدم ZR Express القديمة ونسخها:
ABEX، Leopard Express، Colilog، Flash Delivery — كل حساب بتوكنه ومفتاحه.

Endpoint map (موثق من courier-dz):
  Auth      headers: token + key
  Verify    GET  token        -> {"Statut": "Accès activé"}
  Create    POST add_colis    {Colis: [{Tracking, TypeLivraison, Client, MobileA,
                       Adresse, IDWilaya, Commune, Total, Note, Produit, idExterne...}]}
                       -> {Colis: [{Tracking, Success, Error}]} — يرفض "Double Tracking"
  Track     POST lire         {Trackings: [...]} -> [{Tracking, Status, Checklist}]
  Ship      POST pret         {Trackings: [...]} — تعليم جاهز للإرسال
  Fees      POST tarification {FromWilaya, ToWilaya} -> {Tarifs: [...]}
  Label     لا يوجد — الطباعة من لوحة الشركة (مثل E-COM)
"""
import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr

BASE_URL = "https://procolis.com/api_v1"

# أهم الحالات الفرنسية الموثقة (28 حالة) — مطابقة تحويلية
STATUS_MAP = {
    "livre": "delivered",
    "livree": "delivered",
    "livré": "delivered",
    "livrée & réglée": "delivered",
    "retour": "returned",
    "retour a l'agence": "returned",
    "retour au fournisseur": "returned",
    "retournee au client": "returned",
    "annule": "cancelled",
    "annulée": "cancelled",
    "en preparation": "shipped",
    "expedie": "shipped",
    "en cours": "shipped",
    "dispatcher": "shipped",
    "recu": "shipped",
    "au bureau": "shipped",
    "sorti en livraison": "shipped",
    "tentative de livraison": "shipped",
}


@register_provider
class ProcolisEngineProvider(BaseDeliveryProvider):
    """محرك Procolis القديم — الأساس الذي ترث منه نسخه الأربع"""

    provider_id = "procolis"  # مرجع المحرك — لا يُعرض في الكتالوج (zrexpress الجديدة تمثل الشركة)
    name = "Procolis"
    description = "محرك Procolis القديم"
    logo = ""
    required_fields = [
        {"key": "token", "label": "Token", "type": "password",
         "placeholder": "التوكن من لوحة التاجر"},
        {"key": "key", "label": "Key", "type": "password",
         "placeholder": "المفتاح من لوحة التاجر"},
    ]

    # كل نسخة تحدد اسمها في الكتالوج — المحرك نفسه لا يظهر
    listed = False

    def _headers(self):
        return {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "token": self.credentials.get("token", ""),
            "key": self.credentials.get("key", ""),
        }

    def _request(self, method, path, json_body=None):
        resp = requests.request(
            method, f"{BASE_URL}/{path.lstrip('/')}",
            json=json_body, headers=self._headers(), timeout=20,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Procolis HTTP {resp.status_code} — non-JSON")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"Procolis HTTP {resp.status_code}")
        return data

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """tarification يتطلب ولاية الإرسال — التسعيرة من أسعار البائع اليدوية"""
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            tracking = str(order_data.get("external_id") or "")
            payload = {
                "Colis": [{
                    "Tracking": tracking,
                    "TypeLivraison": "1" if order_data.get("delivery_type") == "desk" else "0",
                    "TypeColis": "0",
                    "Confrnaire": "0",
                    "Client": order_data.get("client_name", ""),
                    "MobileA": str(order_data.get("phone", "")),
                    "MobileB": "",
                    "Adresse": order_data.get("address", ""),
                    "IDWilaya": int(order_data.get("wilaya_id") or 0),
                    "Commune": resolve_commune_fr(
                        self.provider_id, order_data.get("wilaya_id"),
                        order_data.get("commune", "")),
                    "Total": float(order_data.get("total") or 0),
                    "Note": order_data.get("note", "") or "",
                    "Produit": order_data.get("product_name", ""),
                    "idExterne": str(order_data.get("external_id", "")),
                    "Source": "ebaz",
                }],
            }
            res = self._request("POST", "add_colis", payload)
            rows = res.get("Colis") or []
            row = rows[0] if rows else {}
            if not row.get("Success", False) and row.get("Error"):
                errors = {0: "عام", 1: "بيانات ناقصة", 2: "تتبع مكرر (Double Tracking)",
                          3: "مدينة غير متوفرة", 4: "لا يوجد توازن"}
                raise RuntimeError(
                    f"Procolis: {errors.get(row.get('Error'), 'خطأ غير معروف')}")
            if not tracking:
                tracking = str(row.get("Tracking") or "")
            if not tracking:
                raise RuntimeError("Procolis: لم يُعد رقم تتبع")
            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            res = self._request("POST", "lire", {"Trackings": [tracking_id]})
            rows = res if isinstance(res, list) else res.get("Colis") or []
            row = rows[0] if rows else None
            if not row:
                return {"success": False, "status": "unknown",
                        "error": "Procolis: لا توجد بيانات لهذا التتبع"}
            raw = str(row.get("Status") or "")
            key = raw.strip().lower()
            status = STATUS_MAP.get(key)
            if status is None:
                for needle, mapped in STATUS_MAP.items():
                    if needle in key:
                        status = mapped
                        break
            history = [
                {"event": c.get("Status"), "date": c.get("Date")}
                for c in (row.get("Checklist") or [])
                if isinstance(c, dict)
            ]
            return {"success": True, "status": status or "shipped",
                    "carrier_activity": raw, "history": history, "raw": row}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def ship_order(self, tracking_id: str) -> dict:
        """POST pret — تعليم الطرد جاهزاً للإرسال ليستلمه مندوب الشركة"""
        try:
            self._request("POST", "pret", {"Trackings": [tracking_id]})
            return {"success": True}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        return {"success": False,
                "error": "Procolis: الطباعة من لوحة الشركة — لا يوجد ملصق عبر API"}

    def verify_connection(self) -> dict:
        try:
            res = self._request("GET", "token")
            statut = str(res.get("Statut") or "")
            if "activ" in statut.lower():
                return {"ok": True, "message": "الاتصال ناجح — الحساب مفعّل"}
            return {"ok": False, "message": f"Procolis: الحالة '{statut or 'غير معروفة'}'"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}


# ==================== نسخ محرك Procolis الأربع ====================
# نفس procolis.com/api_v1 — كل شركة حساب مستقل بـ Token + Key (كنمط ZR القديمة)

@register_provider
class AbexProvider(ProcolisEngineProvider):
    provider_id = "abex"
    name = "ABEX Express"
    description = "توصيل أبيكس — منصة Procolis (Token + Key)"
    logo = "delivery/abex_dz.png"

@register_provider
class LeopardExpressProvider(ProcolisEngineProvider):
    provider_id = "leopard_express"
    name = "Leopard Express"
    description = "توصيل ليوبارد — منصة Procolis (Token + Key)"
    logo = "delivery/leoparexpress.png"

@register_provider
class ColilogProvider(ProcolisEngineProvider):
    provider_id = "colilog"
    name = "Colilog Express"
    description = "توصيل كوليلوج — منصة Procolis (Token + Key)"
    logo = "delivery/colilogexpress.png"

@register_provider
class FlashDeliveryProvider(ProcolisEngineProvider):
    provider_id = "flash_delivery"
    name = "Flash Delivery"
    description = "توصيل فلاش — منصة Procolis (Token + Key)"
    logo = "delivery/flashdz.png"
