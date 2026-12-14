# -*- coding: utf-8 -*-
"""
إعدادات مشروع DZ MART - متجر متعدد البائعين
"""

import environ
import os
import sys
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

# django-environ
env = environ.Env(
    DEBUG=(bool, False),
    ALLOWED_HOSTS=(list, ['localhost', '127.0.0.1']),
)

# قراءة ملف .env
environ.Env.read_env(BASE_DIR / '.env')

DEBUG = env('DEBUG')

# لا مفتاح افتراضي في الإنتاج: يجب توفير SECRET_KEY قوي من متغيرات البيئة.
_IS_COLLECTSTATIC = len(sys.argv) > 1 and sys.argv[1] == 'collectstatic'
_SECRET_KEY = env('SECRET_KEY', default='')
if _SECRET_KEY:
    SECRET_KEY = _SECRET_KEY
elif DEBUG or _IS_COLLECTSTATIC:
    # تطوير محلي أو خطوة بناء الأصول الثابتة (لا تخدم طلبات).
    SECRET_KEY = 'django-insecure-dev-only-change-me'
else:
    raise ImproperlyConfigured(
        'SECRET_KEY environment variable is required when DEBUG=False'
    )

if (
    not DEBUG
    and not _IS_COLLECTSTATIC
    and (
        len(SECRET_KEY) < 50
        or len(set(SECRET_KEY)) < 5
        or SECRET_KEY.startswith('django-insecure-')
    )
):
    raise ImproperlyConfigured(
        'SECRET_KEY must be a strong random value (at least 50 characters, '
        'not starting with django-insecure-) when DEBUG=False'
    )

# قراءة ALLOWED_HOSTS بشكل صحيح مع django-environ
_base_allowed_hosts = [
    'dzorai-production.up.railway.app',
    '*.railway.app',
    'localhost',
    '127.0.0.1',
]
ALLOWED_HOSTS = env.list('ALLOWED_HOSTS', default=_base_allowed_hosts)

# Application definition
INSTALLED_APPS = [
    'unfold',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',

    # Our app
    'dzmart_app',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',  # يخدم الملفات الثابتة في الإنتاج
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'dzmart.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [
            BASE_DIR / 'templates',
            BASE_DIR / 'dzmart-frontend' / 'dist',  # لخدمة index.html كـ template للـ SPA
        ],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'dzmart.wsgi.application'

# ==================== Database: PostgreSQL ====================
DATABASES = {
    'default': env.db(
        'DATABASE_URL',
        default='postgres://dzmart_user:dzmart_pass@localhost:5432/dzmart_db'
    )
}

# ==================== Auth ====================
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# ==================== Internationalization ====================
LANGUAGE_CODE = 'ar'
TIME_ZONE = 'Africa/Algiers'
USE_I18N = True
USE_L10N = True
USE_TZ = True

# ==================== Static & Media ====================
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'  # لم ملفات Django (admin, unfold, etc.)

# اجعل WhiteNoise يخدم ملفات الواجهة من مجلد dist — في الإنتاج فقط.
# في التطوير الواجهة على Vite (5173) والمنفذ 8000 خلفية فقط.
if not DEBUG:
    WHITENOISE_ROOT = BASE_DIR / 'dzmart-frontend' / 'dist'

# ملفات ثابتة تُرفع مع الكود (شعارات شركات التوصيل) — يخدمها WhiteNoise في الإنتاج
STATICFILES_DIRS = [BASE_DIR / 'assets']

# استخدم الـ Storage المتوافق مع Unfold والذي اقترحته أنت
STATICFILES_STORAGE = 'whitenoise.storage.WhiteNoiseStaticFilesStorage'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ==================== CORS ====================
_base_cors_origins = [
    'http://localhost:5173',   # Vite dev server
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:5176',
    'http://localhost:3000',
]
CORS_ALLOWED_ORIGINS = env.list('CORS_ALLOWED_ORIGINS', default=_base_cors_origins)
CORS_ALLOW_CREDENTIALS = True

# إعداد CSRF للإنتاج
_base_csrf_origins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://dzorai-production.up.railway.app',
    'https://*.railway.app',
]
CSRF_TRUSTED_ORIGINS = env.list('CSRF_TRUSTED_ORIGINS', default=_base_csrf_origins)

# إعدادات الأمان المتقدمة للإنتاج
CSRF_COOKIE_SECURE = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_DOMAIN = None
CSRF_COOKIE_SAMESITE = 'Lax'

# Railway يمرر الطلب عبر بروكسي HTTPS — نثق بترويسة X-Forwarded-* في الإنتاج فقط
TRUST_X_FORWARDED_FOR = env.bool('TRUST_X_FORWARDED_FOR', default=not DEBUG)
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'same-origin'

