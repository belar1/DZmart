# -*- coding: utf-8 -*-
"""
Dispatch-time geo resolution bridge.

Looks up how a carrier spells a wilaya/commune from the mapping tables
(populated by `sync_carrier_geo`). Returns None when no mapping row exists
so callers can fall back to their previous behavior.

المطابقة المطبَّعة (2026-10-31): أسماء الشركات تختلف عن مرجعنا بحروف
("Bab Azzouar" مقابل "Bab Ezzouar") وهمزات وشرطات — سلسلة الأولوية أدناه
تحاول الحرفي ثم المطبَّع ثم الضبابي (تشابه ≥ 85%) قبل الاستسلام،
بنفس فلسفة dz-delivery (loose-names) لكن من مرجعنا المحلي بلا نداء خارجي.
"""
import unicodedata
from difflib import SequenceMatcher

from dzmart_app.models import CarrierCommune, CarrierWilaya, Commune

FUZZY_THRESHOLD = 0.85


def _normalize_name(s: str) -> str:
    """توحيد الاسم: بلا تشكيل/همزات، صغير، حروف وأرقام فقط."""
    s = unicodedata.normalize('NFD', s or '')
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return ''.join(c for c in s.lower() if c.isalnum())


def _pick_best(candidates, wanted_norm: str, threshold=FUZZY_THRESHOLD):
    """أفضل مرشح بالتشابه الضبابي على الصيغ المطبَّعة، أو None."""
    best, best_ratio = None, 0.0
    for c in candidates:
        for name in (c.name_fr, c.name_ar):
            ratio = SequenceMatcher(None, _normalize_name(name), wanted_norm).ratio()
            if ratio > best_ratio:
                best, best_ratio = c, ratio
    return best if best_ratio >= threshold else None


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
        # مطابقة مطبَّعة/ضبابية — زبونك قد يكتب "Bab Azzouar" ومرجعنا "Bab Ezzouar"
        candidates = list(Commune.objects.filter(wilaya__code=wilaya_code))
        commune = next(
            (c for c in candidates
             if _normalize_name(c.name_ar) == _normalize_name(commune_ar)
             or _normalize_name(c.name_fr) == _normalize_name(commune_ar)),
            None,
        ) or _pick_best(candidates, _normalize_name(commune_ar))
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
        from dzmart_app.models import Wilaya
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
        candidates = list(Commune.objects.filter(wilaya__code=wilaya_code))
        wanted = commune_ar.strip()
        commune = next(
            (c for c in candidates if c.name_ar == wanted), None)
        if not commune:
            commune = next(
                (c for c in candidates if c.name_fr and c.name_fr.lower() == wanted.lower()),
                None)
        if not commune:
            # مطابقة مطبَّعة (بلا همزات/شرطات/حالة أحرف)
            wanted_norm = _normalize_name(wanted)
            commune = next(
                (c for c in candidates
                 if _normalize_name(c.name_ar) == wanted_norm
                 or _normalize_name(c.name_fr or '') == wanted_norm),
                None)
        if not commune:
            # ضبابية: "Bab Azzouar" ← "Bab Ezzouar" (تشابه ≥ 85%)
            commune = _pick_best(candidates, _normalize_name(wanted))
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
