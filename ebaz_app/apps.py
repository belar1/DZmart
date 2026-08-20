# -*- coding: utf-8 -*-
"""
تكوين تطبيق النماذج المستخرجة
"""
from django.apps import AppConfig
from django.utils.translation import gettext_lazy as _


class EbazAppConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'ebaz_app'
    verbose_name = _('تطبيق ebaz')

    def ready(self):
        """يتم استدعاؤه عند بدء التطبيق"""
        # إنشاء جميع شركات التوصيل في قاعدة البيانات تلقائياً
        import os
        if os.environ.get('RUN_MAIN') != 'true':  # تجنب تشغيل الكود مرتين في وضع التطوير
            return
            
        try:
            from .models import DeliveryProvider
            from .delivery import get_all_providers
            
            providers = get_all_providers()
            from django.core.files import File
            import os
            
            BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            media_delivery_dir = os.path.join(BASE_DIR, 'media', 'delivery')
            
            for p in providers:
                obj, created = DeliveryProvider.objects.get_or_create(
                    provider_id=p['id'],
                    defaults={
                        'name': p['name'],
                        'description': p['description'],
                        'is_active': True
                    }
                )
                
                # إذا تم إنشاؤها حديثاً ولديها شعار، قم بربطه
                if created and p.get('logo'):
                    logo_path = os.path.join(media_delivery_dir, os.path.basename(p['logo']))
                    if os.path.exists(logo_path):
                        with open(logo_path, 'rb') as f:
                            obj.logo.save(os.path.basename(p['logo']), File(f), save=True)
        except Exception:
            # تجاهل الأخطاء إذا تم استدعاء الدالة قبل تهيئة قاعدة البيانات
            pass