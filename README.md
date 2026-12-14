# مشروع DZ MART - متجر متعدد البائعين

متجر إلكتروني جزائري متعدد البائعين مبني على Django

## المميزات

- ✅ نظام متعدد البائعين
- ✅ إدارة المخزون لكل بائع
- ✅ أسعار مختلفة لكل بائع
- ✅ نظام موافقة على البائعين
- ✅ دعم اللغة العربية
- ✅ العملة الجزائرية (الدينار الجزائري)
- ✅ استبعاد أنظمة الدفع والضرائب المعقدة

## التثبيت

### المتطلبات
- Python 3.7+
- Django 3.2+

### خطوات التثبيت

1. **استخراج الملفات:**
```bash
cd dzmart
chmod +x setup_dzmart.sh
./setup_dzmart.sh
```

2. **تفعيل البيئة الافتراضية:**
```bash
source venv/bin/activate
```

3. **تشغيل الخادم:**
```bash
python manage.py runserver
```

4. **الوصول إلى لوحة الإدارة:**
- افتح المتصفح: http://127.0.0.1:8000/admin/
- استخدم بيانات المستخدم السوبر التي تم إنشاؤها

## استخدام النظام

### إنشاء بيانات تجريبية
```bash
python manage.py shell
>>> from dzmart_app.models import *
>>> from dzmart_app.examples import create_sample_data
>>> data = create_sample_data()
```

### عرض إدارة البائعين
```bash
python manage.py shell
>>> from dzmart_app.examples import demo_supplier_management
>>> demo_supplier_management()
```

### عرض إدارة المخزون
```bash
python manage.py shell
>>> from dzmart_app.examples import demo_stock_management
>>> demo_stock_management()
```

## هيكل المشروع

```
dzmart/
├── dzmart_app/               # تطبيق Django الرئيسي
│   ├── models.py           # نماذج قاعدة البيانات
│   ├── admin.py            # لوحة الإدارة
│   ├── examples.py         # أمثلة الاستخدام
│   └── migrations/         # ترحيلات قاعدة البيانات
├── dzmart_settings.py        # إعدادات متعدد البائعين
├── requirements.txt        # المتطلبات
└── setup_dzmart.sh          # سكريبت التثبيت
```

## النماذج الأساسية

### البائعون (Suppliers)
- **Supplier**: نموذج البائع الأساسي
- **SupplierShop**: ربط البائع بالمتجر
- **SuppliedProduct**: مخزون وأسعار البائع

### المتاجر (Shops)
- **Shop**: نموذج المتجر الأساسي
- **ShopStaff**: موظفي المتجر
- **ShopProduct**: منتجات المتجر

### المنتجات (Products)
- **Product**: نموذج المنتج الأساسي
- **ProductType**: أنواع المنتجات

## العملة واللغة

- **العملة**: الدينار الجزائري (DZD)
- **اللغة**: العربية
- **المنطقة الزمنية**: Africa/Algiers

## التعديلات المستقبلية

- إضافة نماذج الطلبات
- إضافة نظام تقييم البائعين
- إضافة لوحة تحكم البائع
- إضافة نظام الإشعارات

## الترخيص

هذا المشروع مستخرج من مشروع Shuup مفتوح المصدر وتم تعديله حسب المتطلبات الجزائرية.