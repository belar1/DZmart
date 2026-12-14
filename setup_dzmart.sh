#!/bin/bash
# -*- coding: utf-8 -*-
"""
سكريبت بدء مشروع DZ MART - متجر متعدد البائعين
"""

echo "🚀 بدء إعداد مشروع DZ MART - متجر متعدد البائعين..."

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
pip install -r dzmart_app/requirements.txt

# إجراء الترحيلات
echo "🔄 إجراء الترحيلات..."
python manage.py makemigrations dzmart_app
python manage.py rename_legacy_schema
python manage.py migrate

# إنشاء مستخدم سوبر
echo "👤 إنشاء مستخدم سوبر..."
python manage.py createsuperuser

echo "✅ تم إعداد مشروع DZ MART بنجاح!"
echo ""
echo "📋 الخطوات التالية:"
echo "1. قم بتشغيل الخادم: python manage.py runserver"
echo "2. افتح المتصفح: http://127.0.0.1:8000/admin/"
echo "3. استخدم الأمثلة: python manage.py shell -c 'from dzmart_app.models import *; from dzmart_app.examples import create_sample_data; create_sample_data()'"
echo ""
echo "🎉 استمتع بمتجر DZ MART متعدد البائعين!"