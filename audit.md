# سجل تحويل الواجهة إلى shadcn/ui (Audit Log)

> هذا الملف يوثّق الحالة الفعلية لتطبيق shadcn/ui على واجهة dzmart-frontend.
> **آخر تحديث:** 2026-08-28

---

## القيد الصارم
- **البطاقة تحت الهيدر في `HomePage.tsx` (السطور 44-97)** — Hero Section الزرقاء — ممنوعة من التعديل. لم تُلمس.

---

## المرحلة 0: البنية الأساسية (كانت مُنجَزة قبل هذه الجلسة)

شادكن/UI كان **مثبتاً جزئياً**:
- `components.json` (تكوين رسمي)
- `src/lib/utils.ts` مع دالة `cn()` المعيارية
- `tailwind.config.js` يستعمل `tailwindcssAnimate` ومتغيرات HSL
- `src/index.css` يحتوي متغيرات `:root` و `.dark` لـ shadcn
- مكونات UI أساسية: `button.tsx`، `badge.tsx`، `input.tsx`، `textarea.tsx`، `dialog.tsx`

مكونات Layouts كانت مُضافة لكن لم تُستعمل:
- `Sidebar.tsx`, `NavItem.tsx`, `LogoutButton.tsx`, `SidebarMobileToggle.tsx`
- `UserHeaderCard.tsx`, `SidebarAddressCard.tsx`, `types.ts`
- مكونات UI موحدة مُضافة: `card.tsx`, `stat-card.tsx`, `empty-state.tsx`

---

## المرحلة 1: إصلاح البنية (مُنجَزة ✅)

| الملف | التغيير |
|------|---------|
| `tailwind.config.js` | حذف `plugins: []` المكررة + إضافة `sidebar.primary` و `sidebar.primary-foreground` |
| `src/index.css` | إضافة `--sidebar-primary: 221.2 83.2% 53.3%` و `--sidebar-primary-foreground: 210 40% 98%` في `:root` |
| `SidebarMobileToggle.tsx` | استبدال `cn` المحلية بـ `import { cn } from '../../lib/utils'` |
| `LogoutButton.tsx` | تصحيح المسار `../lib/utils` → `../../lib/utils` |
| `NavItem.tsx` | تصحيح المسار + تحويل `LucideIcon` إلى `import type` |
| `Sidebar.tsx` | تصحيح المسار + تحويل `ReactNode` إلى `import type` |

**النتيجة:** `npx tsc -b` نظيف.

---

## المرحلة 2: إصلاح Layouts (مُنجَزة ✅)

### `VendorLayout.tsx`
- حذف الأسطر 119-147 (كود مكرر/تالف من إعادة هيكلة سابقة، كان يُسبب فشل البناء)
- إصلاح `useAuth` داخل `handleLogout` (كان يُستدعى داخل دالة عادية ضد قواعد React Hooks) — استخراج `logout` من `useAuth()` في destructuring
- إزالة `useLocation` غير المستخدم

### `UserLayout.tsx` (إعادة بناء كاملة)
- كان بالنمط القديم (inline JSX بدون مكونات مشتركة)
- الآن يستعمل `<Sidebar>` الموحد مع:
  - `header={<UserHeaderCard user={user} />}`
  - `footer` يحتوي `<SidebarAddressCard />` و `<LogoutButton onLogout={handleLogout} />`
- يستعمل `SidebarMobileToggle` على الجوال

### إصلاح تداخل الشريط الجانبي
- `Sidebar` عرضه `w-72` (288px) لكن `<main>` كان يستعمل `md:mr-64` (256px) — فرق 32px يسبّب تغطية المحتوى
- الإصلاح: `md:mr-64` → `md:mr-72` في `VendorLayout` و `UserLayout`

---

## المرحلة 3: تحويل مكونات shadcn إلى متغيرات CSS الرسمية (مُنجَزة ✅)

**المشكلة المكتشفة:** مكونات shadcn كانت تستعمل ألوان صريحة (`bg-white`, `border-gray-100`, `text-gray-900`) بدل متغيرات `bg-card`, `border-border`, `text-foreground`. لذلك شكلها ما تغيّر بصرياً.

### `components/ui/card.tsx`
```diff
- className={cn('rounded-2xl border border-gray-100 bg-white shadow-sm', className)}
+ className={cn('rounded-2xl border border-border bg-card text-card-foreground shadow-sm', className)}
```

### `CardTitle`
```diff
- className={cn('text-lg font-bold leading-none tracking-tight text-gray-900', className)}
+ className={cn('text-lg font-bold leading-none tracking-tight text-foreground', className)}
```

**النتيجة:** `npm run build` نجح. CSS: 49.13kB → 50.27kB (إضافة أنماط `bg-muted`, `bg-secondary`, `text-muted-foreground`, `bg-destructive`).

**متغيرات شادكن المؤكدة في CSS النهائي:** `bg-card`, `text-card-foreground`, `border-border`, `bg-muted`, `text-foreground`, `text-muted-foreground`.

---

## المرحلة 4: تحويل صفحات البائع (مُنجَزة ✅ — 7 صفحات)

