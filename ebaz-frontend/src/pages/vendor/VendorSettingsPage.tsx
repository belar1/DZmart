import { useState, useEffect, useRef } from 'react'
import { Store, Camera, Pencil, Check, X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { Button } from '../../components/ui/button'
import { ImageCropDialog, type PendingCrop } from '../../components/ui/image-crop-dialog'

// حقول الإعدادات — كل حقل يُعدَّل وحده بأيقونة القلم
const FIELDS = [
  { key: 'supplier_name', label: 'اسم البائع', type: 'text', placeholder: 'مثلاً: متجر الحر', hint: 'اسمك في سجلات المنصة — يتحدث تلقائياً في صفحات الإدارة.' },
  { key: 'public_name', label: 'الاسم العلني للمتجر', type: 'text', placeholder: 'مثلاً: متجر التقنية الحديثة', hint: 'هذا هو الاسم الذي سيظهر للعملاء في واجهة المتجر.' },
  { key: 'description', label: 'وصف المتجر', type: 'textarea', placeholder: 'اكتب نبذة عن متجرك وما تقدمه للعملاء...', hint: '' },
  { key: 'email', label: 'البريد الإلكتروني للتواصل', type: 'email', placeholder: 'store@example.com', hint: '' },
  { key: 'phone', label: 'رقم هاتف المتجر', type: 'tel', placeholder: '05XXXXXXXX', hint: '' },
] as const

export default function VendorSettingsPage() {
  const { user, setUser } = useAuth()
  const [savingField, setSavingField] = useState<string | null>(null)
  const [editField, setEditField] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    supplier_name: '', public_name: '', description: '', email: '', phone: '',
  })
  const backup = useRef<Record<string, string>>({})
  const logoInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const [identity, setIdentity] = useState({ logo_url: '', cover_image_url: '' })
  const [uploading, setUploading] = useState<'logo' | 'cover_image' | null>(null)
  // نافذة القص: الاختيار يفتحها، والتأكيد يرفع المقطوع
  const [pendingCrop, setPendingCrop] = useState<PendingCrop | null>(null)

  const openCrop = (kind: 'logo' | 'cover_image', file: File) => {
    setPendingCrop({
      kind,
      src: URL.createObjectURL(file),
      aspect: kind === 'logo' ? 1 : 3,
      shape: kind === 'logo' ? 'circle' : 'rect',
      title: kind === 'logo' ? 'تحديد الشعار' : 'تحديد الغلاف',
    })
  }

  const confirmCrop = async (kind: 'logo' | 'cover_image', blob: Blob) => {
    const file = new File([blob], kind === 'logo' ? 'logo.png' : 'cover.jpg', { type: blob.type })
    setPendingCrop(null)
    await uploadIdentity(kind, file)
  }

  useEffect(() => {
    api.get('/vendor/shop/').then(res => {
      if (user && user.shop_id !== res.data.id) {
        setUser({ ...user, shop_id: res.data.id })
      }
      setForm({
        supplier_name: res.data.supplier_name || '',
        public_name: res.data.public_name || '',
        description: res.data.description || '',
        email: res.data.email || '',
        phone: res.data.phone || '',
      })
      setIdentity({
        logo_url: res.data.logo_url || '',
        cover_image_url: res.data.cover_image_url || '',
      })
    }).catch(() => {})
  }, [])

  // رفع الشعار أو الغلاف — multipart ثم تحديث المعاينة من رد الخادم
  const uploadIdentity = async (kind: 'logo' | 'cover_image', file: File) => {
    setUploading(kind)
    setMessage(null)
    try {
      const fd = new FormData()
      fd.append(kind, file)
      const res = await api.patch('/vendor/shop/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      setIdentity({
        logo_url: res.data.logo_url || '',
        cover_image_url: res.data.cover_image_url || '',
      })
      setMessage({ type: 'success', text: kind === 'logo' ? 'تم تحديث الشعار — يظهر الآن في رأس صفحة متجرك' : 'تم تحديث الغلاف — يظهر الآن أعلى صفحة متجرك' })
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setMessage({ type: 'error', text: msg || 'تعذر رفع الصورة — حاول مجدداً' })
    } finally {
      setUploading(null)
    }
  }

  const startEdit = (key: string) => {
    backup.current[key] = form[key] || ''
    setEditField(key)
  }

  const cancelEdit = (key: string) => {
    setForm(prev => ({ ...prev, [key]: backup.current[key] ?? prev[key] }))
    setEditField(null)
  }

  const saveField = async (key: string) => {
    setSavingField(key)
    setMessage(null)
    try {
      await api.patch('/vendor/shop/', { [key]: form[key] })
      backup.current[key] = form[key]
      if (key === 'supplier_name' && user) {
        setUser({ ...user, supplier_name: form[key] })
      }
      setEditField(null)
      setMessage({ type: 'success', text: 'تم الحفظ بنجاح' })
    } catch (err) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      setMessage({ type: 'error', text: msg || 'حدث خطأ أثناء الحفظ' })
    } finally {
      setSavingField(null)
    }
  }

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-foreground">إعدادات المتجر</h1>
          <p className="text-muted-foreground mt-1">انقر على القلم بجانب أي حقل لتعديله</p>
        </div>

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

        {/* الهوية البصرية */}
        <Card className="mb-6 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Camera size={20} className="text-primary" /> الهوية البصرية
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* الشعار — دائري كما يظهر في رأس صفحة المتجر */}
              <div className="flex flex-col items-center text-center gap-3">
                <div className="relative group">
                  <input type="file" className="hidden" accept="image/*" ref={logoInputRef}
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file) openCrop('logo', file)
                      e.target.value = ''   // يسمح بإعادة اختيار نفس الملف لاحقاً
                    }} />
                  <div className="w-28 h-28 rounded-full overflow-hidden bg-primary/5 border-2 border-dashed border-primary/20 flex items-center justify-center text-primary transition-all group-hover:border-primary/40">
                    {uploading === 'logo'
                      ? <Loader2 size={30} className="animate-spin" />
                      : identity.logo_url
                        ? <img src={identity.logo_url} alt="الشعار" className="w-full h-full object-cover" />
                        : <Store size={42} />}
                  </div>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 bg-white shadow-lg border border-border p-2 rounded-full text-primary hover:scale-110 transition-all"
                  >
                    <Camera size={15} />
                  </button>
                </div>
                <div>
                  <div className="font-bold text-foreground text-sm">شعار المتجر</div>
                  <p className="text-xs text-muted-foreground mt-1">دائري — مربع 512×512 على الأقل</p>
                </div>
              </div>

              {/* الغلاف — الصورة العريضة أعلى صفحة المتجر */}
              <div className="flex flex-col items-center text-center gap-3">
                <div className="relative group w-full">
                  <input type="file" className="hidden" accept="image/*" ref={coverInputRef}
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file) openCrop('cover_image', file)
                      e.target.value = ''   // يسمح بإعادة اختيار نفس الملف لاحقاً
                    }} />
                  <div className="w-full h-28 rounded-xl overflow-hidden bg-gradient-to-l from-blue-900 via-slate-800 to-blue-950 border-2 border-dashed border-primary/20 flex items-center justify-center text-white/60 transition-all group-hover:border-primary/40">
                    {uploading === 'cover_image'
                      ? <Loader2 size={28} className="animate-spin" />
                      : identity.cover_image_url
                        ? <img src={identity.cover_image_url} alt="الغلاف" className="w-full h-full object-cover" />
                        : <Camera size={34} />}
                  </div>
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 bg-white shadow-lg border border-border p-2 rounded-full text-primary hover:scale-110 transition-all"
                  >
                    <Camera size={15} />
                  </button>
                </div>
                <div>
                  <div className="font-bold text-foreground text-sm">صورة الغلاف</div>
                  <p className="text-xs text-muted-foreground mt-1">الخلفية العريضة — عريضة 1200×400 على الأقل</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* معلومات المتجر — كل حقل بقلم تعديل مستقل */}
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Store size={20} className="text-primary" /> معلومات المتجر
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {FIELDS.map(f => {
                const editing = editField === f.key
                const value = form[f.key] || ''
                return (
                  <div
                    key={f.key}
                    id={undefined}
                    className={`border border-border/50 rounded-xl p-5 bg-muted/20 hover:bg-muted/40 transition-all duration-200 hover:border-border hover:shadow-sm ${
                      f.type === 'textarea' ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="text-sm font-medium text-muted-foreground">{f.label}</div>
                      <div className="flex items-center gap-1.5">
                        {editing ? (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => saveField(f.key)}
                              disabled={savingField === f.key}
                              title="حفظ"
                              className="h-8 w-8 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 transition-all"
                            >
                              {savingField === f.key ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => cancelEdit(f.key)}
                              title="إلغاء"
                              className="h-8 w-8 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all"
                            >
                              <X size={15} />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => startEdit(f.key)}
                            title="تعديل"
                            className="h-8 w-8 text-primary hover:bg-primary/10 hover:text-primary transition-all"
                          >
                            <Pencil size={15} />
                          </Button>
                        )}
                      </div>
                    </div>

                    {editing ? (
                      f.type === 'textarea' ? (
                        <Textarea
                          autoFocus
                          rows={3}
                          value={form[f.key]}
                          onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                          placeholder={f.placeholder}
                          className="border-primary/40 focus-visible:ring-primary/30 bg-background mt-1 resize-none"
                        />
                      ) : (
                        <Input
                          type={f.type}
                          autoFocus
                          value={form[f.key]}
                          onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                          onKeyDown={e => { if (e.key === 'Enter') saveField(f.key) }}
                          placeholder={f.placeholder}
                          className="border-primary/40 focus-visible:ring-primary/30 bg-background mt-1 h-10"
                        />
                      )
                    ) : (
                      <div className="text-base text-foreground whitespace-pre-wrap break-words mt-1 py-2">
                        {value || <span className="text-muted-foreground/60 italic">غير محدد</span>}
                      </div>
                    )}
                    {f.hint && <div className="text-xs text-muted-foreground mt-2 leading-relaxed">{f.hint}</div>}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>
      {/* نافذة قص الصور — بنمط فيسبوك: سحب + تكبير ثم تأكيد */}
      <ImageCropDialog
        pending={pendingCrop}
        onConfirm={confirmCrop}
        onCancel={() => setPendingCrop(null)}
      />
    </VendorLayout>
  )
}