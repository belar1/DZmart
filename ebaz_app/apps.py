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
        # يمكن إضافة إشارات (signals) أو إعدادات إضافية هنا
        pass