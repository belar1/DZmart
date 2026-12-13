import { useState, useEffect } from 'react'
import {
  Plug, Target, Info, CheckCircle, AlertCircle, Loader2, X, Pencil, Check,
  FileSpreadsheet, Copy, ShieldCheck,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Button } from '../../components/ui/button'

type Msg = { type: 'success' | 'error'; text: string } | null

/** كود Apps Script الجاهز — يلصقه التاجر في الشيت ويحصل منه على الرابط.
    v2: الشيت الحي — يضيف الطلبات الجديدة ويحدّث حالة الصف نفسه ورقم تتبعه عند التطور */
const sheetSnippet = (secret: string) => `// كود ربط DZ MART بجوجل شيت — طلبات جديدة تُضاف كصفوف، وحالاتها وتتبعها تتحدث تلقائياً في نفس الصف
const SECRET = '${secret || "الصق-مفتاح-التحقق-هنا"}';
const SHEET_NAME = 'طلبات DZ MART';
const HEADERS = ['رقم الطلب','التاريخ','العميل','الهاتف','الولاية','البلدية','العنوان','المنتجات','الكمية','سعر المنتجات','التوصيل','الإجمالي','الحالة','رقم التتبع','شركة التوصيل','الربح'];

function doPost(e) {
  const out = (o) => ContentService.createTextOutput(JSON.stringify(o))
                        .setMimeType(ContentService.MimeType.JSON);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.secret !== SECRET) return out({ ok: false, error: 'مفتاح التحقق غير مطابق' });
    if (data.test) return out({ ok: true, message: 'اتصال ناجح' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    // توافق مع الأوراق القديمة: إن وُجدت ورقة طلبات سابقة نستخدمها بدل إنشاء جديدة
    let sh = ss.getSheetByName(SHEET_NAME) ||
             ss.getSheets().find(s => s.getName().startsWith('طلبات DZ'));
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
  const { t } = useTranslation()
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
      setMsg({ type: 'error', text: t('vendorInt.pixelInvalid') })
      return
    }
    setPixelSaving(true)
    try {
      await api.patch('/vendor/shop/', { facebook_pixel_id: pixelId.trim() })
      setPixelBackup(pixelId.trim())
      setPixelEdit(false)
      setMsg({ type: 'success', text: t('vendorInt.pixelSaved') })
    } catch {
      setMsg({ type: 'error', text: t('vendorInt.saveError') })
    } finally {
      setPixelSaving(false)
    }
  }

  const togglePixel = async () => {
    if (!pixelId) {
      setMsg({ type: 'error', text: t('vendorInt.pixelEnterFirst') })
      setPixelEdit(true)
      return
    }
    const next = !pixelEnabled
    setPixelEnabled(next)
    try {
      await api.patch('/vendor/shop/', { facebook_pixel_enabled: next })
      setMsg({ type: 'success', text: next ? t('vendorInt.pixelEnabledMsg') : t('vendorInt.pixelDisabledMsg') })
    } catch {
      setPixelEnabled(!next)
      setMsg({ type: 'error', text: t('vendorInt.statusUpdateError') })
    }
  }

  // ===== عمليات الشيت =====
  const saveSheet = async () => {
    const url = sheetUrl.trim()
    if (!url) {
      setMsg({ type: 'error', text: t('vendorInt.sheetUrlFirst') })
      return
    }
    setSheetSaving(true)
    try {
      await api.patch('/vendor/shop/', { google_sheet_webhook_url: url })
      setMsg({ type: 'success', text: t('vendorInt.urlSaved') })
      load()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setMsg({ type: 'error', text: e.response?.data?.error || t('vendorInt.urlSaveError') })
    } finally {
      setSheetSaving(false)
    }
  }

  const toggleSheet = async () => {
    if (!sheetUrl) {
      setMsg({ type: 'error', text: t('vendorInt.saveUrlFirst') })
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
        setMsg({ type: 'error', text: e.response?.data?.error || t('vendorInt.testFailed') })
        return
      }
      setTesting(false)
    }
    const next = !sheetEnabled
    setSheetEnabled(next)
    try {
      await api.patch('/vendor/shop/', { google_sheet_enabled: next })
      setMsg({ type: 'success', text: next ? t('vendorInt.syncOn') : t('vendorInt.syncOff') })
    } catch {
      setSheetEnabled(!next)
      setMsg({ type: 'error', text: t('vendorInt.statusUpdateError') })
    }
  }

  const testSheet = async () => {
    setTesting(true)
    try {
      const res = await api.post('/vendor/sheet/test/')
      setTested(true)
      setMsg({ type: 'success', text: res.data.message || t('vendorInt.testOk') })
    } catch (err: unknown) {
      setTested(false)
      const e = err as { response?: { data?: { error?: string } } }
      setMsg({ type: 'error', text: e.response?.data?.error || t('vendorInt.testFailedShort') })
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
            <Plug className="text-primary" /> {t('vendorInt.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('vendorInt.sub')}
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
                    <FileSpreadsheet size={20} className="text-primary" /> {t('vendorInt.sheetTitle')}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    sheetEnabled && sheetUrl
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {sheetEnabled && sheetUrl ? t('vendorInt.enabled') : t('vendorInt.disabled')}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-500">
                  {t('vendorInt.sheetDesc')}
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Input
                    dir="ltr" className="text-left flex-1 font-mono text-sm"
                    placeholder="https://script.google.com/macros/s/..."
                    value={sheetUrl}
                    onChange={e => { setSheetUrl(e.target.value); setTested(false) }}
                  />
                  <Button onClick={saveSheet} disabled={sheetSaving} className="gap-1.5">
                    {sheetSaving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t('vendorInt.saveUrl')}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sheetUrl && (
                    <p className="w-full text-xs text-amber-500 flex items-center gap-1.5 -mb-1">
                      <Info size={13} /> {t('vendorInt.liveNote')}
                    </p>
                  )}
                  <Button variant="outline" size="sm" onClick={testSheet} disabled={testing || !sheetUrl} className="gap-1.5">
                    {testing ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} {t('vendorInt.testConnection')}
                  </Button>
                  <Button
                    variant="outline" size="sm" onClick={copyCode} className="gap-1.5"
                    disabled={!secret}
                    title={secret ? t('vendorInt.copyTitle') : t('vendorInt.copyNeedUrl')}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t('vendorInt.copied') : t('vendorInt.copyCode')}
                  </Button>
                  <div className="grow" />
                  <Button
                    onClick={toggleSheet}
                    variant={sheetEnabled ? 'outline' : 'default'}
                    disabled={!sheetUrl}
                    className={`gap-1.5 ${sheetEnabled ? 'bg-red-100 text-red-700 hover:bg-red-200 border-red-200' : ''}`}
                  >
                    {sheetEnabled ? t('vendorInt.stopSync') : t('vendorInt.startSync')}
                  </Button>
                </div>
                {secret && (
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-emerald-500" />
                    {t('vendorInt.signedNote')}
                  </p>
                )}

                <div className="p-4 bg-slate-50 rounded-xl text-sm space-y-2">
                  <h4 className="font-bold text-slate-800">{t('vendorInt.stepsTitle')}</h4>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600">
                    <li>{t('vendorInt.step1')}</li>
                    <li>{t('vendorInt.step2pre')}<strong className="text-slate-800">{t('vendorInt.step2strong')}</strong>{t('vendorInt.step2post')}</li>
                    <li>{t('vendorInt.step3pre')}<strong className="text-slate-800">{t('vendorInt.step3strong')}</strong>{t('vendorInt.step3post')}</li>
                    <li><strong className="text-slate-800">{t('vendorInt.step4strong')}</strong>{t('vendorInt.step4post')}</li>
                    <li>{t('vendorInt.step5')}</li>
                    <li>{t('vendorInt.step6pre')}<strong className="text-slate-800">{t('vendorInt.step6strong')}</strong>{t('vendorInt.step6post')}</li>
                  </ol>
                  <p className="text-xs text-slate-400 pt-1">
                    {t('vendorInt.sheetColsNote')}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* ==================== بطاقة فيسبوك بيكسل ==================== */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span className="flex items-center gap-2">
                    <Target size={20} className="text-primary" /> {t('vendorInt.pixelTitle')}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    pixelEnabled && pixelBackup
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    {pixelEnabled && pixelBackup ? t('vendorInt.enabled') : t('vendorInt.disabled')}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-500">
                  {t('vendorInt.pixelDesc')}
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <Input
                    dir="ltr" className="text-left flex-1 font-mono"
                    placeholder={t('vendorInt.pixelIdPh')}
                    value={pixelId}
                    onChange={e => setPixelId(e.target.value)}
                    disabled={!pixelEdit}
                  />
                  {!pixelEdit ? (
                    <Button variant="outline" onClick={() => { setPixelEdit(true); setPixelBackup(pixelId) }} className="gap-1.5">
                      <Pencil size={14} /> {t('vendorInt.edit')}
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => { setPixelId(pixelBackup); setPixelEdit(false) }}>{t('vendorInt.cancel')}</Button>
                      <Button onClick={savePixel} disabled={pixelSaving} className="gap-1.5">
                        {pixelSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {t('vendorInt.save')}
                      </Button>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t">
                  <span className="text-sm text-slate-500">
                    {pixelBackup && pixelEnabled ? t('vendorInt.pixelOn') : t('vendorInt.pixelOff')}
                  </span>
                  <Button
                    onClick={togglePixel}
                    variant="outline"
                    disabled={!pixelId}
                    className={pixelEnabled
                      ? 'bg-red-100 text-red-700 hover:bg-red-200 border-red-200'
                      : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-emerald-200'}
                  >
                    {pixelEnabled ? t('vendorInt.stopTracking') : t('vendorInt.startTracking')}
                  </Button>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl text-sm text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5"><Info size={14} /> {t('vendorInt.whereFrom')}</p>
                  <p>
                    {t('vendorInt.pixelPathPre')}<a href="https://business.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{t('vendorInt.fbBusiness')}</a>{t('vendorInt.pixelPathPost')}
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
