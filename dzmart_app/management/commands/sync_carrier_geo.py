# -*- coding: utf-8 -*-
"""
Sync per-carrier spellings into CarrierWilaya / CarrierCommune.

Matching stages (per wilaya scope):
  1. exact match on the reference French name
  2. normalized match (accents, hyphens, case)
  3. Levenshtein <= 2 (typo tolerance)

Credentials: reused from any enabled vendor delivery setting for the
provider; CLI flags override. Yalidine exposes its own French spellings
via GET /v1/wilayas + /v1/communes; ZR Express exposes territories
(including UUIDs) via POST /territories/search.

Usage:
    python manage.py sync_carrier_geo yalidine
    python manage.py sync_carrier_geo zrexpress
    python manage.py sync_carrier_geo yalidine --api-id ID --api-token TOK
"""
import re
import unicodedata

import requests
from django.core.management.base import BaseCommand, CommandError

from dzmart_app.models import CarrierCommune, CarrierWilaya, Commune, Wilaya
from dzmart_app.models import VendorDeliverySetting


def strip_accents(text: str) -> str:
    return "".join(
        c for c in unicodedata.normalize("NFKD", str(text or ""))
        if not unicodedata.combining(c)
    )


def normalize(text: str) -> str:
    """Aggressive normalization for stage-2 matching."""
    t = strip_accents(text).lower().strip()
    return re.sub(r"[\s\-\u0640_']+", "", t)


def levenshtein(a: str, b: str) -> int:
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


def _credentials(provider_id: str, options: dict) -> dict:
    creds = {}
    setting = (
        VendorDeliverySetting.objects
        .filter(provider__provider_id=provider_id, is_enabled=True)
        .select_related('provider')
        .first()
    )
    if setting:
        creds = dict(setting.credentials or {})
    overrides = {
        'api_id': options.get('api_id'),
        'api_token': options.get('api_token'),
        'api_key': options.get('api_key'),
        'tenant_id': options.get('tenant_id'),
    }
    creds.update({k: v for k, v in overrides.items() if v})
    return creds


def _match_commune(wilaya: Wilaya, carrier_name: str):
    """3-stage match of a carrier spelling against our communes in one wilaya."""
    ref_by_fr = {c.name_fr: c for c in wilaya.communes.all()}
    # stage 1: exact
    if carrier_name in ref_by_fr:
        return ref_by_fr[carrier_name], 'exact'
    # stage 2: normalized
    target = normalize(carrier_name)
    for name_fr, commune in ref_by_fr.items():
        if normalize(name_fr) == target or normalize(commune.name_ar) == target:
            return commune, 'normalized'
    # stage 3: levenshtein <= 2 against French spellings (shared-prefix guard)
    prefix = target[:3]
    for name_fr, commune in ref_by_fr.items():
        candidate = normalize(name_fr)
        if candidate.startswith(prefix) and levenshtein(target, candidate) <= 2:
            return commune, 'levenshtein'
    return None, 'unmatched'


class YalidineSync:
    BASE = 'https://api.yalidine.app/v1'

    def __init__(self, creds: dict, stdout):
        self.creds = creds
        self.stdout = stdout

    def headers(self):
        return {
            'X-API-ID': self.creds.get('api_id', ''),
            'X-API-TOKEN': self.creds.get('api_token', ''),
            'Accept': 'application/json',
        }

    def run(self):
        if not self.creds.get('api_id') or not self.creds.get('api_token'):
            raise CommandError(
                'Yalidine credentials not found — configure a vendor '
                'connection first or pass --api-id/--api-token'
            )
        # wilayas: [{id, name}]
        res = requests.get(f'{self.BASE}/wilayas/?page_size=1000',
                           headers=self.headers(), timeout=15)
        res.raise_for_status()
        wilaya_rows = res.json().get('data') or []

        # communes: paginated [{id, name, wilaya_id}]
        commune_rows, page = [], 1
        while page <= 10:
            res = requests.get(f'{self.BASE}/communes/?page_size=1000&page={page}',
                               headers=self.headers(), timeout=15)
            res.raise_for_status()
            data = res.json()
            rows = data.get('data') or []
            commune_rows.extend(rows)
            if not rows or not data.get('has_more'):
                break
            page += 1

        mapped_wilayas = 0
        for row in wilaya_rows:
            wilaya = Wilaya.objects.filter(code=int(row['id'])).first()
            if wilaya:
                CarrierWilaya.objects.update_or_create(
                    provider_id='yalidine', wilaya=wilaya,
                    defaults={'carrier_name': row['name']},
                )
                mapped_wilayas += 1

        matched, unmatched = 0, []
        for row in commune_rows:
            wilaya = Wilaya.objects.filter(code=int(row['wilaya_id'])).first()
            if not wilaya:
                unmatched.append((row['name'], f"wilaya {row['wilaya_id']} not in reference"))
                continue
            commune, stage = _match_commune(wilaya, row['name'])
            if commune:
                CarrierCommune.objects.update_or_create(
                    provider_id='yalidine', commune=commune,
                    defaults={'carrier_name': row['name']},
                )
                matched += 1
            else:
                unmatched.append((row['name'], f'{wilaya.code:02d} {wilaya.name_ar}'))

        return mapped_wilayas, len(wilaya_rows), matched, unmatched


