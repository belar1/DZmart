# تقرير المقارنة الشامل: CodFlow vs DZ MART (متجر متعدد البائعين)

**التاريخ:** أكتوبر 2025
**الغرض:** مراجعة معمقة لمنصة CodFlow المفتوحة المصدر واستخراج المميزات القابلة للنقل إلى DZ MART
**الحالة:** للمراجعة والتخطيط

---

## 1. نظرة عامة سريعة

| المعيار | CodFlow | DZ MART |
|---------|---------|------|
| **النموذج** | متجر واحد لكل نشر (Single-store) | منصة متعددة البائعين (Multi-vendor) |
| **التقنية** | Astro + Hono + Cloudflare Workers (Serverless) | React + Django (خادم تقليدي) |
| **قاعدة البيانات** | D1 (SQLite) + Drizzle ORM | SQLite/PostgreSQL + Django ORM |
| **الترخيص** | Apache 2.0 مفتوح المصدر | ملكية خاصة |
| **التكلفة** | $0-5/شهر (Cloudflare Free Tier) | تكلفة خادم |

> **نقطة جوهرية:** كل ما ستراه أدناه في CodFlow صُمم لمتجر واحد. نقله إلى DZ MART يتطلب إضافة طبقة عزل `vendor_id` في كل جدول وميزة.

---

## 2. الميزة التي طلبتها: التحكم في ظهور الولايات (Wilaya Control) ⭐⭐⭐

هذه ميزة **يفتقر إليها DZ MART تماماً** وهي من أقوى مميزات CodFlow.

### 2.1 كيف يعمل في CodFlow — ثلاث طبقات:

```
shipping_profiles (بطاقة أسعار البائع)
    ↓
shipping_rules (قاعدة لكل ولاية)
    ├── home_enabled      ← تفعيل/تعطيل التوصيل للمنزل
    ├── home_price        ← سعر التوصيل للمنزل
    ├── stop_desk_enabled ← تفعيل/تعطيل الاستلام من المكتب
    └── stop_desk_price   ← سعر الاستلام من المكتب
    ↓
shipping_rule_communes (تجاوزات على مستوى البلدية)
    ├── home_enabled  (NULL = وراثة من الولاية | false = تعطيل صريح)
    ├── home_price    (NULL = وراثة | رقم = سعر مخصص)
    └── ... نفس النمط للمكتب
```

### 2.2 سيناريو عملي (البائع الذي طلبته أنت):

> **"بائع لا يرغب في التوصيل لبعض الولايات"**

**في DZ MART حالياً:** مستحيل — الطلب يُقبل من أي ولاية والبائع مضطر لرفضه يدوياً بعد حدوثه.

**في CodFlow:**
1. البائع يفتح `ShippingProfile` الخاصة به
2. يلغي تفعيل `homeEnabled` لولاية "تندوف" و"جانت"
3. **العميل في تلك الولايات لا يرى خيار التوصيل أصلاً** — أو يرى رسالة "التوصيل غير متاح لولايتك"
4. الطلب **يُرفض آلياً على الخادم** (وليس مجرد إخفاء في الواجهة!)

### 2.3 القرار المركزي في الكود (مفتاح التفوق):

```typescript
// shipping-resolution.ts
const enabled = deliveryType === "home"
  ? (row.cHomeEnabled ?? row.homeEnabled)   // NULL يورّث، 0 يلغي
  : (row.cStopDeskEnabled ?? row.stopDeskEnabled);

if (!enabled) return null;   // null = التوصيل غير متاح → رفض الطلب
```

**التمييز الثلاثي الذكي:**
| القيمة المُعادة | المعنى | السلوك |
|-----------------|--------|---------|
| `number > 0` | سعر التوصيل | يُضاف للفاتورة |
| `0` | توصيل مجاني (مقصود) | مقبول |
| `null` | **التوصيل غير متاح** | **رفض الطلب بالكامل** |

> تعليق من كودهم: *"A product whose profile does not cover this wilaya cannot be delivered... Refusing beats quietly shipping the rest"* (الرفض أفضل من الشحن الصامت).

### 2.4 ملاحظة تقنية حاسمة عند النقل إلى Django:

```python
# ❌ خطأ شائع — يفقد التمييز بين "افتراضي" و"معطّل صريح":
home_enabled = models.BooleanField(default=True)

# ✅ صحيح — NULL يورّث، False يلغي صراحةً:
home_enabled = models.BooleanField(null=True)   # Three-state
```

