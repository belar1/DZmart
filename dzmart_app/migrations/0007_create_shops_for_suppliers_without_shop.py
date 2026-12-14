# -*- coding: utf-8 -*-
"""
إنشاء متجر لكل بائع مسجل ليس له متجر.

المشكلة: كان التسجيل ينشئ البائع فقط، والمتجر لا يُنشأ إلا عند فتح
البائع صفحة "إعدادات المتجر" بنفسه — فبقي كثير من البائعين بلا متجر،
ولا يجدهم المسؤول في اختيار "بائعو المتاجر". الآن يُنشأ المتجر مع
التسجيل مباشرة، وهذا الـ migration يعالج البائعين الحاليين.
"""
from django.db import migrations


def create_missing_shops(apps, schema_editor):
    Supplier = apps.get_model('dzmart_app', 'Supplier')
    Shop = apps.get_model('dzmart_app', 'Shop')
    SupplierShop = apps.get_model('dzmart_app', 'SupplierShop')

    for supplier in Supplier.objects.filter(supplier_shops__isnull=True):
        shop = Shop.objects.create(
            name=supplier.name,
            public_name=supplier.name,
            description=supplier.description,
            status=1,  # ShopStatus.ENABLED
        )
        SupplierShop.objects.create(
            supplier=supplier, shop=shop, is_approved=supplier.is_approved,
        )


def reverse_create_missing_shops(apps, schema_editor):
    # لا شيء — المتاجر المنشأة تبقى
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('dzmart_app', '0006_sync_delivery_providers_from_registry'),
    ]

    operations = [
        migrations.RunPython(create_missing_shops, reverse_create_missing_shops),
    ]
