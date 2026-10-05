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