---

## 3. مقارنة نظام التوصيل الكامل

| الميزة | CodFlow | DZ MART | الفارق |
|---------|---------|------|--------|
| **شركات التوصيل** | 85 شركة (82 Ecotrack + 3 مباشرة) | 38 شركة | CodFlow يتفوق |
| **تعطيل ولاية** | ✅ 3 طبقات (ولاية/بلدية/نمط) | ❌ غير موجود | **فجوة كبيرة** |
| **أسعار منزل/مكتب منفصلة** | ✅ لكل ولاية وبلدية | ❌ | **فجوة** |
| **Shipping Profiles متعددة** | ✅ + ربط منتج ببروفايل | ❌ | **فجوة** |
| **عتبة شحن مجاني** | ✅ `freeShippingThreshold` | ❌ | **فجوة** |
| **Stop Desks (مكاتب)** | ✅ مزامنة آلية + 58 ولاية | ❌ | **فجوة كبيرة** |
| **Geo Sync (أسماء الولايات)** | ✅ مطابقة 3 مراحل + Levenshtein | ❌ | **فجوة** |
| **Webhooks** | ✅ HMAC + سجل أحداث | ❌ (polling فقط) | **فجوة كبيرة** |
| **آلة حالات الطلب** | ✅ 11 حالة + انتقالات مصرّح بها | ⚠️ 6 حالات بدون آلة | **فجوة** |
| **سائقون داخليون** | ✅ كامل (تعويضات/تسويات) | ❌ | فجوة (أولوية أقل) |
| **طباعة الملصقات** | ✅ ZR + Yalidine | ✅ Ecotrack فقط | DZ MART ناقص ZR |
| **سجل استدعاءات API** | ✅ `company_api_logs` | ❌ | فجوة |

---

## 4. المميزات الإضافية في CodFlow (خارج التوصيل)

### 4.1 صفحات الهبوط (Landing Pages) ⭐⭐⭐ — **ميزة تجارية قوية**

- صفحة تسويقية **لمنتج واحد**: كومة صور + نموذج طلب COD
- التاجر ينشئ **عدة صفحات لنفس المنتج** ويوجّه إعلانات مختلفة لكل واحدة
- **لوحة مقارنة A/B**: views / orders / revenue / CVR لكل صفحة
- **بكسل Meta خاص لكل صفحة** (`landing_page_pixel_config`) — إعلان يتحول على بكسل مستقل
- زيادة ذرية للعدادات (`views = views + 1`)

**قيمتها لك:** التجار الجزائريون يعيشون على إعلانات فيسبوك وصفحات الهبوط. هذه الميزة وحدها سبب كافٍ لجذب البائعين.

### 4.2 عروض الكمية (Offers) ⭐⭐

```
"اشترِ 2 واحصل على الثالثة مجاناً"
"اشترِ 3 واحصل على توصيل مجاني"
```
- `discountType: "free" | "free_shipping"`
- محرك قرار نقي (دالة بدون DB) بقواعد موثقة:
  - التقييم على إجمالي كمية المنتج في السلة
  - أعلى شروط مستوفاة تفوز
  - **المكافآت مخرجات لا مدخلات** (منع سلسلة مجانية لا نهائية)

### 4.3 السلة المتروكة (Abandoned Cart) ⭐⭐⭐

- نبضة من الواجهة عند تقدم checkout (`sessionId`)
- `upsert` بنفس sessionId (لا تكديس صفوف)
- دورة حياة: `pending → abandoned → contacted → converted`
- **مهمة دورية كل 30 دقيقة** تنقل pending → abandoned
- إحصائيات: نسبة التحويل + **الإيراد المفقود المقدر** (estimatedLostRevenue)
- يلتقط `fbc/fbp` لإسناد الإعلان

### 4.4 المراجعات الموثقة ⭐⭐

- **مرتبطة بطلب حقيقي إلزامياً** (`unique(orderId)`) — لا مراجعات مزورة
- إعتدال إلزامي: `pending → approved/rejected` بيد البائع
- `pendingCount` دائماً ظاهر

### 4.5 الصفحات القانونية المولّدة ⭐⭐

