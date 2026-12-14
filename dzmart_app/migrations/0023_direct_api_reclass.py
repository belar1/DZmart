# -*- coding: utf-8 -*-
"""
نقل 5 شركات من نسخ Ecotrack إلى درايفراتها المباشرة (إعادة تسمية provider_id)
+ إضافة MDM Express للكتالوج.
الفروض FKs (VendorDeliverySetting) تبقى سليمة لأن الصف نفسه يُحدَّث لا يُحذف.
"""
from django.db import migrations

RENAMES = {
    'ecotrack_maystro_delivery': 'maystro',
    'ecotrack_zimou_express': 'zimou',
    'ecotrack_elogistia': 'elogistia',
    'ecotrack_near_delivery': 'near_delivery',
    'ecotrack_ecom_dz': 'ecom_delivery',
}


def forwards(apps, schema_editor):
    DeliveryProvider = apps.get_model('dzmart_app', 'DeliveryProvider')
    for old, new in RENAMES.items():
        DeliveryProvider.objects.filter(provider_id=old).update(provider_id=new)
    DeliveryProvider.objects.get_or_create(
        provider_id='mdm',
        defaults={
            'name': 'MDM Express',
            'description': 'توصيل إم دي إم — API مباشر v2: مفتاح API + cityId للوجهة',
            'is_active': True,
        },
    )


def backwards(apps, schema_editor):
    DeliveryProvider = apps.get_model('dzmart_app', 'DeliveryProvider')
    DeliveryProvider.objects.filter(provider_id='mdm').delete()
    for old, new in RENAMES.items():
        DeliveryProvider.objects.filter(provider_id=new).update(provider_id=old)


class Migration(migrations.Migration):

    dependencies = [
        ('dzmart_app', '0022_quantitytier'),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
