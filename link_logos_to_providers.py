#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ربط شعارات شركات التوصيل بالسجلات في قاعدة البيانات.
المصدر: assets/delivery (الملفات الحالية) — يُعيد الربط قسراً لتحديث الروابط القديمة.
"""
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'dzmart.settings')
django.setup()

from django.core.files import File
from dzmart_app.models import DeliveryProvider
from dzmart_app.delivery import get_all_providers

def link_all_logos():
    providers = get_all_providers()
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    assets_dir = os.path.join(BASE_DIR, 'assets', 'delivery')

    print(f"جارٍ ربط الشعارات بـ {len(providers)} شركة...")
    updated, missing = 0, []

    for p in providers:
        try:
            obj = DeliveryProvider.objects.get(provider_id=p['id'])
            logo_filename = os.path.basename(p.get('logo') or '')
            logo_path = os.path.join(assets_dir, logo_filename) if logo_filename else ''

            if logo_path and os.path.exists(logo_path):
                if (obj.logo.name != f'delivery/{logo_filename}'
                        or not obj.logo.storage.exists(obj.logo.name)):
                    with open(logo_path, 'rb') as f:
                        obj.logo.save(logo_filename, File(f), save=True)
                    print(f"✅ {p['name']}: {logo_filename}")
                    updated += 1
                else:
                    print(f"ℹ️  محدث مسبقاً: {p['name']}")
            else:
                # لا شعار في السجل أو الملف غير موجود — نبقي الحقل فارغاً
                if obj.logo:
                    old = obj.logo.name
                    obj.logo = None
                    obj.save(update_fields=['logo'])
                    print(f"🧹 أُفرغ شعار مكسور: {p['name']} ({old})")
                missing.append(p['name'])
        except DeliveryProvider.DoesNotExist:
            print(f"❌ الشركة غير موجودة في قاعدة البيانات: {p['name']}")

    print(f"\n✅ تم تحديث {updated} شركة. بدون شعار: {len(missing)}")

if __name__ == '__main__':
    link_all_logos()
