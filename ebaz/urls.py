# -*- coding: utf-8 -*-
"""
ملف URLs الرئيسي لمشروع ebaz
"""
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('ebaz_app.api.urls')),
    # الواجهة الأمامية: تُعرض index.html لكل المسارات
    # ما عدا: admin, api, static, assets (ملفات React), media, favicon
    path('', TemplateView.as_view(template_name='index.html'), name='frontend'),
    re_path(r'^(?!admin|api|static|assets|media|favicon).*$',
            TemplateView.as_view(template_name='index.html')),
]

# ملفات الوسائط والملفات الثابتة (تعمل في كل الأوضاع)
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)