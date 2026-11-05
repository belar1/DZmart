import { useState, useEffect } from 'react'
import {
  Plug, Target, Info, CheckCircle, AlertCircle, Loader2, X, Pencil, Check,
  FileSpreadsheet, Copy, ShieldCheck,
} from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Button } from '../../components/ui/button'

type Msg = { type: 'success' | 'error'; text: string } | null

/** كود Apps Script الجاهز — يلصقه التاجر في الشيت ويحصل منه على الرابط.
    v2: الشيت الحي — يضيف الطلبات الجديدة ويحدّث حالة الصف نفسه ورقم تتبعه عند التطور */
const sheetSnippet = (secret: string) => `// كود ربط DZORAI بجوجل شيت — طلبات جديدة تُضاف كصفوف، وحالاتها وتتبعها تتحدث تلقائياً في نفس الصف
const SECRET = '${secret || "الصق-مفتاح-التحقق-هنا"}';
const SHEET_NAME = 'طلبات DZORAI';
const HEADERS = ['رقم الطلب','التاريخ','العميل','الهاتف','الولاية','البلدية','العنوان','المنتجات','الكمية','سعر المنتجات','التوصيل','الإجمالي','الحالة','رقم التتبع','شركة التوصيل','الربح'];

function doPost(e) {
  const out = (o) => ContentService.createTextOutput(JSON.stringify(o))
                        .setMimeType(ContentService.MimeType.JSON);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.secret !== SECRET) return out({ ok: false, error: 'مفتاح التحقق غير مطابق' });
    if (data.test) return out({ ok: true, message: 'اتصال ناجح' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) { sh = ss.insertSheet(SHEET_NAME); sh.appendRow(HEADERS); }
    // الأوراق القديمة: عمودا التتبع يُضافان تلقائياً إن لم يوجدا
    let headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    ['رقم التتبع', 'شركة التوصيل'].forEach(h => {
      if (headers.indexOf(h) === -1) { sh.insertColumnAfter(sh.getLastColumn()); }
    });
    headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const col = (name) => headers.indexOf(name) + 1;

    const o = data.order;

    // تحديث صف موجود — يطابق بالرقم ويجدد الحالة والتتبع
    if (data.action === 'update') {
      const idCol = col('رقم الطلب');
      const lastRow = sh.getLastRow();
      if (lastRow < 2) return out({ ok: false, error: 'الشيت لا يحتوي طلبات بعد' });
      const ids = sh.getRange(2, idCol, lastRow - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String('#' + o.id)) {
          const r = i + 2;
          sh.getRange(r, col('الحالة')).setValue(o.status || '');
          sh.getRange(r, col('رقم التتبع')).setValue(o.tracking_number || '');
          sh.getRange(r, col('شركة التوصيل')).setValue(o.carrier_name || '');
          return out({ ok: true, updated: true });
        }
      }
      return out({ ok: false, error: 'الطلب غير موجود في الشيت' });
    }

    // طلب جديد — القيم توازن بالأسماء فتعمل مع أي ترتيب أعمدة
    const values = {
      'رقم الطلب': '#' + o.id, 'التاريخ': o.created_on, 'العميل': o.customer,
      'الهاتف': o.phone, 'الولاية': o.wilaya, 'البلدية': o.city, 'العنوان': o.address,
      'المنتجات': o.products, 'الكمية': o.quantity, 'سعر المنتجات': o.products_price,
      'التوصيل': o.delivery_price, 'الإجمالي': o.total, 'الحالة': o.status,
      'رقم التتبع': o.tracking_number || '', 'شركة التوصيل': o.carrier_name || '',
      'الربح': o.profit === undefined ? '' : o.profit,
    };
    sh.appendRow(HEADERS.map(h => values[h] === undefined ? '' : values[h]));
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}`

