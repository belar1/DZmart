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
    # المسارات الخاصة بالخلفية أولاً
    path('admin/', admin.site.urls),
    path('api/', include('ebaz_app.api.urls')),
]

# إضافة مسارات الـ media والـ static *قبل* مسار الواجهة الأمامية لتجنب الالتفاف عليها
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# مسار الواجهة الأمامية يلتقط كل الطلبات المتبقية فقط
urlpatterns += [
    re_path(r'^.*$', TemplateView.as_view(template_name='index.html')),
]