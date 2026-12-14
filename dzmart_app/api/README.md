# API Documentation - dzmart

واجهة برمجة التطبيقات (API) لمشروع DZ MART - متجر متعدد البائعين الجزائري.

## نظرة عامة

هذا API يوفر واجهة برمجية كاملة لإدارة متجر متعدد البائعين، ويشمل إدارة البائعين، المنتجات، المخزون، المتاجر، والطلبات.

## التثبيت

1. تأكد من تثبيت المتطلبات:
```bash
pip install djangorestframework
```

2. أضف `rest_framework` إلى `INSTALLED_APPS` في settings.py (تمت إضافته بالفعل)

3. قم بالهجرة:
```bash
python manage.py migrate
```

4. قم بتشغيل الخادم:
```bash
python manage.py runserver
```

## المصادقة

الAPI يستخدم مصادقة Django الافتراضية (Session Authentication و Basic Authentication).

للحصول على صلاحيات كاملة، يجب أن يكون المستخدم مسجلاً دخوله.

## المسارات (Endpoints)

### البائعين (Suppliers)

- `GET /api/suppliers/` - قائمة البائعين
- `POST /api/suppliers/` - إنشاء بائع جديد
- `GET /api/suppliers/{id}/` - تفاصيل بائع
- `PUT /api/suppliers/{id}/` - تحديث بائع
- `DELETE /api/suppliers/{id}/` - حذف بائع
- `GET /api/suppliers/{id}/products/` - منتجات البائع
- `POST /api/suppliers/{id}/update-stock/` - تحديث مخزون البائع

#### معلمات الاستعلام (Query Parameters):
- `enabled=true` - البائعين المفعلين فقط
- `approved=true` - البائعين المعتمدين فقط

### المنتجات (Products)

- `GET /api/products/` - قائمة المنتجات
- `POST /api/products/` - إنشاء منتج جديد
- `GET /api/products/{id}/` - تفاصيل منتج
- `PUT /api/products/{id}/` - تحديث منتج
- `DELETE /api/products/{id}/` - حذف منتج

#### معلمات الاستعلام (Query Parameters):
- `supplier={id}` - منتجات بائع معين

### منتجات البائعين (Supplied Products)

- `GET /api/supplied-products/` - قائمة منتجات البائعين
- `POST /api/supplied-products/` - إنشاء منتج مزود جديد
- `GET /api/supplied-products/{id}/` - تفاصيل منتج مزود
- `PUT /api/supplied-products/{id}/` - تحديث منتج مزود
- `DELETE /api/supplied-products/{id}/` - حذف منتج مزود
- `POST /api/supplied-products/{id}/adjust-stock/` - تعديل المخزون

#### معلمات الاستعلام (Query Parameters):
- `supplier={id}` - منتجات بائع معين
- `product={id}` - منتج معين

### المتاجر (Shops)

- `GET /api/shops/` - قائمة المتاجر
- `POST /api/shops/` - إنشاء متجر جديد
- `GET /api/shops/{id}/` - تفاصيل متجر
- `PUT /api/shops/{id}/` - تحديث متجر
- `DELETE /api/shops/{id}/` - حذف متجر

#### معلمات الاستعلام (Query Parameters):
- `active=true` - المتاجر النشطة فقط

### منتجات المتاجر (Shop Products)

- `GET /api/shop-products/` - قائمة منتجات المتاجر
- `POST /api/shop-products/` - إنشاء منتج متجر جديد
- `GET /api/shop-products/{id}/` - تفاصيل منتج متجر
- `PUT /api/shop-products/{id}/` - تحديث منتج متجر
- `DELETE /api/shop-products/{id}/` - حذف منتج متجر

#### معلمات الاستعلام (Query Parameters):
- `shop={id}` - منتجات متجر معين
- `product={id}` - منتج معين
- `visible=true` - المنتجات المرئية فقط

### العملاء (Customers)

- `GET /api/customers/` - قائمة العملاء
- `POST /api/customers/` - إنشاء عميل جديد
- `GET /api/customers/{id}/` - تفاصيل عميل
- `PUT /api/customers/{id}/` - تحديث عميل
- `DELETE /api/customers/{id}/` - حذف عميل

### الطلبات (Orders)

- `GET /api/orders/` - قائمة الطلبات
- `POST /api/orders/` - إنشاء طلب جديد
- `GET /api/orders/{id}/` - تفاصيل طلب
- `PUT /api/orders/{id}/` - تحديث طلب
- `DELETE /api/orders/{id}/` - حذف طلب
- `POST /api/orders/{id}/change-status/` - تغيير حالة الطلب

#### معلمات الاستعلام (Query Parameters):
- `shop={id}` - طلبات متجر معين
- `customer={id}` - طلبات عميل معين
- `status={status}` - طلبات بحالة معينة

### خطوط الطلب (Order Lines)

- `GET /api/order-lines/` - قائمة خطوط الطلب
- `POST /api/order-lines/` - إنشاء خط طلب جديد
- `GET /api/order-lines/{id}/` - تفاصيل خط طلب
- `PUT /api/order-lines/{id}/` - تحديث خط طلب
- `DELETE /api/order-lines/{id}/` - حذف خط طلب

#### معلمات الاستعلام (Query Parameters):
- `order={id}` - خطوط طلب معين

## أمثلة الاستخدام

### الحصول على قائمة البائعين
```bash
curl -X GET http://localhost:8000/api/suppliers/ \
  -H "Accept: application/json"
```

### إنشاء منتج جديد
```bash
curl -X POST http://localhost:8000/api/products/ \
  -H "Content-Type: application/json" \
  -d '{
    "name": "منتج جديد",
    "description": "وصف المنتج",
    "sku": "SKU123",
    "price": "99.99"
  }'
```

### تحديث مخزون منتج
```bash
curl -X POST http://localhost:8000/api/supplied-products/1/adjust-stock/ \
  -H "Content-Type: application/json" \
  -d '{
    "delta": 10,
    "reason": "وصلت شحنة جديدة"
  }'
```

### تغيير حالة طلب
```bash
curl -X POST http://localhost:8000/api/orders/1/change-status/ \
  -H "Content-Type: application/json" \
  -d '{
    "status": "completed"
  }'
```

## الترقيم والتصفية

الAPI يدعم الترقيم التلقائي:
- `?page=2` - الصفحة الثانية
- `?search=keyword` - البحث عن الكلمة المفتاحية
- `?ordering=field` - الترتيب حسب الحقل

## معالجة الأخطاء

الAPI يعيد رموز الحالة HTTP المناسبة:
- `200 OK` - نجاح
- `201 Created` - تم الإنشاء
- `400 Bad Request` - طلب غير صالح
- `401 Unauthorized` - غير مصرح
- `403 Forbidden` - ممنوع
- `404 Not Found` - غير موجود
- `500 Internal Server Error` - خطأ داخلي

## الدعم

لأية أسئلة أو مشاكل، يرجى التواصل عبر:
- البريد الإلكتروني: support@dzmart.dz
- الهاتف: +213 XX XX XX XX XX