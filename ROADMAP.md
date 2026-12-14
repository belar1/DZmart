# 🗺️ خريطة طريق متجر DZ MART — متعدد البائعين

> **الهدف:** منصة تجارة إلكترونية جزائرية متعددة البائعين — بدون دفع إلكتروني، بدون ضرائب، بدون عمولات.
> الدفع عند الاستلام فقط. العملة: دينار جزائري (DZD).

---

## 🏗️ المعمارية

```
┌─────────────────────────────────────────────────┐
│                   dzmart Platform                 │
├──────────────────────┬──────────────────────────┤
│   Backend (Django)   │   Frontend (React)        │
│   Port: 8000         │   Port: 5173              │
│                      │                           │
│  ┌────────────────┐  │  ┌────────────────────┐   │
│  │ REST API (DRF) │  │  │  Store UI          │   │
│  │ JWT Auth       │◄─┼──│  Vendor Dashboard  │   │
│  │ PostgreSQL     │  │  │  Admin Panel       │   │
│  └────────────────┘  │  └────────────────────┘   │
└──────────────────────┴──────────────────────────┘
```

---

## 📊 قاعدة البيانات

**DBMS:** PostgreSQL (في التطوير والإنتاج)

### الجداول الأساسية

| الجدول | الغرض |
|--------|-------|
| `auth_user` | مستخدمو Django الأساسيون |
| `dzmart_app_customer` | معلومات العملاء الإضافية |
| `dzmart_app_supplier` | البائعون مع حالة الموافقة |
| `dzmart_app_shop` | المتاجر (متجر رئيسي واحد حالياً) |
| `dzmart_app_producttype` | تصنيفات المنتجات |
| `dzmart_app_product` | المنتجات الأساسية |
| `dzmart_app_productimage` | صور المنتجات |
| `dzmart_app_suppliedproduct` | ربط منتج-بائع مع سعر ومخزون |
| `dzmart_app_shopproduct` | ربط منتج-متجر مع رؤية |
| `dzmart_app_order` | الطلبات |
| `dzmart_app_orderline` | تفاصيل سطور الطلبات |

---

## 🚀 خطة التنفيذ (Milestones)

### ✅ Milestone 0 — ما تم إنجازه
- [x] النماذج الأساسية (Supplier, Shop, Product, SuppliedProduct, ShopProduct)
- [x] هيكل API مع ViewSet
- [x] نظام Permissions أساسي
- [x] Migration أولي

---

### 🔨 Milestone 1 — إصلاح Backend (الآن)

#### M1.1 — النماذج المفقودة
- [ ] إضافة `Customer` (مستخدم + عنوان + هاتف)
- [ ] إضافة `Order` (طلب مع حالات: pending → confirmed → shipped → delivered)
- [ ] إضافة `OrderLine` (منتج + كمية + سعر الوحدة)
- [ ] إضافة `ProductImage` (صور متعددة للمنتج)
- [ ] إضافة `SupplierProfile` (user → supplier)

#### M1.2 — الإعدادات والبيئة
- [ ] تحويل قاعدة البيانات إلى PostgreSQL
- [ ] إعداد django-environ للbيانات الحساسة
- [ ] إضافة corsheaders للـ React
- [ ] إضافة SimpleJWT للمصادقة

#### M1.3 — إصلاح API
- [ ] إصلاح Serializers (حقول صحيحة)
- [ ] إضافة Auth endpoints (register, login, refresh, me)
- [ ] إضافة Vendor endpoints (vendor register, profile)
- [ ] إضافة Cart إنشاء Order من العميل
- [ ] إضافة Image upload للمنتجات

#### M1.4 — توليد Migrations وتشغيل
- [ ] `makemigrations` → `migrate`
- [ ] إنشاء superuser
- [ ] تشغيل runserver

---

### 🎨 Milestone 2 — بناء Frontend (الآن)

#### M2.1 — إعداد المشروع
- [ ] إنشاء مشروع Vite + React + TypeScript
- [ ] تثبيت shadcn/ui + Tailwind CSS
- [ ] إعداد React Router v6
- [ ] إعداد React Query (TanStack) + Zustand + Axios

#### M2.2 — واجهة المتجر (Customer)
- [ ] 🏠 الصفحة الرئيسية (Hero + Featured Products)
- [ ] 📦 صفحة المنتجات (Grid + Filters + Search)
- [ ] 🔍 صفحة تفاصيل المنتج (Gallery + Add to Cart)
- [ ] 🛒 عربة التسوق (Cart Drawer)
- [ ] ✅ صفحة الطلب (Checkout — COD فقط)
- [ ] 📋 صفحة طلباتي

#### M2.3 — لوحة تحكم البائع (Vendor)
- [ ] 🔐 تسجيل دخول/تسجيل البائع
- [ ] 📊 Dashboard مع إحصائيات
- [ ] 📦 إدارة المنتجات (CRUD + رفع صور)
- [ ] 📈 إدارة المخزون
- [ ] 📋 عرض الطلبات الواردة

