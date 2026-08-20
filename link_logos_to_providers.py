#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
سكربت لربط شعارات شركات التوصيل بالسجلات الموجودة في قاعدة البيانات
"""
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ebaz.settings')
django.setup()

from django.core.files import File
from ebaz_app.models import DeliveryProvider
from ebaz_app.delivery import get_all_providers

def link_all_logos():
    providers = get_all_providers()
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    media_delivery_dir = os.path.join(BASE_DIR, 'media', 'delivery')
    
    print(f"جارٍ ربط الشعارات بـ {len(providers)} شركة...")
    
    updated = 0
    for p in providers:
        try:
            obj = DeliveryProvider.objects.get(provider_id=p['id'])
            
            if p.get('logo') and not obj.logo:
                logo_filename = os.path.basename(p['logo'])
                logo_path = os.path.join(media_delivery_dir, logo_filename)
                
                if os.path.exists(logo_path):
                    with open(logo_path, 'rb') as f:
                        obj.logo.save(logo_filename, File(f), save=True)
                    print(f"✅ تم ربط الشعار لـ: {p['name']} ({logo_filename})")
                    updated +=1
                else:
                    print(f"⚠️  الشعار غير موجود لـ: {p['name']} ({logo_filename})")
            elif obj.logo:
                print(f"ℹ️  الشعار موجود بالفعل لـ: {p['name']}")
                
        except DeliveryProvider.DoesNotExist:
            print(f"❌ الشركة غير موجودة في قاعدة البيانات: {p['name']}")
    
    print(f"\n✅ انتهى! تم تحديث {updated} شركة بنجاح.")

if __name__ == "__main__":
    link_all_logos()