# خطة نقل شركات التوصيل إلى الـAPI المباشر — توثيق الاستخلاص

> **الحالة**: خطة معتمدة لم تُنفَّذ بعد — تُنفَّذ لاحقاً بأمر صريح.
> **المصدر**: فحص ثلاثة مستودعات مرجعية (2026-10-28) — التفاصيل أدناه.
> **القاعدة**: لا تُحذف أي شركة من الكتالوج — التغيير هو إعادة توجيه الدرايفر فقط.

---

## 1) المصادر الثلاثة

| المصدر | النوع | القيمة لنا |
|---|---|---|
| `shipping-dz-main/` | PHP SDK (TKAWEN) | الأنظف في أوراق الاعتماد + ويب هوك يالidine بتوقيع HMAC + 69 ولاية |
| `vargo-main/` | PHP SDK + `Docs/COVERED-DRIVERS.md` | كتالوج 91 شركة مصنفة (77 نسخة + 14 مباشرة) |
| `README2.md` (courier-dz — npm) | Node SDK | **الأدق والأغنى**: 94 مزود / 11 محرك، روابط ومصادقات وحدود معدل وحالات تتبع جاهزة للنقل — **هو الحَكَم عند تعارض vargo** |

**تعارض حُسم لصالح courier-dz**: vargo زعم أن ABEX وLeopard وColilog وFlash شركات API مستقلة — courier-dz يثبت أنها **نسخ Procolis** (نفس `procolis.com/api_v1`، كل حساب بتوكنه).

---

## 2) وضعنا الحالي

- 140 شركة في الكتالوج: **137 مسجلة كنسخ Ecotrack** + 3 درايفرات مباشرة (Yalidine، NOEST، ZR Express الجديد `api.zrexpress.app`)
- درايفراتنا في `dzmart_app/delivery/`: `ecotrack.py` (عائلة واحدة بروابط فرعية)، `yalidine.py`، `noest.py`، `zrexpress.py`
- مشكلة: 13+ شركة ليست على Ecotrack أصلاً — توكن Ecotrack لن يعمل عندها

---

## 3) الخطة المنقحة (بعد README2)

### أ) 6 درايفرات مباشرة جديدة — العمل الحقيقي

| # | الشركة | provider_id المقترح | Base URL | المصادقة | ملاحظات حرجة من courier-dz |
|---|---|---|---|---|---|
| 1 | **Maystro Delivery** | `maystro` | `backend.maystro-delivery.com/api` | `Authorization: Token <token>` (**ليس Bearer**) | `createOrder` يتطلب `product_id` من كتالوغه (يُمرر عبر notes: `maystro_product:{id}`) + البلدية **رقمية** لا اسم + webhook bodies base64 مرتين + لا توجد أسعار ولايات — `getDeliveryPrice(communeId)` |
| 2 | **Zimou Express** | `zimou` | `zimou.express/api` | `Authorization: Bearer <token>` | موزع طلبات: يسند لشريك (يالidine/DHD) ويعيد تتبعين (الخاص + الشريك)؛ حالات رقمية `status_id` 1–118 (الخريطة ID هي المرجع)؛ الأسعار: سطر لكل شريك — يؤخذ الأكثر شيوعاً |
| 3 | **Elogistia** | `elogistia` | `api.elogistia.com` | `key` header (عمليات الشحنة) / `apiKey=` query (قراءة الكتالوج) | يحدد الوجهة **باسم الولاية الفرنسي** لا الرقم — نحلل عبر getWilayas |
| 4 | **Near Delivery** | `near_delivery` | `api.neardelivery.app/api/v1` | `ApiKey` + `ApiSecret` headers | كل طلب يتطلب `buralist_id` (نقطة ترحيل) عبر `stopDeskId` — تُجاب من `getOffices()`؛ حالات رقمية 0–7 + 10–15 |
| 5 | **E-COM Delivery** | `ecom_delivery` | `ecom-dz.net` | `Token` + `Key` headers | واجهة بنمط Procolis الفرنسي (`Api_v1/Colis`، حقول PascalCase)؛ 23 حالة فرنسية موثقة |
| 6 | **MDM Express** (جديدة بالكتالوج) | `mdm` | `api.mdm.express` `/api/v2` | `x-api-key` header | يحدد الوجهة بـ`cityId` خاص به في `toCommune`؛ يدعم freeShipping وfragile أصلاً؛ الملصق عبر `api/prints/parcel-slips` (ملف ثم تحميل) |