# حدود محاولات المصادقة (تُقرأ في dzmart_app/auth_security.py)
AUTH_LOGIN_WINDOW_MINUTES = 15
AUTH_LOGIN_PAIR_LIMIT = 5      # IP + اسم المستخدم
AUTH_LOGIN_USER_LIMIT = 20     # اسم المستخدم عبر كل العناوين
AUTH_LOGIN_IP_LIMIT = 25       # عنوان IP عبر كل الأسماء
AUTH_REGISTER_IP_LIMIT = 10    # تسجيلات لكل ساعة لكل IP
AUTH_REFRESH_IP_LIMIT = 120    # تجديدات JWT لكل ساعة لكل IP

# ==================== Django REST Framework ====================
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
}

# ==================== JWT ====================
from datetime import timedelta

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=2),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=14),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# ==================== Unfold Admin Theme ====================
UNFOLD = {
    "STYLES": [lambda request: "/static/admin/dzmart-admin.css?v=10"],
    # إجبار الوضع الداكن — بدونه يتبع Unfold ثيم النظام (auto) فيفقد السايدبار لونه الداكن
    "THEME": "dark",
    "SCRIPTS": [lambda request: "/static/admin/dzmart-admin.js?v=2"],
    "SITE_TITLE": "لوحة إدارة DZ MART",
    "SITE_HEADER": "DZ MART",
    "SITE_URL": "/",
    "SITE_ICON": {
        "light": lambda request: "/static/admin/dzmart-icon.png",
        "dark": lambda request: "/static/admin/dzmart-icon.png",
    },
    "COLORS": {
        # DZ MART — برتقالي Ach للأساسي + كحلي ليلي للقاعدة
        "primary": {
            "50": "255 245 237",
            "100": "255 232 213",
            "200": "255 208 168",
            "300": "255 178 90",
            "400": "255 138 42",
            "500": "255 94 0",
            "600": "232 58 0",
            "700": "194 46 0",
            "800": "158 37 0",
            "900": "122 30 0",
        },
        "base": {
            "50": "246 248 251",
            "100": "238 242 247",
            "200": "221 229 238",
            "300": "194 206 220",
            "400": "143 160 181",
            "500": "100 116 139",
            "600": "71 85 105",
            "700": "51 65 85",
            "800": "34 48 74",
            "900": "15 22 34",
            "950": "11 16 26",
        },
    },
    # القائمة الجانبية الكاملة — عند تعريفها تستبدل الافتراضية، فنبنيها بكل الأقسام
    "SIDEBAR": {
        "navigation": [
            {
                "title": "الرئيسية",
                "separator": False,
                "items": [
                    {"title": "لوحة القيادة", "icon": "dashboard", "link": "/admin/"},
                    {"title": "المحادثات", "icon": "chat_bubble", "link": "/admin/dzmart_app/message/chat/"},
                ],
            },
            {
                "title": "البائعون والمتاجر",
                "separator": False,
                "items": [
                    {"title": "البائعون", "icon": "storefront", "link": "/admin/dzmart_app/supplier/", "badge": "dzmart_app.admin.pending_vendors_badge"},
                    {"title": "المتاجر", "icon": "store", "link": "/admin/dzmart_app/shop/"},
                    {"title": "أعضاء المتاجر", "icon": "group", "link": "/admin/dzmart_app/suppliershop/"},
                ],
            },
            {
                "title": "المنتجات",
                "separator": False,
                "items": [
                    {"title": "المنتجات", "icon": "inventory_2", "link": "/admin/dzmart_app/product/"},
                    {"title": "أسعار ومخزون المنتجات", "icon": "layers", "link": "/admin/dzmart_app/suppliedproduct/"},
                    {"title": "التصنيفات", "icon": "category", "link": "/admin/dzmart_app/productcategory/"},
                ],
            },
            {
                "title": "الطلبات والتوصيل",
                "separator": False,
                "items": [
                    {"title": "شركات التوصيل", "icon": "local_shipping", "link": "/admin/dzmart_app/deliveryprovider/"},
                    {"title": "إعدادات التوصيل", "icon": "tune", "link": "/admin/dzmart_app/vendordeliverysetting/"},
                    {"title": "الشحنات", "icon": "local_post_office", "link": "/admin/dzmart_app/ordershipment/"},
                ],
            },
            {
                "title": "التسويق",
                "separator": False,
                "items": [
                    {"title": "الإعلانات", "icon": "campaign", "link": "/admin/dzmart_app/advertisement/"},
                ],
            },
            {
                "title": "إعدادات الموقع",
                "separator": False,
                "items": [
                    {"title": "إعدادات الفوتر", "icon": "contact_page", "link": "/admin/dzmart_app/siteconfig/1/change/"},
                ],
            },
            {
                "title": "الحسابات",
                "separator": False,
                "items": [
                    {"title": "المستخدمون", "icon": "person", "link": "/admin/auth/user/"},
                ],
            },
        ],
    },
}