- 4 صفحات جاهزة مطابقة لمتطلبات **Meta Ads**: `terms, privacy, refund, shipping`
- **تتولد آلياً من بيانات البائع القانونية**: RC, NIF, العنوان, مهلة الإرجاع
- 3 لغات (ar/en/fr) + تعقيم HTML في **نقطة كتابة واحدة**
- علم `source: template | merchant` + `TEMPLATE_VERSION` للتحديث المرئي

> **لماذا مهمة؟** Meta ترفض إعلانات المتاجر بدون صفحات قانونية. توليدها الآلي = إعلانات تُقبل من أول مرة.

### 4.6 دروس معمارية ذهبية (تُنقل حتى بدون ميزات)

1. **حسم رسوم التوصيل مرة واحدة عند الطلب** (snapshot) — لا إعادة تسعير لاحقة
2. **خصم مخزون محروس** (`inventory >= qty` شرطي) — لا oversell ولا سباق
3. **آلة حالات صريحة** + سجل تاريخ + **حارس رتبة على webhooks** (الحدث لا يُنزل الحالة أبداً)
4. **مصدر حقيقة واحد للحالة**: `orders.status` فقط — جدول الشحنة بلا status عمداً
5. **فصل ثلاثي**: ما يدفعه الزبون (profiles) ≠ ما يدفعه التاجر للشركة (فوترة خارجية) ≠ أجر السائق (جدول مستقل)

---

## 5. ماذا يقابلها في DZ MART الآن؟ (فجوات مباشرة)

| ميزة CodFlow | حالة DZ MART | خطة سقوط البائع الآن |
|---------------|-----------|---------------------|
| تعطيل ولاية | ❌ | يرفض الطلب يدوياً بعد حدوثه |
| سعر منزل/مكتب منفصل | ❌ | سعر واحد من API الشركة مباشرة |
| Shipping Profile لكل منتج | ❌ | لا يوجد مفهوم أصلاً |
| عتبة شحن مجاني | ❌ | — |
| مكاتب استلام (Stop Desks) | ❌ | — |
| Webhooks للشحن | ❌ | polling يدوي كل 30 دقيقة |
| صفحات هبوط | ❌ | صفحات خارجية (قد تُخطف البيانات) |
| سلة متروكة | ❌ | خسارة كاملة |
| مراجعات موثقة | ⚠️ يوجد reviews؟ | تحقق |

---

## 6. خطة النقل المقترحة إلى DZ MART (مرتبة بالقيمة/الجهد)

### المرحلة 1 — الأسبوعان الأولان: **الولايات والأسعار** (أعلى قيمة/جهد)

```python
# 1. النماذج (Django)
class ShippingProfile(models.Model):
    vendor = models.ForeignKey(Supplier, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    is_default = models.BooleanField(default=False)

class ShippingRule(models.Model):
    profile = models.ForeignKey(ShippingProfile, on_delete=models.CASCADE)
    wilaya_code = models.IntegerField()   # 1-58 الرقم الرسمي
    home_price = models.DecimalField(max_digits=8, decimal_places=2, null=True)
    stop_desk_price = models.DecimalField(max_digits=8, decimal_places=2, null=True)
    home_enabled = models.BooleanField(null=True, default=True)       # null=وراثة
    stop_desk_enabled = models.BooleanField(null=True, default=False) # null=وراثة
    class Meta:
        constraints = [models.UniqueConstraint(
            fields=['profile', 'wilaya_code'], name='uniq_rule')]

class CommuneOverride(models.Model):
    rule = models.ForeignKey(ShippingRule, on_delete=models.CASCADE)
    commune_name = models.CharField(max_length=100)
    home_enabled = models.BooleanField(null=True)       # القلب: NULL يورّث
    stop_desk_enabled = models.BooleanField(null=True)
    home_price = models.DecimalField(null=True, ...)
    stop_desk_price = models.DecimalField(null=True, ...)

# 2. إعدادات البائع
class VendorShippingSettings(models.Model):
    vendor = OneToOne(Supplier)
    free_shipping_threshold = models.DecimalField(null=True)  # NULL=معطل
    cart_shipping_mode = models.CharField(choices=[('highest',...), ('default',...)])
```

**API الجديد:**
```
GET  /vendor/shipping-profiles/              # قائمة بروفايلات البائع
POST /vendor/shipping-profiles/{id}/rules/   # حفظ قواعد الولايات (استبدال دفعي)
GET  /vendor/shipping-profiles/{id}/communes/{wilaya}/  # البلديات + effective values
GET  /api/shipping-cost?wilaya=16&type=home  # يفحص البروفايلات قبل API الشركة
```

