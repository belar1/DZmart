# -*- coding: utf-8 -*-
"""
مزامنة شركات التوصيل في قاعدة البيانات مع الـ Registry الموجود في الكود.

المشكلة: migration 0003 كان يحتوي قائمة ثابتة (26 شركة) بينما الـ registry
توسّع إلى 38 شركة، والكود الذي كان يزامن تلقائياً في apps.py لا يعمل إلا
مع runserver في التطوير — فبقيت قاعدة بيانات الإنتاج ناقصة.

هذا الـ migration ينشئ الشركات الناقصة ويعطّل أي سجل قديم لم يعد له كود
(مثل zrexpress_zrexpress القديمة التي معرّفها لا يطابق الـ registry).
"""
from django.db import migrations


def sync_providers_from_registry(apps, schema_editor):
    DeliveryProvider = apps.get_model('dzmart_app', 'DeliveryProvider')

    # استيراد متأخر حتى لا يعتمد ترتيب تحميل الـ migration على كود التطبيق
    from dzmart_app.delivery import get_all_providers

    registry_ids = set()
    for plugin in get_all_providers():
        registry_ids.add(plugin['id'])
        DeliveryProvider.objects.get_or_create(
            provider_id=plugin['id'],
            defaults={
                'name': plugin['name'],
                'description': plugin['description'],
                'is_active': True,
            }
        )

    # تعطيل السجلات التي لا يقابلها كود (لا يمكن استعمالها أصلاً)
    DeliveryProvider.objects.exclude(provider_id__in=registry_ids).update(is_active=False)


def reverse_sync(apps, schema_editor):
    # لا شيء — البيانات المرجعية تُدار من الكود
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('dzmart_app', '0005_alter_supplier_is_approved_and_more'),
    ]

    operations = [
        migrations.RunPython(sync_providers_from_registry, reverse_sync),
    ]
