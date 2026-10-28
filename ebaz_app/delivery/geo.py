# -*- coding: utf-8 -*-
"""
Dispatch-time geo resolution bridge.

Looks up how a carrier spells a wilaya/commune from the mapping tables
(populated by `sync_carrier_geo`). Returns None when no mapping row exists
so callers can fall back to their previous behavior.
"""
from ebaz_app.models import CarrierCommune, CarrierWilaya, Commune


def resolve_wilaya(provider_id: str, wilaya_code: int):
    """(carrier_name, carrier_id) for a wilaya code, or None."""
    row = (
        CarrierWilaya.objects
        .filter(provider_id=provider_id, wilaya__code=wilaya_code)
        .first()
    )
    if not row:
        return None
    return (row.carrier_name, row.carrier_id)


def resolve_commune(provider_id: str, wilaya_code: int, commune_ar: str):
    """(carrier_name, carrier_uuid) for an Arabic checkout commune name, or None."""
    if not commune_ar:
        return None
    commune = Commune.objects.filter(
        wilaya__code=wilaya_code, name_ar=commune_ar.strip()
    ).first()
    if not commune:
        return None
    row = CarrierCommune.objects.filter(
        provider_id=provider_id, commune=commune
    ).first()
    if not row:
        return None
    return (row.carrier_name, row.carrier_uuid)


# ==================== أسماء فرنسية لكل الشركات ====================
# الهدف: الملصق المطبوع يحمل الولاية والبلدية بالفرنسية لدى كل الشركات.
# سلسلة الأولوية: تسمية الشركة إن وُجدت في الجسر ← الاسم الفرنسي المرجعي
# ← النص الأصلي كما وصل (آخر سند — لا نفشل شحنة بسبب جغرافيا).

def resolve_wilaya_fr(provider_id: str, wilaya_code: int) -> str:
    """اسم الولاية بالفرنسية: تسمية الشركة المرصودة أو الاسم المرجعي."""
    try:
        row = (
            CarrierWilaya.objects
            .filter(provider_id=provider_id, wilaya__code=wilaya_code)
            .first()
        )
        if row and row.carrier_name:
            return row.carrier_name
        from ebaz_app.models import Wilaya
        w = Wilaya.objects.filter(code=wilaya_code).first()
        if w and w.name_fr:
            return w.name_fr
    except Exception:  # noqa: BLE001 — الجغرافيا لا توقف شحنة
        pass
    return str(wilaya_code or "")


def resolve_commune_fr(provider_id: str, wilaya_code: int, commune_ar: str) -> str:
    """اسم البلدية بالفرنسية: تسمية الشركة المرصودة أو الاسم المرجعي."""
    if not commune_ar:
        return commune_ar or ""
    try:
        commune = Commune.objects.filter(
            wilaya__code=wilaya_code,
        ).filter(name_ar=commune_ar.strip()).first()
        if not commune:
            commune = Commune.objects.filter(
                wilaya__code=wilaya_code,
                name_fr__iexact=commune_ar.strip(),
            ).first()
        if commune:
            row = CarrierCommune.objects.filter(
                provider_id=provider_id, commune=commune
            ).first()
            if row and row.carrier_name:
                return row.carrier_name
            if commune.name_fr:
                return commune.name_fr
    except Exception:  # noqa: BLE001 — الجغرافيا لا توقف شحنة
        pass
    return commune_ar
