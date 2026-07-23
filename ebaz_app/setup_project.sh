#!/bin/bash
# -*- coding: utf-8 -*-
"""
سكريبت بدء مشروع متجر متعدد البائعين
"""

echo "🚀 بدء إعداد مشروع متجر متعدد البائعين..."

# التحقق من Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 غير مثبت. يرجى تثبيت Python3 أولاً."
    exit 1
fi

# التحقق من pip
if ! command -v pip3 &> /dev/null; then
    echo "❌ pip3 غير مثبت. يرجى تثبيت pip3 أولاً."
    exit 1
fi

# إنشاء بيئة افتراضية
echo "📦 إنشاء بيئة افتراضية..."
python3 -m venv venv

# تفعيل البيئة الافتراضية
echo "🔧 تفعيل البيئة الافتراضية..."
source venv/bin/activate

# تثبيت المتطلبات
echo "📥 تثبيت المتطلبات..."
pip install -r requirements.txt

# إنشاء مشروع Django جديد
echo "🏗️ إنشاء مشروع Django..."
django-admin startproject multivendor_store .

# نسخ النماذج إلى التطبيق
echo "📋 نسخ النماذج المستخرجة..."
cp -r extracted_models multivendor_store/

# تحديث settings.py
echo "⚙️ تحديث الإعدادات..."
cat >> multivendor_store/settings.py << 'EOF'

# إعدادات متجر متعدد البائعين
from .multi_vendor_settings import *
EOF

# نسخ ملف الإعدادات المخصص
cp django_settings.py multivendor_store/multi_vendor_settings.py

# إجراء الترحيلات
echo "🔄 إجراء الترحيلات..."
python manage.py makemigrations
python manage.py migrate

# إنشاء مستخدم سوبر
echo "👤 إنشاء مستخدم سوبر..."
python manage.py createsuperuser

echo "✅ تم إعداد المشروع بنجاح!"
echo ""
echo "📋 الخطوات التالية:"
echo "1. قم بتشغيل الخادم: python manage.py runserver"
echo "2. افتح المتصفح: http://127.0.0.1:8000/admin/"
echo "3. استخدم الأمثلة: python manage.py shell -c 'from extracted_models.examples import create_sample_data; create_sample_data()'"
echo ""
echo "🎉 استمتع بمتجرك متعدد البائعين!"