export default function VendorIntegrationsPage() {
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<Msg>(null)

  // ===== فيسبوك بيكسل =====
  const [pixelId, setPixelId] = useState('')
  const [pixelBackup, setPixelBackup] = useState('')
  const [pixelEnabled, setPixelEnabled] = useState(false)
  const [pixelEdit, setPixelEdit] = useState(false)
  const [pixelSaving, setPixelSaving] = useState(false)

  // ===== جوجل شيت =====
  const [sheetUrl, setSheetUrl] = useState('')
  const [sheetEnabled, setSheetEnabled] = useState(false)
  const [secret, setSecret] = useState('')
  const [sheetSaving, setSheetSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [tested, setTested] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = () => {
    api.get('/vendor/shop/')
      .then(res => {
        setPixelId(res.data.facebook_pixel_id || '')
        setPixelBackup(res.data.facebook_pixel_id || '')
        setPixelEnabled(!!res.data.facebook_pixel_enabled)
        setSheetUrl(res.data.google_sheet_webhook_url || '')
        setSheetEnabled(!!res.data.google_sheet_enabled)
        setSecret(res.data.google_sheet_secret || '')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  // ===== عمليات البكسل =====
  const isValidPixelId = (id: string) => !id || /^\d{15,16}$/.test(id)

  const savePixel = async () => {
    if (!isValidPixelId(pixelId)) {
      setMsg({ type: 'error', text: 'معرف البكسل غير صالح — يجب أن يكون 15 إلى 16 رقماً' })
      return
    }
    setPixelSaving(true)
    try {
      await api.patch('/vendor/shop/', { facebook_pixel_id: pixelId.trim() })
      setPixelBackup(pixelId.trim())
      setPixelEdit(false)
      setMsg({ type: 'success', text: 'تم حفظ معرف البكسل' })
    } catch {
      setMsg({ type: 'error', text: 'تعذر الحفظ — حاول مجدداً' })
    } finally {
      setPixelSaving(false)
    }
  }

  const togglePixel = async () => {
    if (!pixelId) {
      setMsg({ type: 'error', text: 'أدخل معرف البكسل أولاً ثم فعّل' })
      setPixelEdit(true)
      return
    }
    const next = !pixelEnabled
    setPixelEnabled(next)
    try {
      await api.patch('/vendor/shop/', { facebook_pixel_enabled: next })
      setMsg({ type: 'success', text: next ? 'تم تفعيل تتبع البكسل' : 'تم إيقاف تتبع البكسل' })
    } catch {
      setPixelEnabled(!next)
      setMsg({ type: 'error', text: 'تعذر تحديث الحالة' })
    }
  }

  // ===== عمليات الشيت =====
  const saveSheet = async () => {
    const url = sheetUrl.trim()
    if (!url) {
      setMsg({ type: 'error', text: 'ألصق رابط تطبيق الويب أولاً (الخطوات أسفل البطاقة)' })
      return
    }
    setSheetSaving(true)
    try {
      await api.patch('/vendor/shop/', { google_sheet_webhook_url: url })
      setMsg({ type: 'success', text: 'تم حفظ الرابط — اضغط «اختبار الاتصال» للتأكد ثم فعّل المزامنة' })
      load()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMsg({ type: 'error', text: e.response?.data?.error || 'تعذر حفظ الرابط' })
    } finally {
      setSheetSaving(false)
    }
  }

  const toggleSheet = async () => {
    if (!sheetUrl) {
      setMsg({ type: 'error', text: 'احفظ الرابط أولاً ثم فعّل المزامنة' })
      return
    }
    // التفعيل لا يتم إلا على اتصال نجح فعلاً — إن لم يُختبر الرابط نجربه الآن تلقائياً
    if (!sheetEnabled && !tested) {
      setTesting(true)
      try {
        await api.post('/vendor/sheet/test/')
        setTested(true)
      } catch (err: unknown) {
        const e = err as { response?: { data?: { error?: string } } }
        setTesting(false)
        setMsg({ type: 'error', text: e.response?.data?.error || 'الرابط لم يجتز الاختبار — تأكد من نشر التطبيق بصلاحية «Anyone» ثم أعد المحاولة' })
        return
      }
      setTesting(false)
    }
    const next = !sheetEnabled
    setSheetEnabled(next)
    try {
      await api.patch('/vendor/shop/', { google_sheet_enabled: next })
      setMsg({ type: 'success', text: next ? 'مزامنة الشيت مفعلة — كل طلب جديد سينسخ تلقائياً في شيتك' : 'تم إيقاف مزامنة الشيت' })
    } catch {
      setSheetEnabled(!next)
      setMsg({ type: 'error', text: 'تعذر تحديث الحالة' })
    }
  }

  const testSheet = async () => {
    setTesting(true)
    try {
      const res = await api.post('/vendor/sheet/test/')
      setTested(true)
      setMsg({ type: 'success', text: res.data.message || 'الاتصال ناجح' })
    } catch (err: unknown) {
      setTested(false)
      const e = err as { response?: { data?: { error?: string } } }
      setMsg({ type: 'error', text: e.response?.data?.error || 'فشل الاختبار — تحقق من نشر التطبيق بصلاحية «Anyone»' })
    } finally {
      setTesting(false)
    }
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sheetSnippet(secret))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* المتصفح منع النسخ */ }
  }

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Plug className="text-primary" /> التكاملات
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            اربط متجرك بالأدوات الخارجية — الإعداد مرة واحدة ثم يعمل تلقائياً
          </p>
        </div>

        {msg && (
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm border ${
            msg.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}>
            {msg.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span className="font-medium">{msg.text}</span>
            <button onClick={() => setMsg(null)} className="mr-auto"><X size={15} /></button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /></div>
        ) : (
          <>
            {/* ==================== بطاقة جوجل شيت ==================== */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet size={20} className="text-primary" /> جوجل شيت
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    sheetEnabled && sheetUrl
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {sheetEnabled && sheetUrl ? 'مفعّل' : 'غير مفعّل'}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-500">
                  كل طلب جديد في متجرك يُنسخ تلقائياً كصف في جدول جوجل شيت خاص بك — استعمله للحساب والتقارير كما اعتدت
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Input
                    dir="ltr" className="text-left flex-1 font-mono text-sm"
                    placeholder="https://script.google.com/macros/s/..."
                    value={sheetUrl}
                    onChange={e => { setSheetUrl(e.target.value); setTested(false) }}
                  />
                  <Button onClick={saveSheet} disabled={sheetSaving} className="gap-1.5">
                    {sheetSaving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} حفظ الرابط
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sheetUrl && (
                    <p className="w-full text-xs text-amber-500 flex items-center gap-1.5 -mb-1">
                      <Info size={13} /> جديد — الشيت صار حياً: الحالة ورقم التتبع يتحدثان تلقائياً في نفس الصف.
                      انسخ الكود من جديد واستبدله في Apps Script مرة واحدة (الأعمدة تتمدد تلقائياً).
                    </p>
                  )}
                  <Button variant="outline" size="sm" onClick={testSheet} disabled={testing || !sheetUrl} className="gap-1.5">
                    {testing ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} اختبار الاتصال
                  </Button>
                  <Button
                    variant="outline" size="sm" onClick={copyCode} className="gap-1.5"
                    disabled={!secret}
                    title={secret ? 'انسخ الكود والصقه في Apps Script' : 'احفظ الرابط أولاً ليولد المفتاح'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'تم النسخ' : 'نسخ كود الشيت'}
                  </Button>
                  <div className="grow" />
                  <Button
                    onClick={toggleSheet}
                    variant={sheetEnabled ? 'outline' : 'default'}
                    disabled={!sheetUrl}
                    className={`gap-1.5 ${sheetEnabled ? 'bg-red-100 text-red-700 hover:bg-red-200 border-red-200' : ''}`}
                  >
                    {sheetEnabled ? 'إيقاف المزامنة' : 'تفعيل المزامنة'}
                  </Button>
                </div>
                {secret && (
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-emerald-500" />
                    كود الشيت المنسوخ يحمل توقيع متجرك تلقائياً — شيتك محمي، لا يكتب فيه إلا طلبات متجرك.
                  </p>
                )}

                <div className="p-4 bg-slate-50 rounded-xl text-sm space-y-2">
                  <h4 className="font-bold text-slate-800">الخطوات — مرة واحدة فقط:</h4>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600">
                    <li>أنشئ جدول جوجل شيت جديداً (sheets.new)</li>
                    <li>اضغط زر <strong className="text-slate-800">«نسخ كود الشيت»</strong> أعلاه</li>
                    <li>من الشيت: قائمة <strong className="text-slate-800">Extensions ← Apps Script</strong>، ألصق الكود واحفظ</li>
                    <li><strong className="text-slate-800">Deploy ← New deployment ← Web app</strong> — Execute as: <strong className="text-slate-800">Me</strong>، Who has access: <strong className="text-slate-800">Anyone</strong>، ثم Deploy</li>
                    <li>انسخ الرابط الذي يظهر وألصقه في الحقل أعلاه واحفظ</li>
                    <li>اضغط <strong className="text-slate-800">«اختبار الاتصال»</strong> — إن نجح فعّل المزامنة وانتهيت</li>
                  </ol>
                  <p className="text-xs text-slate-400 pt-1">
                    كل طلب جديد يصل للورقة «طلبات DZORAI» بعمودها: الرقم، التاريخ، العميل، الهاتف، الولاية، المنتجات، السعر، الحالة
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* ==================== بطاقة فيسبوك بيكسل ==================== */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span className="flex items-center gap-2">
                    <Target size={20} className="text-primary" /> فيسبوك بيكسل
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    pixelEnabled && pixelBackup
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {pixelEnabled && pixelBackup ? 'مفعّل' : 'غير مفعّل'}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-500">
                  يتتبع زيارات زبائن متجرك وتحويلاتهم في فيسبوك — لجماهير مخصصة وإعادة استهداف من زاروا ولم يشترِ
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <Input
                    dir="ltr" className="text-left flex-1 font-mono"
                    placeholder="معرف البكسل (مثال: 123456789012345)"
                    value={pixelId}
                    onChange={e => setPixelId(e.target.value)}
                    disabled={!pixelEdit}
                  />
                  {!pixelEdit ? (
                    <Button variant="outline" onClick={() => { setPixelEdit(true); setPixelBackup(pixelId) }} className="gap-1.5">
                      <Pencil size={14} /> تعديل
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => { setPixelId(pixelBackup); setPixelEdit(false) }}>إلغاء</Button>
                      <Button onClick={savePixel} disabled={pixelSaving} className="gap-1.5">
                        {pixelSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} حفظ
                      </Button>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t">
                  <span className="text-sm text-slate-500">
                    {pixelBackup && pixelEnabled ? 'البكسل مفعّل ويعمل' : 'البكسل غير مفعّل'}
                  </span>
                  <Button
                    onClick={togglePixel}
                    variant="outline"
                    disabled={!pixelId}
                    className={pixelEnabled
                      ? 'bg-red-100 text-red-700 hover:bg-red-200 border-red-200'
                      : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-200'}
                  >
                    {pixelEnabled ? 'إيقاف التتبع' : 'تفعيل التتبع'}
                  </Button>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl text-sm text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5"><Info size={14} /> من أين أجلب المعرف؟</p>
                  <p>
                    من <a href="https://business.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">مدير أعمال فيسبوك</a> ←
                    Events Manager ← اختر البكسل ← الإعدادات ← «Pixel ID» (15-16 رقماً)
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </VendorLayout>
  )
}
