#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
سكربت لإنشاء جميع شركات Ecotrack في قاعدة البيانات
"""
import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'dzmart.settings')
django.setup()

from dzmart_app.models import DeliveryProvider
from dzmart_app.delivery import get_all_providers

def create_all_providers():
    """إنشاء جميع شركات التوصيل المسجلة في قاعدة البيانات"""
    providers = get_all_providers()
    print(f"تم العثور على {len(providers)} شركة توصيل مسجلة:")
    
    created_count = 0
    for p in providers:
        obj, created = DeliveryProvider.objects.get_or_create(
            provider_id=p['id'],
            defaults={
                'name': p['name'],
                'description': p['description'],
                'is_active': True
            }
        )
        if created:
            print(f"✅ تم إنشاء: {p['name']} ({p['id']})")
            created_count +=1
        else:
            print(f"⚠️  موجودة بالفعل: {p['name']} ({p['id']})")
    
    print(f"\n✅ انتهى! تم إنشاء {created_count} شركة جديدة.")
    print(f"إجمالي الشركات في قاعدة البيانات: {DeliveryProvider.objects.count()}")

if __name__ == "__main__":
    create_all_providers()