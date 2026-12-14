# النماذج المستخرجة من Shuup

هذا المجلد يحتوي على النماذج المبسطة المستخرجة من مشروع Shuup لبناء نظام متجر متعدد البائعين.

## النماذج الأساسية

### 1. نماذج البائعين (Supplier)
- **Supplier**: نموذج البائع الأساسي
- **SupplierShop**: ربط البائع بالمتجر
- **SupplierType**: أنواع البائعين (داخلي/خارجي)

### 2. نماذج المتاجر (Shop)
- **Shop**: نموذج المتجر الأساسي
- **ShopStaff**: موظفي المتجر
- **ShopStatus**: حالات المتجر (مفعل/معطل)

### 3. نماذج المنتجات (Product)
- **Product**: نموذج المنتج الأساسي
- **ProductType**: أنواع المنتجات
- **ProductMode**: أوضاع المنتج (عادي/متغير/حزمة)
- **ShippingMode**: أوضاع الشحن (قابل/غير قابل)

### 4. نماذج متعدد البائعين
- **SuppliedProduct**: ربط المنتج بالبائع مع إدارة المخزون
- **ShopProduct**: ربط المنتج بالمتجر مع إعدادات البائعين
- **ShopProductVisibility**: مستويات الرؤية للمنتجات

## المميزات الرئيسية

1. **إدارة المخزون**: كل بائع يمكنه إدارة مخزونه الخاص من نفس المنتج
2. **أسعار متعددة**: كل بائع يمكنه تحديد سعره الخاص
3. **الموافقة على البائعين**: نظام موافقة المشرف على البائعين
4. **رؤية المنتجات**: التحكم في رؤية المنتجات في كل متجر
5. **عدة بائعين لمنتج واحد**: منتج واحد يمكن أن يكون لديه عدة بائعين

## الاستخدام

```python
# استيراد النماذج
from extracted_models import Supplier, Shop, Product, SuppliedProduct, ShopProduct

# إنشاء متجر
shop = Shop.objects.create(
    name="متجري",
    public_name="متجري الإلكتروني",
    status=ShopStatus.ENABLED,
    currency="DZD"
)

# إنشاء بائع
supplier = Supplier.objects.create(
    name="بائع 1",
    type=SupplierType.INTERNAL,
    stock_managed=True,
    enabled=True,
    is_approved=True
)

# إنشاء منتج
product = Product.objects.create(
    name="منتج تجريبي",
    sku="TEST-001",
    mode=ProductMode.NORMAL,
    shipping_mode=ShippingMode.SHIPPED
)

# ربط البائع بالمتجر
supplier_shop = SupplierShop.objects.create(
    supplier=supplier,
    shop=shop,
    is_approved=True
)

# إنشاء منتج مزود (مخزون البائع)
supplied_product = SuppliedProduct.objects.create(
    supplier=supplier,
    product=product,
    sku="SUPPLIER-001",
    alert_limit=5,
    physical_count=100,
    logical_count=95,
    cost_price=50.00,
    selling_price=75.00
)

# ربط المنتج بالمتجر
shop_product = ShopProduct.objects.create(
    shop=shop,
    product=product,
    visibility=ShopProductVisibility.ALWAYS_VISIBLE,
    purchasable=True,
    default_price_value=75.00
)

# إضافة البائع إلى منتج المتجر
shop_product.suppliers.add(supplier)
```

## الملفات الإضافية

### 1. ملف الإدارة (admin.py)
- لوحة إدارة كاملة لجميع النماذج
- تصفية وبحث متقدم
- واجهة عربية كاملة

### 2. ملف التطبيق (apps.py)
- تكوين تطبيق Django
- إعدادات الترجمة

### 3. ملف الترحيل (migrations/0001_initial.py)
- جميع جداول قاعدة البيانات
- العلاقات بين النماذج
- القيود (constraints) والفهارس (indexes)

### 4. ملف الإعدادات (django_settings.py)
- إعدادات Django المخصصة للنظام
- دعم اللغة العربية
- العملة المحلية (SAR)
- إعدادات متعدد البائعين

### 5. ملف الأمثلة (examples.py)
- أمثلة عملية على استخدام النماذج
- إنشاء بيانات تجريبية
- إدارة المخزون
- عرض منتجات المتجر

## خطوات التثبيت

1. **إضافة التطبيق إلى INSTALLED_APPS:**
```python
INSTALLED_APPS = [
    # ... التطبيقات الأخرى
    'extracted_models',
]
```

2. **تشغيل الترحيلات:**
```bash
python manage.py makemigrations
python manage.py migrate
```

3. **إنشاء بيانات تجريبية:**
```bash
python manage.py shell
>>> from extracted_models.examples import create_sample_data
>>> data = create_sample_data()
```

4. **الوصول إلى لوحة الإدارة:**
```bash
python manage.py createsuperuser
python manage.py runserver
# ثم اذهب إلى: http://localhost:8000/admin/
```

## التعديلات المستقبلية

- إضافة نماذج الطلبات والدفع
- إضافة نظام تقييم البائعين
- إضافة نظام الشحن
- إضافة لوحة تحكم البائع