class ZrSync:
    BASE = 'https://api.zrexpress.app'

    def __init__(self, creds: dict, stdout):
        self.creds = creds
        self.stdout = stdout

    def run(self):
        if not self.creds.get('api_key') or not self.creds.get('tenant_id'):
            raise CommandError(
                'ZR Express credentials not found — configure a vendor '
                'connection first or pass --api-key/--tenant-id'
            )
        headers = {
            'X-Api-Key': self.creds.get('api_key', ''),
            'X-Tenant': self.creds.get('tenant_id', ''),
            'Content-Type': 'application/json',
            'Accept': 'application/json',
        }
        territories, page = [], 1
        while page <= 10:
            res = requests.post(
                f'{self.BASE}/api/v1/territories/search',
                json={'keyword': '', 'pageSize': 1000, 'pageNumber': page},
                headers=headers, timeout=20,
            )
            res.raise_for_status()
            data = res.json()
            items = data.get('items') or []
            territories.extend(items)
            if not items or page >= (data.get('totalPages') or 1):
                break
            page += 1

        # wilaya-level territories (UUID -> official code)
        uuid_by_code = {}
        for t in territories:
            if t.get('level') == 'wilaya' and isinstance(t.get('code'), int):
                uuid_by_code[t['code']] = t

        mapped_wilayas = 0
        wilaya_by_uuid = {}
        for code, t in sorted(uuid_by_code.items()):
            wilaya = Wilaya.objects.filter(code=code).first()
            if wilaya:
                CarrierWilaya.objects.update_or_create(
                    provider_id='zrexpress', wilaya=wilaya,
                    defaults={'carrier_name': t.get('name') or '', 'carrier_id': t['id']},
                )
                wilaya_by_uuid[t['id']] = wilaya
                mapped_wilayas += 1

        matched, unmatched = 0, []
        for t in territories:
            if t.get('level') != 'commune':
                continue
            wilaya = wilaya_by_uuid.get(t.get('parentId'))
            if not wilaya:
                continue  # commune whose wilaya we don't serve/reference
            commune, stage = _match_commune(wilaya, t.get('name') or '')
            if commune:
                CarrierCommune.objects.update_or_create(
                    provider_id='zrexpress', commune=commune,
                    defaults={'carrier_name': t.get('name') or '', 'carrier_uuid': t['id']},
                )
                matched += 1
            else:
                unmatched.append((t.get('name'), f'{wilaya.code:02d} {wilaya.name_ar}'))

        return mapped_wilayas, len(uuid_by_code), matched, unmatched


class Command(BaseCommand):
    help = 'Sync per-carrier wilaya/commune spellings into the mapping tables'

    def add_arguments(self, parser):
        parser.add_argument('provider_id', choices=['yalidine', 'zrexpress'])
        parser.add_argument('--api-id')
        parser.add_argument('--api-token')
        parser.add_argument('--api-key')
        parser.add_argument('--tenant-id')

    def handle(self, *args, **options):
        provider_id = options['provider_id']
        creds = _credentials(provider_id, options)

        runner = YalidineSync(creds, self.stdout) if provider_id == 'yalidine' else ZrSync(creds, self.stdout)
        mapped_w, total_w, matched_c, unmatched = runner.run()

        self.stdout.write(self.style.SUCCESS(
            f'[{provider_id}] wilayas mapped: {mapped_w}/{total_w} | '
            f'communes matched: {matched_c} | unmatched: {len(unmatched)}'
        ))
        if unmatched:
            self.stdout.write(self.style.WARNING('unmatched communes:'))
            for name, why in unmatched[:20]:
                self.stdout.write(f'  - {name} ({why})')
            if len(unmatched) > 20:
                self.stdout.write(f'  ... and {len(unmatched) - 20} more')
