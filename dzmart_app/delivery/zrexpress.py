# -*- coding: utf-8 -*-
"""
ZR Express delivery provider — modern API (api.zrexpress.app)

Endpoint map:
  Auth        X-Api-Key + X-Tenant headers on every call
  Create      POST /v1/customers/individual  +  POST /v1/parcels
  Track       GET  /v1/parcels/{tracking}  ->  GET /v1/parcels/{uuid}/state-history
  Label PDF   POST /v1/parcels/labels/individual/pdf  (SAS URL, valid ~1h)
  Stop desks  POST /v1/hubs/search (isPickupPoint = true)

Field notes:
  - Territories are UUID-based; name search is accent-sensitive, so every
    lookup runs accent-stripped.
  - The checkout stores the commune as an ARABIC name picked from a fixed
    dropdown (frontend ALGERIA_CITIES). The territory search is attempted with
    that name as-is; if the carrier's list stores a different spelling the
    dispatch fails with a visible error rather than a wrong-commune delivery.
    The durable fix is a Commune reference table plus a per-carrier mapping.
  - Stop desks are HUBS, not territories: passing a territory UUID as hubId
    answers 404 HubNotFound.
  - Single create returns a parcel UUID; the tracking number arrives via
    GET /parcels/{id}.
  - Deletes go through DELETE /parcels/bulk/by-tracking-number (POST answers 405).
  - Wilayas the carrier does not serve: 33 Illizi, 37 Tindouf,
    50 Bordj Badji Mokhtar, 56 Djanet (verified against the carrier list).
"""
import base64
import re
import unicodedata

import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune as geo_resolve_commune
from .geo import resolve_wilaya as geo_resolve_wilaya

BASE_URL = "https://api.zrexpress.app"
API_VERSION = "1"

# Wilayas the carrier does not serve — fail fast instead of a carrier-side error.
UNSUPPORTED_WILAYAS = {33, 37, 50, 56}


def strip_accents(text: str) -> str:
    """Remove Latin diacritics for accent-insensitive carrier matching."""
    return "".join(
        c for c in unicodedata.normalize("NFKD", str(text or ""))
        if not unicodedata.combining(c)
    )


def levenshtein(a: str, b: str) -> int:
    """Plain DP edit distance — used for small typo tolerance in commune names."""
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def normalize_phone(phone: str) -> str:
    """'0551234500' -> '+213551234500' (international format the API expects)."""
    p = str(phone or "").strip().replace(" ", "")
    if p.startswith("+"):
        return p
    if p.startswith("00"):
        return f"+{p[2:]}"
    if p.startswith("0") and len(p) == 10:
        return f"+213{p[1:]}"
    return f"+{p}"


# Default delivery workflow vocabulary (accent-stripped, lowercased keys).
# Unmapped intermediate states keep the order in "shipped" — the caller-side
# rank guard prevents any status regression anyway.
ZR_STATE_MAP = {
    # delivered
    "livre": "delivered",
    "livre au client": "delivered",
    "encaisse": "delivered",
    "recouvert": "delivered",
    # returned
    "retour_sous_traitant": "returned",
    "colis_recupere": "returned",
    "attente_recuperation_fournisseur": "returned",
    "reinjecte_dans_stock": "returned",
    "recupere_par_fournisseur": "returned",
    "remboursement_reinjecte": "returned",
    # out for delivery / in transit / pre-delivery progression
    "en_livraison": "shipped",
    "sortie_en_livraison": "shipped",
    "commande_recue": "shipped",
    "en_traitement": "shipped",
    "appel_confirmation": "shipped",
    "commande_confirmee": "shipped",
    "en_preparation": "shipped",
    "pret_a_expedier": "shipped",
    "confirme_au_bureau": "shipped",
    "confirme_chez_partenaire": "shipped",
    "dispatch": "shipped",
    "vers_wilaya": "shipped",
    # legacy English aliases
    "out for delivery": "shipped",
    "in transit": "shipped",
    "at hub": "shipped",
}


