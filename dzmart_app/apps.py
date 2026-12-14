# -*- coding: utf-8 -*-
"""
تكوين تطبيق النماذج المستخرجة
"""
import os

from django.apps import AppConfig
from django.db.models.signals import post_migrate
from django.dispatch import receiver
from django.utils.translation import gettext_lazy as _


class DzMartAppConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'dzmart_app'
    verbose_name = _('تطبيق DZ MART')


@receiver(post_migrate)
def sync_delivery_providers_with_registry(sender, **kwargs):
    """
    مزامنة شركات التوصيل في قاعدة البيانات مع الـ registry في الكود.

    تعمل بعد كل أمر migrate (محلياً وعند النشر على Railway)، فأي شركة
    جديدة تُضاف للكود تظهر تلقائياً في قاعدة البيانات، وأي سجل قديم
    لم يعد له كود يُعطَّل. get_or_create آمن للتشغيل المتكرر.
    """
    if sender.name != 'dzmart_app':
        return

    try:
        from .models import DeliveryProvider
        from .delivery import get_all_providers
        from django.core.files import File

        BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        media_delivery_dir = os.path.join(BASE_DIR, 'media', 'delivery')

        registry_ids = set()
        for p in get_all_providers():
            registry_ids.add(p['id'])
            obj, created = DeliveryProvider.objects.get_or_create(
                provider_id=p['id'],
                defaults={
                    'name': p['name'],
                    'description': p['description'],
                    'is_active': True
                }
            )

            # ربط الشعار من مجلد media إن وُجد (بيئة التطوير فقط)
            if created and p.get('logo'):
                logo_path = os.path.join(media_delivery_dir, os.path.basename(p['logo']))
                if os.path.exists(logo_path):
                    with open(logo_path, 'rb') as f:
                        obj.logo.save(os.path.basename(p['logo']), File(f), save=True)

        # تعطيل السجلات التي لا يقابلها كود في الـ registry
        DeliveryProvider.objects.exclude(provider_id__in=registry_ids).update(is_active=False)
    except Exception:
        # تجاهل الأخطاء قبل تهيئة قاعدة البيانات
        pass
