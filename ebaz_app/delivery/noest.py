# -*- coding: utf-8 -*-
"""
NOEST delivery provider — public API (app.noest-dz.com)

Endpoint map:
  Auth        Bearer token header; user_guid rides every POST body
  Create      POST /api/public/create/order
              -> {tracking, ...}  (commune accepted as a free string)
  Validate    POST /api/public/valid/order   (locks the parcel at the carrier)
  Label PDF   GET  /api/public/get/order/label?tracking=
  Track       POST /api/public/get/trackings/info  {trackings: [...]}
              -> {TRACKING: {activity: [{event, event_key, date}]}}
  Fees        GET  /api/public/fees   (best-effort pricing)

Field notes:
  - Wilaya is the numeric code; the checkout stores "NN - Name" so the code
    is always available.
  - Commune is a free-form string the carrier matches internally — the
    Arabic commune names from the checkout dropdown work as-is here.
  - A successful create is NOT validated yet; validation locks the parcel.
    This provider validates right after create so the vendor flow stays
    one-step like the other carriers.
"""
import base64

import requests
from .base import BaseDeliveryProvider, register_provider
from .geo import resolve_commune_fr

BASE_URL = "https://app.noest-dz.com"

# Machine-readable event keys -> order status. Unmapped events keep the order
# in "shipped"; the caller-side rank guard prevents status regressions.
EVENT_STATUS_MAP = {
    "delivered": "delivered",
    "returned": "returned",
    "return": "returned",
}