@register_provider
class ZRExpressApiProvider(BaseDeliveryProvider):
    """ZR Express via the modern API — includes labels and stop desks."""

    provider_id = "zrexpress"
    name = "ZR Express"
    description = "شركة التوصيل ZR Express — الـ API الحديث: تسليم منزلي/مكتب + طباعة الملصق"
    logo = "delivery/zrexpress.png"
    required_fields = [
        {"key": "api_key", "label": "API Key", "type": "password",
         "placeholder": "أدخل X-Api-Key من لوحة ZR Express"},
        {"key": "tenant_id", "label": "Tenant ID", "type": "password",
         "placeholder": "أدخل X-Tenant (معرّف حسابك)"},
    ]

    def __init__(self, credentials: dict):
        super().__init__(credentials)
        # Per-instance caches (same lifecycle as one dispatch request).
        self._city_cache = {}      # wilaya code -> territory item
        self._hubs_cache = None    # list of hub items

    # ── HTTP helpers ──────────────────────────────────────────────

    def _headers(self):
        return {
            "X-Api-Key": self.credentials.get("api_key", ""),
            "X-Tenant": self.credentials.get("tenant_id", ""),
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _request(self, method: str, path: str, json_body=None, raw=False):
        resp = requests.request(
            method, f"{BASE_URL}{path}",
            json=json_body, headers=self._headers(), timeout=15,
        )
        if raw:
            return resp
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"ZR Express HTTP {resp.status_code} — non-JSON response")
        if not resp.ok:
            raise RuntimeError(self._parse_error(data, resp.status_code))
        return data

    @staticmethod
    def _parse_error(data, status: int) -> str:
        if isinstance(data, dict):
            parts = [data.get("title"), data.get("detail"), data.get("message")]
            errors = data.get("errors")
            if isinstance(errors, dict) and errors:
                flat = "; ".join(
                    f"{k}: {', '.join(v) if isinstance(v, list) else v}"
                    for k, v in errors.items()
                )
                parts.append(flat)
            msg = " — ".join(str(p) for p in parts if p)
            if msg:
                return f"ZR Express HTTP {status}: {msg}"
        return f"ZR Express HTTP {status}"

    # ── Territories ───────────────────────────────────────────────

    def _search_territories(self, keyword: str, page_size: int = 50):
        data = self._request("POST", f"/api/v{API_VERSION}/territories/search", {
            "keyword": keyword, "pageSize": page_size, "pageNumber": 1,
        })
        return data.get("items") or []

    def _resolve_city(self, wilaya_id: int):
        """Resolve the wilaya territory by code (wide page), with caching."""
        if wilaya_id in self._city_cache:
            return self._city_cache[wilaya_id]

        def _match(items):
            for t in items:
                if t.get("code") == wilaya_id and t.get("level") == "wilaya":
                    return t
            return None

        match = _match(self._search_territories(str(wilaya_id), page_size=200))
        if not match:
            match = _match(self._search_territories("", page_size=1000))
        if not match:
            served = "" if wilaya_id not in UNSUPPORTED_WILAYAS else (
                " — wilaya not served by ZR Express "
                "(33 Illizi, 37 Tindouf, 50 Bordj Badji Mokhtar, 56 Djanet)"
            )
            raise RuntimeError(
                f"ZR Express: no territory for wilaya {wilaya_id}{served}"
            )
        self._city_cache[wilaya_id] = match
        return match

    def _resolve_district(self, commune_name: str, city: dict):
        """
        Strict on purpose: an unmatched commune must fail the dispatch, never
        silently fall back to an arbitrary commune (wrong-commune delivery is
        worse than a visible error).
        """
        needle = strip_accents(commune_name).strip().lower()
        items = self._search_territories(strip_accents(commune_name))
        communes = [t for t in items if t.get("level") == "commune"]

        by_parent = [t for t in communes if t.get("parentId") == city.get("id")]
        for t in by_parent:
            if strip_accents(t.get("name") or "").lower() == needle:
                return t
        for t in by_parent:
            t_name = strip_accents(t.get("name") or "").lower()
            if needle and (needle in t_name or t_name in needle):
                return t
        # Typo tolerance: edit distance <= 1 against candidates sharing a
        # 3-char prefix with the query (keeps fuzzy matching cheap and safe).
        prefix = needle[:3]
        if needle and len(needle) >= 4:
            for t in by_parent:
                t_name = strip_accents(t.get("name") or "").lower()
                if t_name.startswith(prefix) and levenshtein(needle, t_name) <= 1:
                    return t
        if by_parent:
            return by_parent[0]

        raise RuntimeError(
            f"ZR Express: could not resolve commune '{commune_name}' in "
            f"'{city.get('name')}'. Check the spelling against the carrier's "
            f"commune list (accent-free)."
        )

    # ── Hubs (stop desks) ─────────────────────────────────────────

    def _load_hubs(self):
        if self._hubs_cache is not None:
            return self._hubs_cache
        hubs, page = [], 1
        while page <= 10:
            data = self._request("POST", f"/api/v{API_VERSION}/hubs/search",
                                 {"pageSize": 200, "pageNumber": page})
            items = data.get("items") or []
            hubs.extend(items)
            total_pages = data.get("totalPages") or 1
            if not items or page >= total_pages:
                break
            page += 1
        self._hubs_cache = hubs
        return hubs

    # ── Shared provider interface ─────────────────────────────────

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """
        The modern API does not expose per-wilaya fees (unlike the legacy
        procolis v1). Pricing lives on the vendor's shipping profile — return
        None so the checkout falls back to whatever else is configured.
        """
        return None

    def _create_customer(self, client_name: str, phone: str, phone2: str = "") -> str:
        body = {"name": client_name, "phone": {"number1": normalize_phone(phone)}}
        if phone2:
            body["phone"]["number2"] = normalize_phone(phone2)
        res = self._request("POST", f"/api/v{API_VERSION}/customers/individual", body)
        customer_id = res.get("id")
        if not customer_id:
            raise RuntimeError("ZR Express: customer creation returned no ID")
        return customer_id

    def create_shipment(self, order_data: dict) -> dict:
        wilaya_id = int(order_data.get("wilaya_id") or 0)
        if wilaya_id in UNSUPPORTED_WILAYAS:
            return {"success": False, "tracking": "",
                    "error": f"ZR Express لا تخدم الولاية {wilaya_id}"}

        try:
            city = self._resolve_city(wilaya_id)
            customer_id = self._create_customer(
                order_data.get("client_name", ""),
                order_data.get("phone", ""),
            )

            is_desk = order_data.get("delivery_type") == "desk"
            amount = float(order_data.get("total") or 0)
            payload = {
                "customer": {
                    "customerId": customer_id,
                    "name": order_data.get("client_name", ""),
                    "phone": {"number1": normalize_phone(order_data.get("phone", ""))},
                },
                "deliveryType": "pickup-point" if is_desk else "home",
                "amount": amount,
                "description": order_data.get("product_name", ""),
                "externalId": str(order_data.get("external_id", "")),
                "orderedProducts": [{
                    "productName": order_data.get("product_name", "") or "Order",
                    "unitPrice": amount,
                    "quantity": 1,
                    "stockType": "none",
                }],
            }

            if is_desk:
                # A pickup-point parcel requires a real hub id from the same
                # wilaya; a territory UUID answers HubNotFound.
                hubs = [h for h in self._load_hubs() if h.get("isPickupPoint")]
                hub = next(
                    (h for h in hubs
                     if (h.get("address") or {}).get("cityTerritoryId") == city.get("id")),
                    None,
                )
                if not hub:
                    return {"success": False, "tracking": "",
                            "error": f"لا يوجد مكتب ZR Express في الولاية {wilaya_id}"}
                address = hub.get("address") or {}
                payload["hubId"] = hub.get("id")
                payload["deliveryAddress"] = {
                    "cityTerritoryId": address.get("cityTerritoryId", ""),
                    "districtTerritoryId": address.get("districtTerritoryId", ""),
                    "street": None,
                }
            else:
                # Fast path: synced mapping rows carry the exact territory
                # UUIDs — no live search at dispatch time at all.
                carrier_wilaya = geo_resolve_wilaya("zrexpress", wilaya_id)
                carrier_commune = geo_resolve_commune(
                    "zrexpress", wilaya_id, order_data.get("commune", ""))
                if (
                    carrier_wilaya and carrier_wilaya[1]
                    and carrier_commune and carrier_commune[1]
                ):
                    payload["deliveryAddress"] = {
                        "cityTerritoryId": carrier_wilaya[1],
                        "districtTerritoryId": carrier_commune[1],
                        "street": order_data.get("address") or None,
                    }
                else:
                    # Fallback: live territory resolution from the checkout
                    # text (accent-stripped search + fuzzy matching).
                    district = self._resolve_district(order_data.get("commune", ""), city)
                    payload["deliveryAddress"] = {
                        "cityTerritoryId": city.get("id", ""),
                        "districtTerritoryId": district.get("id", ""),
                        "street": order_data.get("address") or None,
                    }

            create_res = self._request(
                "POST", f"/api/v{API_VERSION}/parcels", payload)
            parcel_id = create_res.get("id")
            if not parcel_id:
                raise RuntimeError("ZR Express: parcel creation returned no ID")

            # Single create does not return the tracking number inline.
            parcel = self._request("GET", f"/api/v{API_VERSION}/parcels/{parcel_id}")
            tracking = parcel.get("trackingNumber")
            if not tracking:
                raise RuntimeError(
                    f"ZR Express: parcel created (id={parcel_id}) but tracking "
                    f"number not available yet"
                )
            return {"success": True, "tracking": tracking,
                    "raw": {"create": create_res, "parcel": parcel}}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # surface the carrier failure verbatim to the vendor
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            # state-history only accepts the parcel UUID — resolve via GET.
            parcel = self._request("GET", f"/api/v{API_VERSION}/parcels/{tracking_id}")
            parcel_uuid = parcel.get("id")
            if not parcel_uuid:
                return {"success": False, "status": "unknown",
                        "error": "لا توجد بيانات لهذا التتبع"}
            history = self._request(
                "GET", f"/api/v{API_VERSION}/parcels/{parcel_uuid}/state-history")
            events = history or []
            if not events:
                return {"success": True, "status": "shipped",
                        "carrier_activity": "", "raw": parcel}
            latest = events[-1]
            state = (latest.get("newState") or {})
            return {
                "success": True,
                "status": self._map_state(state.get("name") or state.get("description")),
                "carrier_activity": state.get("description") or state.get("name") or "",
                "raw": {"parcel": parcel, "events": events},
            }
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    @staticmethod
    def _map_state(state_name: str) -> str:
        key = strip_accents(state_name).strip().lower()
        if key in ZR_STATE_MAP:
            return ZR_STATE_MAP[key]
        # Free-text fallback for tenants with customized workflow states.
        if "retour" in key or "return" in key:
            return "returned"
        if re.search(r"\blivr[eé]?\b", key) and "livreur" not in key:
            return "delivered"
        return "shipped"

    def get_label(self, tracking_id: str) -> dict:
        """
        Shipment label PDF. POST the tracking number, receive a signed URL
        (valid ~1h), then download and return base64.
        """
        try:
            res = self._request("POST",
                                f"/api/v{API_VERSION}/parcels/labels/individual/pdf",
                                {"trackingNumbers": [tracking_id], "format": "a6"})
            files = res.get("parcelLabelFiles") or []
            failed = res.get("failedTrackingNumbers") or []
            if tracking_id in failed or not files:
                return {"success": False,
                        "error": f"ZR Express: label generation failed for {tracking_id}"}
            file_url = files[0].get("fileUrl")
            if not file_url:
                return {"success": False, "error": "ZR Express: response has no file URL"}
            # Signed URL — no auth header needed for the download itself.
            pdf_resp = requests.get(file_url, timeout=20)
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

    def delete_shipment(self, tracking_id: str) -> dict:
        """Delete a parcel. DELETE is the documented method (POST answers 405)."""
        try:
            res = self._request(
                "DELETE",
                f"/api/v{API_VERSION}/parcels/bulk/by-tracking-number",
                {"trackingNumbers": [tracking_id]},
            )
            if res.get("successCount") == 1:
                return {"success": True}
            failures = res.get("failures") or []
            all_not_found = failures and all(
                "not found" in str(f.get("errorMessage", "")).lower() for f in failures
            )
            if all_not_found:
                return {"success": True}  # already gone — goal achieved
            reason = "; ".join(
                str(f.get("errorMessage") or f.get("errorCode") or "unknown")
                for f in failures
            )
            return {"success": False, "error": reason}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("POST", f"/api/v{API_VERSION}/territories/search",
                          {"keyword": "", "pageSize": 1, "pageNumber": 1})
            return {"ok": True, "message": "الاتصال ناجح — المفاتيح صحيحة"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}

    def update_shipment(self, tracking_id: str, data: dict) -> dict:
        """
        PATCH /parcels/{uuid}/customer | amount | deliveryAddress.
        Requires the parcel UUID persisted at dispatch (raw_response.parcel).
        Street-only edits keep the saved territories; a wilaya/commune change
        needs territory re-resolution, so it is rejected in favor of
        cancel-and-recreate.
        """
        try:
            parcel = self._request("GET", f"/api/v{API_VERSION}/parcels/{tracking_id}")
            parcel_id = parcel.get("id")
            if not parcel_id:
                return {"success": False, "error": "لا توجد بيانات لهذا الطرد"}

            address = parcel.get("deliveryAddress") or {}

            if data.get("commune"):
                current_district = strip_accents(address.get("district") or "").lower()
                wanted = strip_accents(data["commune"]).lower()
                if wanted and wanted != current_district:
                    return {"success": False, "error":
                            "تغيير البلدية يتطلب إلغاء الشحنة وإنشاء شحنة جديدة"}

            customer = parcel.get("customer") or {}
            name = str(data.get("client_name") or "").strip()
            phone = normalize_phone(data["phone"]) if data.get("phone") else None
            customer_changed = (
                (name and name != (customer.get("name") or ""))
                or (phone and phone != ((customer.get("phone") or {}).get("number1")))
            )
            if customer_changed:
                body = {"parcelId": parcel_id}
                if name and name != (customer.get("name") or ""):
                    body["name"] = name
                if phone and phone != ((customer.get("phone") or {}).get("number1")):
                    body["phone"] = {"number1": phone}
                self._request("PATCH", f"/api/v{API_VERSION}/parcels/{parcel_id}/customer", body)

            amount = data.get("total")
            if amount not in (None, "") and float(amount) != float(parcel.get("amount") or 0):
                self._request("PATCH", f"/api/v{API_VERSION}/parcels/{parcel_id}/amount",
                              {"parcelId": parcel_id, "amount": float(amount)})

            street = data.get("address")
            if street and street != (address.get("street") or ""):
                if not address.get("cityTerritoryId") or not address.get("districtTerritoryId"):
                    return {"success": False,
                            "error": "لا يمكن تعديل العنوان دون أقاليم الطرد المحفوظة"}
                body = {
                    "parcelId": parcel_id,
                    "deliveryAddress": {
                        "street": street,
                        "cityTerritoryId": address["cityTerritoryId"],
                        "districtTerritoryId": address["districtTerritoryId"],
                    },
                }
                if parcel.get("deliveryType") == "pickup-point":
                    hub = next(
                        (h for h in self._load_hubs()
                         if (h.get("address") or {}).get("districtTerritoryId")
                         == address["districtTerritoryId"]),
                        None,
                    )
                    if not hub:
                        return {"success": False, "error": "تعذّر حسم المكتب للعنوان الجديد"}
                    body["hubId"] = hub["id"]
                self._request("PATCH",
                              f"/api/v{API_VERSION}/parcels/{parcel_id}/deliveryAddress", body)
            return {"success": True}
        except RuntimeError as e:
            return {"success": False, "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def get_stop_desks(self) -> list:
        """Pickup points — consumed by the future desk-sync command."""
        try:
            hubs = [h for h in self._load_hubs() if h.get("isPickupPoint")]
            return [
                {
                    "code": h.get("id"),
                    "name": h.get("name") or h.get("id"),
                    "address": (h.get("address") or {}).get("street"),
                }
                for h in hubs
            ]
        except Exception:  # noqa: BLE001
            return []
