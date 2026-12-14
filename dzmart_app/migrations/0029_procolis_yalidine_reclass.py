# -*- coding: utf-8 -*-
"""
نقل 8 شركات من نسخ Ecotrack الخاطئة إلى محركاتها الصحيحة:
- 4 إلى محرك Procolis القديم: ABEX، Leopard، Colilog، Flash
- 4 إلى محرك يالidine: Yalitec، GuepEx، Easy and Speed، We Can
+ إضافة Economiqua (محرك يالidine) للكتالوج.
الفرض FKs تبقى سليمة — تحديث الصف نفسه لا حذفه.
"""
from django.db import migrations

RENAMES = {
    'ecotrack_abex': 'abex',
    'ecotrack_colilog_express': 'colilog',
    'ecotrack_leopar_express': 'leopard_express',
    'ecotrack_flashdz': 'flash_delivery',
    'ecotrack_yalitec': 'yalitec',
    'ecotrack_guepex': 'guepex',
    'ecotrack_easy_and_speed': 'easy_and_speed',
    'ecotrack_we_can_services': 'wecan',
}


def forwards(apps, schema_editor):
    DeliveryProvider = apps.get_model('dzmart_app', 'DeliveryProvider')
    for old, new in RENAMES.items():
        DeliveryProvider.objects.filter(provider_id=old).update(provider_id=new)
    DeliveryProvider.objects.get_or_create(
        provider_id='economiqua',
        defaults={
            'name': 'Economiqua',
            'description': 'توصيل إيكونوميكا — نفس محرك يالidine (API ID + Token)',
            'is_active': True,
        },
    )


def backwards(apps, schema_editor):
    DeliveryProvider = apps.get_model('dzmart_app', 'DeliveryProvider')
    DeliveryProvider.objects.filter(provider_id='economiqua').delete()
    for old, new in RENAMES.items():
        DeliveryProvider.objects.filter(provider_id=new).update(provider_id=old)


class Migration(migrations.Migration):

    dependencies = [
        ('dzmart_app', '0028_delete_siteconfig_advertisement_slide_seconds_and_more'),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