**التغيير الأهم:** `get_shipping_cost` في `delivery_views.py` يجب أن **يفحص بروفايل البائع أولاً** (السعر المخصص + الولايات المعطلة)، وإن لم يوجد بروفايل → يرجع للـ API الشركة كما هو الآن.

### المرحلة 2 — الأسبوع الثالث: **Stop Desks + Webhooks**

- `CompanyStopDesk` + أمر مزامنة (Celery beat أو cron)
- Webhook endpoint مع التحقق من التوقيع (HMAC للـ Yalidine، Svix للـ ZR)
- **حارس الرتبة**: الحدث لا يُنزل حالة الطلب أبداً

### المرحلة 3 — الشهر الثاني: **صفحات الهبوط + السلة المتروكة**

- `LandingPage` + `LandingPageImage` + `Order.landing_page_id`
- `AbandonedCart` + مهمة دورية + لوحة إحصائيات

### المرحلة 4 — لاحقاً: **العروض + المراجعات الموثقة + الصفحات القانونية**

---

## 7. ما الذي لا يجب أخذه من CodFlow؟

| الميزة | لماذا لا تناسبك |
|--------|------------------|
| **Cloudflare/D1/Hono** | أنت على Django — لا هجرة، فقط نقل الأفكار |
| **مترجم بلا سائقين** | لمتجر واحد قد يكفي؛ لك (منصة) قد تحتاجه لاحقاً كخدمة VIP |
| **Landing page builder الكامل (Studio)** | ابدأ بنسخة مبسطة (صور + نموذج)، البناء المرئي لاحقاً |
| **MCP/AI tools** | فخم الآن، لا يعطي قيمة مباشرة للبائعين |

---

## 8. الخلاصة التنفيذية

1. **ميزة تعطيل الولايات التي طلبتها موجودة فعلاً في CodFlow** — بل أقوى مما توقعت: 3 طبقات (ولاية → بلدية → نمط توصيل) + رفض على الخادم + تمييز "غير متاح" عن "مجاني"
2. **أكبر 3 فجوات في DZ MART:** تعطيل الولايات/الأسعار المخصصة، Stop Desks، Webhooks
3. **أكبر 3 فرص تجارية:** صفحات الهبوط (إعلانات)، السلة المتروكة (استرجاع إيراد)، الصفحات القانونية المولّدة (قبول إعلانات Meta)
4. **ابدأ بالمرحلة 1 فقط** (الولايات والأسعار) — أسبوعان تجعلان DZ MART يتفوق على CodFlow نفسها في نقطة واحدة: **كل ذلك داخل منصة متعددة البائعين** وهي ما لا يملكه CodFlow أصلاً

---

## ملاحق: مسارات الملفات المرجعية في CodFlow

| الميزة | الملف |
|--------|-------|
| البروفايلات + البلديات | `cod-shared/queries/shipping-profiles.ts` |
| محرك الرسوم (سلة) | `cod-shared/queries/shipping-resolution.ts` |
| محرك الرسوم (منتج واحد) | `cod-server/src/endpoints/orders/resolve-fee.ts` |
| مطابقة أسماء الجغرافيا | `cod-shared/queries/carrier-geo.ts` |
| مزامنة المكاتب | `cod-server/src/endpoints/delivery-companies/handlers.ts` |
| آلة الحالات | `cod-server/src/endpoints/orders/status-transitions.ts` |
| الإرسال للناقلين | `cod-server/src/endpoints/orders/dispatch.ts` |
| صفحات الهبوط | `cod-shared/queries/landing-pages.ts` + `landing-page-tracking.ts` |
| العروض | `cod-shared/queries/offers-cart.ts` |
| السلة المتروكة | `cod-shared/queries/abandoned-orders.ts` |
| المراجعات | `cod-shared/queries/reviews.ts` |
| الصفحات القانونية | `cod-shared/legal/` + `queries/store-pages.ts` |
| قائمة شركات Ecotrack | `cod-shared/lib/ecotrack-couriers.ts` |

---

**أُعد بواسطة:** فحص آلي معمق لمصدر CodFlow (46 ملف مقروء)
**للاستعراض:** فريق DZ MART الهندسي