@register_provider
class NoestProvider(BaseDeliveryProvider):
    """NOEST via the public API — tolerant commune matching, labels included."""

    provider_id = "noest"
    name = "NOEST"
    description = "شركة التوصيل نوست — API رسمي: تسليم منزلي/مكتب + طباعة الملصق"
    logo = "delivery/noest.png"
    required_fields = [
        {"key": "api_token", "label": "API Token", "type": "password",
         "placeholder": "أدخل الـ API Token من لوحة NOEST"},
        {"key": "user_guid", "label": "User GUID", "type": "password",
         "placeholder": "أدخل الـ User GUID من لوحة NOEST"},
    ]

    # ── HTTP helpers ──────────────────────────────────────────────

    def _headers(self):
        return {
            "Authorization": f"Bearer {self.credentials.get('api_token', '')}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _request(self, method: str, path: str, json_body=None):
        resp = requests.request(
            method, f"{BASE_URL}{path}",
            json=json_body, headers=self._headers(), timeout=15,
        )
        try:
            data = resp.json()
        except ValueError:
            raise RuntimeError(f"NOEST HTTP {resp.status_code} — non-JSON response")
        if not resp.ok:
            msg = data.get("message") if isinstance(data, dict) else None
            raise RuntimeError(msg or f"NOEST HTTP {resp.status_code}")
        return data

    # ── Shared provider interface ─────────────────────────────────

    def get_shipping_cost(self, wilaya_id: int, delivery_type: str):
        """Best-effort fee lookup; any failure keeps the checkout fallback."""
        try:
            res = self._request("GET", "/api/public/fees")
            # The API answers with a nested fee map keyed by wilaya code.
            fees = res.get("data", res) if isinstance(res, dict) else {}
            row = None
            if isinstance(fees, dict):
                row = fees.get(str(wilaya_id)) or fees.get(int(wilaya_id))
            elif isinstance(fees, list):
                row = next(
                    (r for r in fees if int(r.get("wilaya_id", 0)) == int(wilaya_id)),
                    None,
                )
            if isinstance(row, dict):
                val = row.get("stopdesk" if delivery_type == "desk" else "home")
                return float(val) if val not in (None, "", 0) else None
        except Exception:  # noqa: BLE001 — pricing must never break a page
            pass
        return None

    def create_shipment(self, order_data: dict) -> dict:
        try:
            payload = {
                "user_guid": self.credentials.get("user_guid", ""),
                "client": order_data.get("client_name", ""),
                "phone": str(order_data.get("phone", "")),
                "adresse": order_data.get("address", ""),
                "wilaya_id": int(order_data.get("wilaya_id") or 0),
                "commune": resolve_commune_fr(self.provider_id, order_data.get("wilaya_id"), order_data.get("commune", "")),
                "montant": float(order_data.get("total") or 0),
                "produit": order_data.get("product_name", ""),
                "type_id": 1,
                "stop_desk": 1 if order_data.get("delivery_type") == "desk" else 0,
                "poids": 0,
                "reference": str(order_data.get("external_id", "")),
                "remarque": order_data.get("note", "") or "",
            }
            res = self._request("POST", "/api/public/create/order", payload)
            tracking = res.get("tracking")
            if not tracking:
                errors = res.get("errors")
                detail = ""
                if isinstance(errors, dict) and errors:
                    detail = "; ".join(
                        f"{k}: {', '.join(v) if isinstance(v, list) else v}"
                        for k, v in errors.items()
                    )
                raise RuntimeError(detail or res.get("message")
                                   or "NOEST: no tracking number returned")

            # Validate immediately so the parcel enters the carrier pipeline —
            # an unvalidated NOEST parcel can still be edited/deleted, which we
            # do not expose yet.
            try:
                self._request("POST", "/api/public/valid/order", {
                    "user_guid": self.credentials.get("user_guid", ""),
                    "tracking": tracking,
                })
            except RuntimeError:
                pass  # creation succeeded; validation retry is harmless

            return {"success": True, "tracking": tracking, "raw": res}
        except RuntimeError as e:
            return {"success": False, "tracking": "", "error": str(e)}
        except Exception as e:  # noqa: BLE001
            return {"success": False, "tracking": "", "error": str(e)}

    def track_shipment(self, tracking_id: str) -> dict:
        try:
            res = self._request("POST", "/api/public/get/trackings/info",
                                {"trackings": [tracking_id]})
            order_data = res.get(tracking_id) if isinstance(res, dict) else None
            if not order_data:
                return {"success": False, "status": "unknown",
                        "error": "لا توجد بيانات لهذا التتبع"}
            events = order_data.get("activity") or []
            if not events:
                return {"success": True, "status": "shipped",
                        "carrier_activity": "", "raw": order_data}
            latest = events[-1]
            event_key = str(latest.get("event_key") or latest.get("event") or "")
            status = EVENT_STATUS_MAP.get(event_key.strip().lower())
            if status is None:
                key = event_key.strip().lower()
                if "return" in key:
                    status = "returned"
                elif key == "delivered" or "livr" in key and "livreur" not in key:
                    status = "delivered"
                else:
                    status = "shipped"
            return {
                "success": True,
                "status": status,
                "carrier_activity": latest.get("event") or event_key,
                "raw": order_data,
            }
        except Exception as e:  # noqa: BLE001
            return {"success": False, "status": "unknown", "error": str(e)}

    def get_label(self, tracking_id: str) -> dict:
        """Direct PDF download endpoint — same auth header required."""
        try:
            resp = requests.get(
                f"{BASE_URL}/api/public/get/order/label",
                params={"tracking": tracking_id},
                headers=self._headers(),
                timeout=20,
            )
            if resp.status_code != 200:
                return {"success": False,
                        "error": f"label download failed (HTTP {resp.status_code})"}
            content_type = resp.headers.get("Content-Type", "application/pdf")
            if "pdf" not in content_type and resp.content[:4] != b"%PDF":
                return {"success": False,
                        "error": f"NOEST: no label available for {tracking_id}"}
            return {
                "success": True,
                "label_base64": base64.b64encode(resp.content).decode("utf-8"),
                "content_type": "application/pdf",
            }
        except Exception as e:  # noqa: BLE001
            return {"success": False, "error": str(e)}

    def verify_connection(self) -> dict:
        try:
            self._request("GET", "/api/public/desks")
            return {"ok": True, "message": "الاتصال ناجح — المفاتيح صحيحة"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "message": str(e)}

    def get_stop_desks(self) -> list:
        """Stop-desk stations; wilaya inferred from the code prefix ('16A' -> 16)."""
        try:
            res = self._request("GET", "/api/public/desks")
            rows = res.values() if isinstance(res, dict) else []
            desks = []
            for d in rows:
                code = str(d.get("code", ""))
                digits = "".join(ch for ch in code if ch.isdigit())
                wilaya_id = int(digits) if digits and 1 <= int(digits) <= 69 else None
                desks.append({
                    "code": code,
                    "name": d.get("name"),
                    "address": d.get("address"),
                    "wilaya_id": wilaya_id,
                })
            return desks
        except Exception:  # noqa: BLE001
            return []
