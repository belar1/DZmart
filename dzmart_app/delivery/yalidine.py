# -*- coding: utf-8 -*-
"""
Yalidine delivery provider — official API v1 (api.yalidine.app)

Endpoint map:
  Auth        X-API-ID + X-API-TOKEN headers on every call
  Create      POST /v1/parcels/   (ARRAY body; response keyed by order_id)
              -> {order_id: {success, tracking, label, message}}
  Track       GET  /v1/histories/{tracking}
              -> {data: [{status, reason, date_status}]}
  Parcel      GET  /v1/parcels/{tracking}   (carries the label URL)
  Wilayas     GET  /v1/wilayas/             (code -> French name resolution)

Field notes:
  - Wilaya and commune are NAME strings (the carrier's own spelling), not IDs.
    Wilaya names are resolved here from the numeric code (API-first with an
    embedded fallback for the official codes) — the checkout stores the wilaya
    as a "NN - Name" dropdown value, so the numeric code is always available.
  - The checkout stores the commune as an ARABIC name picked from a fixed
    dropdown (frontend ALGERIA_CITIES). This carrier matches communes against
    its own FRENCH spelling list, so Arabic commune names fail creation with
    the carrier's own error surfaced to the vendor. The durable fix is a
    Commune reference table plus a per-carrier name mapping; until then the
    failure is deliberate and visible, never a silent wrong-commune delivery.
  - The shipping label URL arrives with the create response and stays on the
    parcel object, so labels are available for any shipment at any time.
  - Stop desks use center_id (integer) from GET /v1/centers/.
"""
import base64
import re
import unicodedata

import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune as geo_resolve_commune
from .geo import resolve_wilaya as geo_resolve_wilaya

BASE_URL = "https://api.yalidine.app/v1"


def _strip_accents(text: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", str(text or ""))
        if not unicodedata.combining(c)
    )


# Official wilaya codes -> French names as the carrier stores them.
# Used only as a fallback; the live /wilayas/ endpoint resolves first.
WILAYA_FR_NAMES = {
    1: "Adrar", 2: "Chlef", 3: "Laghouat", 4: "Oum El Bouaghi", 5: "Batna",
    6: "Bejaia", 7: "Biskra", 8: "Bechar", 9: "Blida", 10: "Bouira",
    11: "Tamanrasset", 12: "Tebessa", 13: "Tlemcen", 14: "Tiaret", 15: "Tizi Ouzou",
    16: "Alger", 17: "Djelfa", 18: "Jijel", 19: "Setif", 20: "Saida",
    21: "Skikda", 22: "Sidi Bel Abbes", 23: "Annaba", 24: "Guelma", 25: "Constantine",
    26: "Medea", 27: "Mostaganem", 28: "M'Sila", 29: "Mascara", 30: "Ouargla",
    31: "Oran", 32: "El Bayadh", 33: "Illizi", 34: "Bordj Bou Arreridj", 35: "Boumerdes",
    36: "El Tarf", 37: "Tindouf", 38: "Tissemsilt", 39: "El Oued", 40: "Khenchela",
    41: "Souk Ahras", 42: "Tipaza", 43: "Mila", 44: "Ain Defla", 45: "Naama",
    46: "Ain Temouchent", 47: "Ghardaia", 48: "Relizane",
    49: "Timimoun", 50: "Bordj Badji Mokhtar", 51: "Ouled Djellal", 52: "Beni Abbes",
    53: "In Salah", 54: "In Guezzam", 55: "Touggourt", 56: "Djanet",
    57: "El M'Ghair", 58: "El Meniaa",
    # Wilayas created after the 2019 decree — resolved live from the carrier's
    # /wilayas/ endpoint first; the embedded table only covers 1-58 officially.
}

# Carrier status vocabulary -> order status. Unmapped intermediate states stay
# "shipped"; the caller-side rank guard prevents status regressions anyway.
STATUS_MAP_RAW = {
    # delivered family
    "livre": "delivered",
    "livre paye": "delivered",
    "encaisse": "delivered",
    "paye": "delivered",
    # returned family
    "retour definitive": "returned",
    "retour expire": "returned",
    "retour vers fournisseur": "returned",
    "retour": "returned",
    # still in transit / failed attempt
    "echec": "shipped",
    "non livre": "shipped",
    "en livraison": "shipped",
    "expedie": "shipped",
    "en preparation": "shipped",
    "recu": "shipped",
    "annule": "shipped",
}