### ب) ✅ منفذ 2026-10-28 (67ee708) — أصبح محرك procolis.py جديد لأن zrexpress.py لدينا هو المنصة الجديدة لا procolis.com القديمة (4)

| الشركة | النقل إلى | أوراق الاعتماد الجديدة للبائع |
|---|---|---|
| ABEX Express | درايفر Procolis الموجود (`zrexpress.py` نمطه) | `token` + `key` |
| Leopard Express | نفسه | `token` + `key` |
| Colilog Express | نفسه | `token` + `key` |
| Flash Delivery | نفسه | `token` + `key` |

> الكل يشترك في `procolis.com/api_v1` — كل حساب بتوكنه الخاص (زي ZR Express القديمة بالضبط).

### ج) ✅ منفذ 2026-10-28 (67ee708) — yalidine.py أصبح متعدد النطاقات + 5 أصناف (5)

محرك يالidine: نفس نقاط النهاية، يتغير النطاق الفرعي فقط — `X-API-ID` + `X-API-TOKEN`:

| الشركة | Base URL | عندنا حالياً |
|---|---|---|
| Yalitec | `api.yalitec.me` | `ecotrack_yalitec` (خطأ) |
| GuepEx | `api.guepex.app` | `ecotrack_guepex` (خطأ) |
| Economiqua | `api.economiqua.app` | غير موجودة — تُضاف |
| Easy and Speed | `api.easyandspeed.app` | `ecotrack_easy_and_speed` (خطأ) |
| We Can Services | `api.wecanservices.me` | `ecotrack_we_can_services` (خطأ) |

### د) تبقى على Ecotrack

البقية كلها (130+ شركة) — بما فيها كل الـ51 من تعداد vargo.

---

## 4) تنبيهات وواجبات مصاحبة

1. **NOEST يتطلب `user_guid` في كل عملية كتابة** (create/bulk/validate) — **افحص `noest.py`**: هل يرسله؟ courier-dz يوثقه صراحة (`Authorization: Bearer` + `user_guid` في جسم الكتابة).
2. **ZR Express القديمة مهجورة رسمياً** لصالح المنصة الجديدة (`api.zrexpress.app`) — درايفرنا الجديد هو الصحيح، لا تبنِ على القديمة.
3. **حدود المعدل الموثقة** (ننقلها للدرايفرات): يالidine-engine: 4/ث + 45/د + 900/س + 9000/يوم — Ecotrack وNoest: 45/د — البقية: 45/د كحد تحفظي.
4. **ويب هوك**: Maystro وZR الجديدة تدعمان الدفع (push) — مستقبلاً نستغني عن جلب حالات الدوري لهما.
5. **الشعارات**: جودة شعار E-COM Delivery حُدثت + شعار MDM أُضيف في `assets/delivery/` (من المستخدم) — يجب ربط MDM عند إنشائها في الكتالوج.
6. **التحقق العملي قبل النشر**: تصنيف courier-dz أقوى مصدر لكنه زعم جهة ثالثة — كل شركة تُختبر بحساب حقيقي قبل إتاحتها للبائعين.

---

## 5) ترتيب التنفيذ المقترح (يوم إلى يومين)

1. **إعادة التصنيفات الرخيصة** (4 Procolis + 4 يالidine) — سطور معدودة، ثم Economiqua تُضاف للكتالوج
2. **فحص NOEST** `user_guid` — إصلاح إن كان ناقصاً
3. **Maystro** (الأكبر سوقاً) → **Zimou** → **E-COM** (أسهل — نمط Procolis) → **MDM** (الجديدة بالكتالوج) → **Elogistia** → **Near** (الأعقد — buralist إلزامي)
4. لكل درايفر: `test_connection` + شحن تجريبي + حالات التتبع mapped قبل التفعيل

## 6) معايير القبول لكل درايفر

- `test_connection` ينجح ببيانات حقيقية
- إنشاء شحنة home + desk ينجح ويعيد رقم تتبع
- الملصق يُجلب (PDF/URL حسب المنصة)
- حالات التتبع mapped إلى حالتنا (delivered/returned...) والمزامنة تعمل
- التسعيرة تعمل أو نعتمد أسعار البائع اليدوية (الكل يعمل معها أصلاً)
