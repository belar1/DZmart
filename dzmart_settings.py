# -*- coding: utf-8 -*-
"""
إعدادات متجر DZ MART متعدد البائعين
"""

# Internationalization
LANGUAGE_CODE = 'ar'
TIME_ZONE = 'Africa/Algiers'
USE_I18N = True
USE_L10N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = '/static/'
MEDIA_URL = '/media/'

# Multi-vendor specific settings
MULTI_VENDOR_SETTINGS = {
    'ENABLE_MULTIPLE_SHOPS': True,
    'ENABLE_MULTIPLE_SUPPLIERS': True,
    'DEFAULT_CURRENCY': 'DZD',
    'SUPPLIER_APPROVAL_REQUIRED': True,
    'STOCK_MANAGEMENT_ENABLED': True,
    'DEFAULT_ALERT_LIMIT': 5,
}

# Currency settings
CURRENCIES = ['DZD']
DEFAULT_CURRENCY = 'DZD'

# Arabic localization settings
USE_THOUSAND_SEPARATOR = True
THOUSAND_SEPARATOR = ','
DECIMAL_SEPARATOR = '.'
NUMBER_GROUPING = 3

# Date and time formats
DATE_FORMAT = 'd/m/Y'
DATETIME_FORMAT = 'd/m/Y H:i'
SHORT_DATE_FORMAT = 'd/m/Y'
SHORT_DATETIME_FORMAT = 'd/m/Y H:i'

# First day of week (0=Monday, 6=Sunday)
FIRST_DAY_OF_WEEK = 6

# DZ MART specific settings
DZMART_SETTINGS = {
    'SITE_NAME': 'DZ MART - متجر متعدد البائعين',
    'SITE_DESCRIPTION': 'متجر إلكتروني جزائري متعدد البائعين',
    'ADMIN_EMAIL': 'admin@dzmart.dz',
    'SUPPORT_EMAIL': 'support@dzmart.dz',
    'DEFAULT_COUNTRY': 'DZ',
    'DEFAULT_LANGUAGE': 'ar',
    'ENABLE_REVIEWS': True,
    'ENABLE_RATINGS': True,
    'ENABLE_WISHLIST': True,
    'ENABLE_COMPARE': True,
}