@register_provider
class YalidineProvider(BaseDeliveryProvider):
    """Yalidine via the official API v1 — labels included, name-based matching."""

    provider_id = "yalidine"
    name = "Yalidine"
    description = "شركة التوصيل ياليدين — API رسمي: تسليم منزلي/مكتب + طباعة الملصق"
    logo = "delivery/yalidine.png"
    required_fields = [
        {"key": "api_id", "label": "API ID", "type": "password",
         "placeholder": "X-API-ID من لوحة ياليدين"},
        {"key": "api_token", "label": "API Token", "type": "password",
         "placeholder": "X-API-TOKEN من لوحة ياليدين"},
        {"key": "from_wilaya", "label": "ولاية الإرسال", "type": "text",
         "placeholder": "بالفرنسية كما لدى الشركة، مثال: Alger"},
    ]

    # محرك يالidine واحد — النسخ تتغير بالنطاق الفرعي فقط
    DEFAULT_BASE = BASE_URL

    def __init__(self, credentials: dict):
        super().__init__(credentials)
        self.base_url = (self.credentials.get("base_url") or self.DEFAULT_BASE).rstrip("/")
        self._wilaya_names = None  # code -> French name, resolved once per instance

    # ── HTTP helpers ──────────────────────────────────────────────

    def _headers(self):
        return {
            "X-API-ID": self.credentials.get("api_id", ""),
            "X-API-TOKEN": self.credentials.get("api_token", ""),
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _request(self, method: str, path: str, json_body=None):
        resp = requests.request(
            method, f"{self.base_url}{path}",
            json=json_body, headers=self._headers(), timeout=15,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"Yalidine HTTP {resp.status_code} — non-JSON response")
        if not resp.ok:
            raise RuntimeError(self._parse_error(data, resp.status_code))
        return data

    @staticmethod
    def _parse_error(data, status: int) -> str:
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict) and err.get("message"):
                return f"Yalidine HTTP {status}: {err['message']}"
            for key in ("message", "error"):
                if isinstance(data.get(key), str) and data[key]:
                    return f"Yalidine HTTP {status}: {data[key]}"
        return f"Yalidine HTTP {status}"

    # ── Wilaya name resolution ────────────────────────────────────

    def _resolve_wilaya_name(self, code: int) -> str:
        """API-first (covers anything the carrier serves), embedded fallback."""
        if self._wilaya_names is None:
            try:
                res = self._request("GET", "/wilayas/?page_size=1000")
                rows = res.get("data") or []
                self._wilaya_names = {
                    int(r["id"]): r["name"] for r in rows if r.get("id") is not None
                }
            except Exception:  # noqa: BLE001 — fall back to the embedded table
                self._wilaya_names = {}
        return self._wilaya_names.get(code) or WILAYA_FR_NAMES.get(code)

    # ── Shared provider interface ─────────────────────────────────

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """Best-effort fee lookup; None keeps the checkout on its fallback."""
        try:
            res = self._request("GET", f"/fees/?wilaya_id={wilaya_id}")
            rows = res.get("data") if isinstance(res, dict) else res
            for row in rows or []:
                if int(row.get("wilaya_id", 0)) == int(wilaya_id):
                    key = "desk_price" if delivery_type == "desk" else "home_price"
                    val = row.get(key)
                    return float(val) if val not in (None, "", 0) else None
        except Exception:  # noqa: BLE001 — pricing is never worth failing a page
            pass
        return None

    def _build_parcel(self, order_data: dict) -> dict:
        code = int(order_data.get("wilaya_id") or 0)

        # Wilaya name: carrier-literal mapping first (sync_carrier_geo),
        # then the live carrier list, then the embedded fallback table.
        carrier_wilaya = geo_resolve_wilaya("yalidine", code)
        wilaya_name = (
            (carrier_wilaya[0] if carrier_wilaya else None)
            or self._resolve_wilaya_name(code)
        )
        if not wilaya_name:
            raise RuntimeError(
                f"Yalidine: لا يوجد اسم ولاية لدى الشركة للكود {code}"
            )

        # Commune name: mapped carrier spelling when a sync row exists;
        # otherwise the checkout text goes as-is (name-matching carriers
        # reject unknown spellings — the failure surfaces to the vendor).
        commune_ar = order_data.get("commune", "")
        carrier_commune = geo_resolve_commune("yalidine", code, commune_ar)
        to_commune = carrier_commune[0] if carrier_commune else commune_ar

        # The API requires firstname and familyname separately.
        parts = str(order_data.get("client_name", "")).strip().split()
        firstname = parts[0] if parts else ""
        familyname = " ".join(parts[1:]) if len(parts) > 1 else firstname

        from_wilaya = (
            self.credentials.get("from_wilaya", "").strip() or "Alger"
        )
        amount = round(float(order_data.get("total") or 0))

        return {
            "order_id": str(order_data.get("external_id", "")),
            "from_wilaya_name": from_wilaya,
            "firstname": firstname,
            "familyname": familyname,
            "contact_phone": str(order_data.get("phone", "")),
            "address": order_data.get("address", ""),
            "to_commune_name": to_commune,
            "to_wilaya_name": wilaya_name,
            "product_list": order_data.get("product_name", ""),
            "price": amount,
            "do_insurance": False,
            "declared_value": amount,
            "length": 1,
            "width": 1,
            "height": 1,
            "weight": 1,
            "freeshipping": True,
            "is_stopdesk": order_data.get("delivery_type") == "desk",
            "stopdesk_id": None,
            "has_exchange": False,
        }

    def create_shipment(self, order_data: dict) -> dict:
        try:
            parcel = self._build_parcel(order_data)
            order_id = parcel["order_id"]
            # The create endpoint takes an array and answers keyed by order_id.
            response = self._request("POST", "/parcels/", [parcel])
            result = response.get(order_id) or next(iter(response.values()), None)
            if not result:
                raise RuntimeError(
                    f"Yalidine: no result in response for order_id '{order_id}'"
                )
            if not result.get("success") or not result.get("tracking"):
                raise RuntimeError(
                    result.get("message") or "Yalidine: parcel creation failed"
                )
            return {
                "success": True,
                "tracking": result["tracking"],
                "raw": response,
            }
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            res = self._request("GET", f"/histories/{tracking_id}")
            events = res.get("data") or []
            if not events:
                return {"success": True, "status": "shipped",
                        "carrier_activity": "", "raw": res}
            latest = events[-1]
            status_text = str(latest.get("status") or "")
            return {
                "success": True,
                "status": self._map_status(status_text),
                "carrier_activity": status_text,
                "raw": res,
            }
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    @staticmethod
    def _map_status(status_text: str) -> str:
        key = _strip_accents(status_text).strip().lower()
        if key in STATUS_MAP_RAW:
            return STATUS_MAP_RAW[key]
        # Free-text fallback (carrier renames statuses occasionally).
        if "retour" in key or "return" in key:
            return "returned"
        if re.search(r"\blivr[eé]?\b", key) and "livreur" not in key:
            return "delivered"
        if "encaiss" in key or "paye" in key:
            return "delivered"
        return "shipped"

    def get_label(self, tracking_id: str) -> dict:
        """
        The label URL lives on the parcel object. Fetch it, download the PDF,
        return base64 (same contract as the other providers).
        """
        try:
            parcel = self._request("GET", f"/parcels/{tracking_id}")
            rows = parcel.get("data") if isinstance(parcel, dict) else None
            data = (rows[0] if rows else None) or (
                parcel if isinstance(parcel, dict) else {}
            )
            label_url = data.get("label")
            if not label_url:
                return {"success": False,
                        "error": f"Yalidine: no label available for {tracking_id}"}
            pdf_resp = requests.get(label_url, timeout=20)
            if pdf_resp.status_code != 200:
                return {"success": False,
                        "error": f"label download failed (HTTP {pdf_resp.status_code})"}
            return {
                "success": True,
                "label_base64": base64.b64encode(pdf_resp.content).decode("utf-8"),
                "content_type": "application/pdf",
            }
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def update_shipment(self, tracking_id: str, data: dict) -> dict:
        """
        PATCH /v1/parcels/{tracking} — the carrier only accepts edits while
        the parcel sits in 'En préparation'; later edits fail visibly here.
        Commune changes go through the carrier-spelling bridge when a synced
        mapping row exists.
        """
        try:
            body = {}
            name = str(data.get("client_name") or "").strip()
            if name:
                parts = name.split()
                body["firstname"] = parts[0]
                body["familyname"] = " ".join(parts[1:]) if len(parts) > 1 else parts[0]
            if data.get("phone"):
                body["contact_phone"] = str(data["phone"])
            if data.get("address"):
                body["address"] = data["address"]
            if data.get("commune"):
                commune_ar = data["commune"]
                carrier_commune = geo_resolve_commune(
                    "yalidine", int(data.get("wilaya_id") or 0), commune_ar)
                body["to_commune_name"] = (
                    carrier_commune[0] if carrier_commune else commune_ar
                )
            if data.get("total") not in (None, ""):
                amount = round(float(data["total"]))
                body["price"] = amount
                body["declared_value"] = amount

            if not body:
                return {"success": True}  # nothing to push to the carrier
            self._request("PATCH", f"/parcels/{tracking_id}", body)
            return {"success": True}
        except RuntimeError as e:
            return {"success": False, "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def delete_shipment(self, tracking_id: str) -> dict:
        """
        DELETE /v1/parcels/{tracking} — cancellation is only honored while the
        parcel is in 'En préparation'. The carrier answers HTTP 200 even on
        refusal, so the deleted flag decides the outcome.
        """
        try:
            res = self._request("DELETE", f"/parcels/{tracking_id}")
            rows = res if isinstance(res, list) else []
            if rows and rows[0].get("deleted") is True:
                return {"success": True}
            return {"success": False,
                    "error": "رفضت الشركة الحذف — الطرد غادر مرحلة التحضير غالباً"}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        """Header-based credential check against the lightest endpoint."""
        try:
            self._request("GET", "/wilayas/?page_size=1")
            return {"ok": True, "message": "الاتصال ناجح — المفاتيح صحيحة"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}

    def get_stop_desks(self) -> list:
        """Pickup centers — paginated; consumed by the future desk-sync command."""
        try:
            centers, page = [], 1
            while page <= 10:
                res = self._request("GET", f"/centers/?page_size=1000&page={page}")
                rows = res.get("data") or []
                centers.extend(rows)
                if not rows or not res.get("has_more"):
                    break
                page += 1
            return [
                {
                    "code": str(c.get("center_id")),
                    "name": c.get("name"),
                    "address": c.get("address"),
                    "wilaya_id": c.get("wilaya_id"),
                }
                for c in centers
            ]
        except Exception:  # noqa: BLE001
            return []


# ==================== نسخ محرك يالidine ====================
# نفس نقاط النهاية والمصادقة (X-API-ID + X-API-TOKEN) — النطاق الفرعي فقط يتغير.
# التهجئة موثقة من courier-dz + vargo.

@register_provider
class YalitecProvider(YalidineProvider):
    provider_id = "yalitec"
    name = "Yalitec"
    description = "توصيل ياليتك — نفس محرك يالidine (API ID + Token)"
    logo = "delivery/Yalitec.png"
    DEFAULT_BASE = "https://api.yalitec.me/v1"

@register_provider
class GuepexProvider(YalidineProvider):
    provider_id = "guepex"
    name = "GuepEx"
    description = "توصيل غيب إكس — نفس محرك يالidine (API ID + Token)"
    logo = "delivery/guepex.png"
    DEFAULT_BASE = "https://api.guepex.app/v1"

@register_provider
class EconomiquaProvider(YalidineProvider):
    provider_id = "economiqua"
    name = "Economiqua"
    description = "توصيل إيكونوميكا — نفس محرك يالidine (API ID + Token)"
    logo = ""
    DEFAULT_BASE = "https://api.economiqua.app/v1"

@register_provider
class EasyAndSpeedProvider(YalidineProvider):
    provider_id = "easy_and_speed"
    name = "Easy and Speed"
    description = "توصيل إيزي آند سبيد — نفس محرك يالidine (API ID + Token)"
    logo = "delivery/easyandspeed.png"
    DEFAULT_BASE = "https://api.easyandspeed.app/v1"

@register_provider
class WeCanProvider(YalidineProvider):
    provider_id = "wecan"
    name = "We Can Services"
    description = "توصيل وي كان — نفس محرك يالidine (API ID + Token)"
    logo = "delivery/wecanservices.png"
    DEFAULT_BASE = "https://api.wecanservices.me/v1"
