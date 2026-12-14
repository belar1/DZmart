# -*- coding: utf-8 -*-
"""
Seed the geography reference tables from the official bilingual dataset.

Source: Algeria-Cities-main/json/algeria_cities.json
  69 wilayas, 1541 communes, Arabic + French names, official codes.

Dataset quirk handled here: 11 Touggourt communes are listed under
wilaya_code=30 (pre-2019 legacy) with wilaya_name="تقرت" — they are remapped
to wilaya 55, which is what the checkout dropdown already uses.

Usage:
    python manage.py sync_reference_data
    python manage.py sync_reference_data --source path/to/algeria_cities.json
"""
import json

from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.db import transaction

from dzmart_app.models import Wilaya, Commune

# The only known mislabeled grouping in the source dataset.
WILAYA_REMAPS = {
    # (wilaya_code in the dataset, wilaya_name in the dataset) -> correct code
    (30, 'تقرت'): 55,
}


class Command(BaseCommand):
    help = 'Seed Wilaya/Commune reference tables from the official bilingual dataset'

    def add_arguments(self, parser):
        parser.add_argument(
            '--source',
            default=str(settings.BASE_DIR / 'Algeria-Cities-main' / 'json' / 'algeria_cities.json'),
            help='Path to algeria_cities.json from the official dataset',
        )

    def handle(self, *args, **options):
        source = options['source']
        try:
            with open(source, encoding='utf-8') as f:
                rows = json.load(f)
        except FileNotFoundError:
            raise CommandError(f'dataset not found: {source}')

        if not isinstance(rows, list) or not rows:
            raise CommandError(f'invalid dataset format in {source}')

        wilayas_created = wilayas_updated = 0
        communes_created = communes_updated = 0
        remapped = 0

        # Pass 1: wilayas (names come from any row of each code)
        by_code = {}
        for row in rows:
            code = int(row['wilaya_code'])
            by_code.setdefault(code, {
                'name_ar': row['wilaya_name'],
                'name_fr': row['wilaya_name_fr'],
            })

        with transaction.atomic():
            for code, names in sorted(by_code.items()):
                obj, created = Wilaya.objects.update_or_create(
                    code=code,
                    defaults={'name_ar': names['name_ar'], 'name_fr': names['name_fr']},
                )
                if created:
                    wilayas_created += 1
                else:
                    wilayas_updated += 1

            # Pass 2: communes (with the Touggourt remap)
            for row in rows:
                code = int(row['wilaya_code'])
                name_key = (code, row['wilaya_name'])
                target_code = WILAYA_REMAPS.get(name_key, code)
                if target_code != code:
                    remapped += 1

                wilaya = Wilaya.objects.get(code=target_code)
                _, created = Commune.objects.update_or_create(
                    wilaya=wilaya,
                    name_ar=row['commune_name'],
                    defaults={
                        'name_fr': row['commune_name_fr'],
                        'code_commune': int(row['code_commune']) if row.get('code_commune') else None,
                    },
                )
                if created:
                    communes_created += 1
                else:
                    communes_updated += 1

        self.stdout.write(self.style.SUCCESS(
            f'wilayas: {wilayas_created} created / {wilayas_updated} updated | '
            f'communes: {communes_created} created / {communes_updated} updated | '
            f'remapped (Touggourt): {remapped}'
        ))
