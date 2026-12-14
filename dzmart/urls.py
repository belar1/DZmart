# -*- coding: utf-8 -*-
"""
ملف URLs الرئيسي لمشروع DZ MART
"""
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView
from django.views.decorators.cache import never_cache
from django.views.static import serve as media_serve

urlpatterns = [
    # المسارات الخاصة بالخلفية أولاً
    path('admin/', admin.site.urls),
    path('api/', include('dzmart_app.api.urls')),
    # صور المستخدمين المرفوعة (إعلانات، منتجات...) — تُخدم دائماً
    # لأن WhiteNoise يخدم الملفات الثابتة فقط ولا يخدم media في الإنتاج
    re_path(r'^media/(?P<path>.*)$', media_serve, {'document_root': settings.MEDIA_ROOT}),
]

# مسارات التطوير فقط — يضيفها دجانغو تلقائياً عندما يكون DEBUG مفعلاً
if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# مسار الواجهة الأمامية يلتقط كل الطلبات المتبقية — في الإنتاج فقط.
# في التطوير الواجهة على 5173 (Vite) والمنفذ 8000 للخلفية وحدها،
# لتجنّب خلط نسخة dist القديمة مع الكود الحي.
# never_cache: قشرة الـSPA تُجلب حية دائماً — المتصفح لا يخزنها فيعلق على بناء قديم أبيض،
# بينما الأصول المرمّزة (index-*.js/css) تبقى مخزنة للأبد عبر WhiteNoise.
if not settings.DEBUG:
    urlpatterns += [
        re_path(r'^.*$', never_cache(TemplateView.as_view(template_name='index.html'))),
    ]