#### M2.4 — لوحة الإدارة (Admin)
- [ ] 👥 إدارة البائعين (موافقة/رفض)
- [ ] 📦 جميع المنتجات
- [ ] 📋 جميع الطلبات
- [ ] 📊 إحصائيات عامة

---

### 🔗 Milestone 3 — التكامل والاختبار

- [ ] ربط Frontend بالـ API بالكامل
- [ ] اختبار flow كامل (تسجيل → تسوق → طلب)
- [ ] اختبار flow البائع (تسجيل → إضافة منتج → رؤية الطلب)
- [ ] اختبار flow الإدارة (موافقة بائع → رؤية كل شيء)

---

### 🚢 Milestone 4 — الإنتاج (مستقبلاً)

- [ ] تحويل إلى Docker Compose
- [ ] Nginx كـ Reverse Proxy
- [ ] Gunicorn للـ Backend
- [ ] إعداد Static/Media files
- [ ] تفعيل HTTPS

---

## 🛠️ Tech Stack

### Backend
| المكون | التقنية | الإصدار |
|--------|---------|---------|
| Web Framework | Django | 4.2 LTS |
| API | Django REST Framework | 3.14 |
| Auth | djangorestframework-simplejwt | 5.3 |
| CORS | django-cors-headers | 4.3 |
| Database | PostgreSQL | 14+ |
| DB Driver | psycopg2-binary | 2.9 |
| Env vars | django-environ | 0.11 |
| Images | Pillow | 10.x |
| Filtering | django-filter | 23.5 |

### Frontend
| المكون | التقنية | الإصدار |
|--------|---------|---------|
| Framework | React | 18 |
| Language | TypeScript | 5.x |
| Build Tool | Vite | 5.x |
| UI Components | shadcn/ui | latest |
| Styling | Tailwind CSS | 3.4 |
| Routing | React Router | v6 |
| API State | TanStack Query | v5 |
| Global State | Zustand | v4 |
| HTTP Client | Axios | 1.6 |
| Icons | Lucide React | latest |
| Forms | React Hook Form + Zod | latest |
| Notifications | Sonner (toast) | latest |

---

## 📁 هيكل الملفات النهائي

```
dzmart/
├── 📄 ROADMAP.md              # هذا الملف
├── 📄 .env                    # متغيرات البيئة (PostgreSQL creds)
├── 📄 .env.example            # مثال
├── 📄 manage.py
├── 📄 requirements.txt
│
├── 📁 dzmart/                   # Django project config
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
│
├── 📁 dzmart_app/               # التطبيق الرئيسي
│   ├── models.py              # جميع النماذج
│   ├── admin.py
│   ├── apps.py
│   └── 📁 api/
│       ├── views.py
│       ├── serializers.py
│       ├── permissions.py
│       ├── urls.py
│       └── auth_views.py      # [NEW] مصادقة JWT
│
└── 📁 dzmart-frontend/          # React App
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── 📁 pages/
        │   ├── 📁 store/      # واجهة المتجر
        │   ├── 📁 vendor/     # لوحة البائع
        │   └── 📁 admin/      # لوحة الإدارة
        ├── 📁 components/
        │   ├── 📁 ui/         # shadcn components
        │   ├── 📁 store/
        │   └── 📁 vendor/
        ├── 📁 hooks/
        ├── 📁 lib/
        │   ├── api.ts         # axios instance
        │   ├── auth.ts        # JWT utils
        │   └── utils.ts
        └── 📁 store/          # Zustand stores
            ├── cartStore.ts
            └── authStore.ts
```

---

## 🔑 API Endpoints

### Auth
| Method | URL | الوصف |
|--------|-----|-------|
| POST | `/api/auth/register/` | تسجيل عميل |
| POST | `/api/auth/vendor/register/` | تسجيل بائع |
| POST | `/api/auth/login/` | تسجيل دخول → JWT |
| POST | `/api/auth/refresh/` | تجديد Token |
| GET | `/api/auth/me/` | بيانات المستخدم الحالي |

### Products (Public)
| Method | URL | الوصف |
|--------|-----|-------|
| GET | `/api/products/` | قائمة المنتجات |
| GET | `/api/products/:id/` | تفاصيل منتج |
| GET | `/api/products/?search=` | بحث |

### Vendor (JWT Required)
| Method | URL | الوصف |
|--------|-----|-------|
| GET/POST | `/api/supplier/me/products/` | منتجات البائع |
| PATCH | `/api/supplied-products/:id/` | تعديل سعر/مخزون |
| GET | `/api/orders/?supplier=me` | طلبات البائع |

### Orders (JWT Required)
| Method | URL | الوصف |
|--------|-----|-------|
| POST | `/api/orders/` | إنشاء طلب |
| GET | `/api/orders/` | طلباتي |
| PATCH | `/api/orders/:id/change_status/` | تغيير حالة |

---

*آخر تحديث: أبريل 2026 | الإصدار: 1.0.0-dev*