| الصفحة | المكونات shadcn المستعملة | عدد الاستخدامات |
|--------|---------------------------|-----------------|
| `VendorDashboard.tsx` | `StatCard`, `Card/CardHeader/CardContent`, `Badge`, `EmptyState` | ~15 |
| `VendorProductsPage.tsx` | `Card/CardContent`, `Button`, `Input`, `Badge`, `EmptyState` | ~25 |
| `VendorInventoryPage.tsx` | `StatCard`, `Card/CardContent`, `Input`, `Button`, `Badge`, `EmptyState` | ~10 |
| `VendorOrdersPage.tsx` | `Card/CardContent`, `Button`, `Input`, `Textarea`, `Badge`, `EmptyState` | ~30 |
| `VendorMessagesPage.tsx` | `Card`, `Button`, `Textarea`, `EmptyState` | ~6 |
| `VendorDeliveryPage.tsx` | `Card/CardContent`, `Button`, `Input`, `Badge`, `EmptyState` | ~20 |
| `VendorSettingsPage.tsx` | `Card/CardHeader/CardContent/CardTitle`, `Input`, `Textarea`, `Button` | ~17 |

### الاستبدالات الجوهرية في كل صفحة
- البطاقات البيضاء المربعة (`bg-white rounded-2xl shadow-sm border border-gray-100`) → `<Card>`
- الإحصائيات المخصصة → `<StatCard>` (مع ألوان blue/green/purple/orange)
- أزرار خام → `<Button>` (مع variants: default, outline, secondary, ghost, link, destructive)
- حقول إدخال خام → `<Input>` / `<Textarea>` (مع focus styles موحدة)
- شارات الحالة الملونة inline → `<Badge>` (success, destructive, secondary, outline, default)
- حالات فارغة → `<EmptyState>` (مع أيقونة + عنوان + وصف)

### إصلاحات إضافية في `VendorSettingsPage` (المرحلة 4.1)
- إصلاح 8 ألوان صريحة متبقية (`text-gray-*` → `text-foreground` / `text-muted-foreground`، `border-gray-100` → `border-border`، `bg-gray-*` → `bg-muted/30` / `bg-secondary`)
- إضافة `bg-background` صريح على `Input`/`Textarea` لضمان التباين على الوضع الداكن
- زر الإلغاء: `bg-gray-100 text-gray-500` → `bg-secondary text-secondary-foreground` (متغيرات شادكن)

---

## الحالة النهائية

### التحقق
- ✅ `npx tsc -b` نظيف (Exit 0)
- ✅ `npm run build` نجح (`✓ built in 2.57s`)
- ✅ CSS: 50.27kB (gzip 9.45kB) — يحتوي متغيرات شادكن الحقيقية
- ✅ JS: 510.44kB (gzip 148.41kB)
- ✅ Vite HMR التقط التحديثات تلقائياً (سجل Vite يُظهر 4 تحديثات)
- ✅ البطاقة المحظورة في `HomePage.tsx` لم تُلمس (`git diff` فارغ)

### ما لم يُلمس في هذه الجلسة
- `src/components/ui/button.tsx`, `badge.tsx`, `dialog.tsx`, `input.tsx`, `textarea.tsx`, `MobileAutoSlider.tsx` — كلها صحيحة وموجودة مسبقاً
- `src/components/layouts/Sidebar.tsx`, `NavItem.tsx`, `LogoutButton.tsx`, `UserHeaderCard.tsx`, `SidebarAddressCard.tsx`, `types.ts` — صحيحة
- `Navbar.tsx`, `Footer.tsx`, `AdSlider.tsx`, `StoreLayout.tsx` — صحيحة
- `HomePage.tsx` (البطاقة المحظورة) — لم تُلمس

### ما بقي للمستقبل (خارج نطاق هذه الجلسة)
- **صفحات العميل** في `src/pages/store/`:
  - `CartPage.tsx`, `CheckoutPage.tsx`, `CustomerOrdersPage.tsx`, `CustomerSettingsPage.tsx`
  - `ProductDetailPage.tsx`, `ProductsPage.tsx`, `ShopDetailPage.tsx`, `ShopsPage.tsx`
- **صفحات البائع المتبقية**:
  - `VendorEcotrackPage.tsx` (لم تُفحص بعد)
  - `VendorLoginPage.tsx`, `VendorRegisterPage.tsx` (نماذج تسجيل دخول)
- **صفحات Auth العامة**:
  - `LoginPage.tsx`, `RegisterPage.tsx`
- **تحسينات إضافية محتملة**:
  - استبدال آخر `<button>` متبقي في `VendorSettingsPage` (سطر 130) بـ `<Button variant="link">`
  - تحويل ألوان دلالية متبقية (`bg-green-50 text-green-600` للرسائل الناجحة) إلى متغيرات shadkn مخصصة
  - إضافة مكونات shadcn أخرى: `Select`, `DropdownMenu`, `Tabs`, `Toast`, `Tooltip`

---

## ملخص سريع لنموذج الذكاء الآخر

**ما تم إنجازه في هذه الجلسة (2026-08-28):**
1. إصلاح 6 ملفات بنية (مسارات استيراد، متغيرات CSS، حذف كود مكرر)
2. إصلاح `VendorLayout` و `UserLayout` (إعادة بناء كاملة لـ `UserLayout`، تنظيف `VendorLayout`)
3. تحويل `Card` و `CardTitle` لاستعمال متغيرات شادكن الحقيقية (`bg-card`، `text-foreground`)
4. تحويل 7 صفحات بائع لاستخدام مكونات shadcn الموحدة
5. إصلاح تداخل الشريط الجانبي (`mr-64` → `mr-72`)

**النتيجة:** صفحات البائع (`/vendor/*`) تستعمل shadcn/ui فعلياً مع متغيرات CSS الرسمية. الوضع الداكن (`.dark`) سيعمل تلقائياً الآن.

**ما بقي:** صفحات العميل (`/profile/*`، `/cart`، `/checkout`، إلخ) وصفحات المتجر وصفحات Auth.

**القيد الثابت:** البطاقة تحت الهيدر في `HomePage.tsx` (السطور 44-97) ممنوعة من التعديل.
