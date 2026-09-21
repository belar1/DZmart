import { useState, useEffect } from 'react'
import { Pencil, X, AlertCircle, CheckCircle, Loader2, Target, Info, Check } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Button } from '../../components/ui/button'

export default function VendorPixelSettingsPage() {
  const [pixelId, setPixelId] = useState<string>('')
  const [backupId, setBackupId] = useState<string>('')
  const [editMode, setEditMode] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  
  // حالة تفعيل البكسل
  const [isPixelEnabled, setIsPixelEnabled] = useState<boolean>(false)
  const isEnabled = isPixelEnabled && !!pixelId

  // جلب معرف البكسل الحالي من الخادم
  useEffect(() => {
    api.get('/vendor/shop/').then(res => {
      if (res.data.facebook_pixel_id) {
        setPixelId(res.data.facebook_pixel_id)
        setBackupId(res.data.facebook_pixel_id)
      }
      // جلب حالة تفعيل البكسل
      if (res.data.facebook_pixel_enabled !== undefined) {
        setIsPixelEnabled(res.data.facebook_pixel_enabled)
      } else {
        // إذا لم تكن الحالة محفوظة، نعتبرها مفعلة إذا كان هناك معرف
        setIsPixelEnabled(!!res.data.facebook_pixel_id)
      }
    }).catch(() => {})
  }, [])

  // التحقق من صحة معرف البكسل
  const isValidPixelId = (id: string) => {
    if (!id) return true
    return /^\d{15,16}$/.test(id)
  }

  // بدء التعديل
  const startEdit = () => {
    setBackupId(pixelId)
    setEditMode(true)
    setMessage(null)
  }

  // إلغاء التعديل
  const cancelEdit = () => {
    setPixelId(backupId)
    setEditMode(false)
    setMessage(null)
  }

  // تفعيل/إلغاء تفعيل البكسل
  const togglePixelEnabled = async () => {
    // إذا لم يكن هناك معرف بكسل، نطلب من المستخدم إدخاله أولاً
    if (!pixelId) {
      setMessage({ type: 'error', text: 'يرجى إدخال معرف البكسل أولاً قبل التفعيل' })
      // نفتح وضع التعديل تلقائياً
      setEditMode(true)
      return
    }

    const newEnabledState = !isPixelEnabled
    setIsPixelEnabled(newEnabledState)
    try {
      await api.patch('/vendor/shop/', { facebook_pixel_enabled: newEnabledState })
      setMessage({
        type: 'success',
        text: newEnabledState ? 'تم تفعيل البكسل بنجاح!' : 'تم إيقاف البكسل بنجاح!'
      })
    } catch (err) {
      setIsPixelEnabled(!newEnabledState)
      setMessage({ type: 'error', text: 'حدث خطأ أثناء تحديث الحالة' })
    }
  }

  // حفظ المعرف الجديد (بدون تفعيل تلقائي)
  const savePixelId = async () => {
    if (!isValidPixelId(pixelId)) {
      setMessage({ type: 'error', text: 'معرف البكسل غير صالح! يجب أن يكون مكوناً من 15 إلى 16 رقم فقط.' })
      return
    }

    setSaving(true)
    setMessage(null)
    try {
      // نحفظ المعرف فقط، ونحتفظ بحالة التفعيل كما هي
      await api.patch('/vendor/shop/', { facebook_pixel_id: pixelId })
      setBackupId(pixelId)
      setEditMode(false)
      setMessage({ type: 'success', text: 'تم حفظ معرف البكسل بنجاح! (التفعيل منفصل)' })
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setMessage({ type: 'error', text: msg || 'حدث خطأ أثناء حفظ المعرف، يرجى المحاولة مرة أخرى.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-3">
            <Target size={28} className="text-primary" />
            إعدادات فيسبوك بيكسل
          </h1>
          <p className="text-muted-foreground mt-2">قم بإدارة معرف البكسل الخاص بمتجرك لتتبع أداء إعلاناتك وتحويلاتك على فيسبوك</p>
        </div>

        {/* رسالة النجاح أو الخطأ */}
        {message && (
          <div className={`flex items-center gap-3 px-4 py-4 rounded-xl mb-6 text-sm border shadow-sm animate-in slide-in-from-top-2 duration-300 ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}>
            {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <span className="font-medium">{message.text}</span>
            <button
              onClick={() => setMessage(null)}
              className="mr-auto p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* بطاقة إدارة معرف البكسل */}
        <Card className="mb-6 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target size={20} className="text-primary" />
              معرف فيسبوك بيكسل
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="flex-1 w-full">
                  <Input
                    value={pixelId}
                    onChange={(e) => setPixelId(e.target.value)}
                    disabled={!editMode}
                    placeholder="أدخل معرف البكسل الخاص بك (مثال: 123456789012345)"
                    className={`text-lg font-mono ${!editMode ? 'bg-slate-50 dark:bg-slate-800/50' : ''} ${pixelId && !isValidPixelId(pixelId) ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                  />
                  {pixelId && !isValidPixelId(pixelId) && (
                    <p className="text-destructive text-sm mt-2 flex items-center gap-1">
                      <AlertCircle size={14} />
                      المعرف غير صالح، يجب أن يكون 15-16 رقم
                    </p>
                  )}
                </div>
                {!editMode ? (
                  <Button onClick={startEdit} className="w-full sm:w-auto">
                    <Pencil size={16} className="ml-2" />
                    تعديل
                  </Button>
                ) : (
                  <div className="flex gap-2 w-full sm:w-auto">
                    <Button variant="secondary" onClick={cancelEdit} className="flex-1 sm:flex-none">
                      <X size={16} className="ml-2" />
                      إلغاء
                    </Button>
                    <Button onClick={savePixelId} disabled={saving} className="flex-1 sm:flex-none">
                      {saving ? <Loader2 size={16} className="ml-2 animate-spin" /> : <Check size={16} className="ml-2" />}
                      {saving ? 'جاري الحفظ...' : 'حفظ'}
                    </Button>
                  </div>
                )}
              </div>

              {/* حالة التنشيط وزر التفعيل */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${backupId && isEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`}></div>
                  <span className="text-sm text-muted-foreground">
                    {backupId && isEnabled ? 'البكسل مفعل ويعمل بشكل صحيح' : 'البكسل غير مفعل'}
                  </span>
                </div>
                <Button
                  onClick={togglePixelEnabled}
                  variant="outline"
                  disabled={!pixelId}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    isEnabled
                      ? 'bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 border-red-200'
                      : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200'
                  } ${!pixelId ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isEnabled ? 'إيقاف التتبع' : 'تفعيل التتبع'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* بطاقة معلومات إرشادية */}
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Info size={20} className="text-primary" />
              دليل الاستخدام
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 text-sm text-muted-foreground">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <h3 className="font-semibold text-foreground mb-2">كيفية الحصول على معرف البكسل؟</h3>
                <ol className="list-decimal list-inside space-y-1">
                  <li>قم بتسجيل الدخول إلى <a href="https://business.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">مدير الأعمال فيسبوك</a></li>
                  <li>اذهب إلى قسم Events Manager</li>
                  <li>اختر البكسل الخاص بك من القائمة</li>
                  <li>انقر على "إعدادات" في القائمة الجانبية</li>
                  <li>ستجد المعرف في قسم "معرف البكسل" (Pixel ID)</li>
                </ol>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <h3 className="font-semibold text-foreground mb-2">ما الذي يتتبعه البكسل؟</h3>
                <ul className="list-disc list-inside space-y-1">
                  <li>زيارات العملاء {'إلى'} متجرك</li>
                  <li>عمليات البحث عن المنتجات</li>
                  <li>عرض المنتجات</li>
                  <li>{'إضافة'} المنتجات {'إلى'} السلة</li>
                  <li>إتمام عمليات الشراء الناجحة</li>
                </ul>
              </div>

              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-1">💡 نصيحة</h3>
                <p className="text-blue-700 dark:text-blue-400">استخدم البكسل لإنشاء جماهير مخصصة في فيسبوك وإعادة استهداف العملاء الذين زاروا متجرك دون إتمام الشراء، مما يزيد من معدلات التحويل بشكل كبير.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </VendorLayout>
  )
}