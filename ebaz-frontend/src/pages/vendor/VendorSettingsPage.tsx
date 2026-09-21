import { useState, useEffect, useRef } from 'react'
import { Store, Camera, Pencil, Check, X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import { useAuth } from '../../store/authStore'
import api from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { Button } from '../../components/ui/button'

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
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [savingField, setSavingField] = useState<string | null>(null)
  const [editField, setEditField] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    supplier_name: '', public_name: '', description: '', email: '', phone: '',
  })
  const backup = useRef<Record<string, string>>({})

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
    }).catch(() => {})
  }, [])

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
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="relative group">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                />
                <div className="w-32 h-32 bg-gradient-to-br from-primary/5 to-primary/3 rounded-2xl flex items-center justify-center text-primary border-2 border-dashed border-primary/20 overflow-hidden transition-all group-hover:border-primary/40 group-hover:scale-[1.02]">
                  <Store size={48} />
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-2 -right-2 bg-white shadow-xl border border-border p-2.5 rounded-full text-primary hover:scale-110 transition-all hover:bg-primary/5"
                >
                  <Camera size={18} />
                </button>
              </div>
              <div className="flex-1">
                <div className="font-semibold text-foreground text-lg">شعار المتجر</div>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">يفضل استخدام صورة مربعة بحجم 512x512 بكسل على الأقل. صيغ JPG أو PNG لجودة عالية.</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4"
                >
                  تغيير الصورة
                </Button>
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
    </VendorLayout>
  )
}