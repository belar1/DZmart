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
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 text-green-600 border-green-200'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            {message.text}
            <button
              onClick={() => setMessage(null)}
              className="mr-auto text-muted-foreground hover:text-foreground"
            >
              ✕
            </button>
          </div>
        )}

        {/* الهوية البصرية */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Camera size={20} className="text-primary" /> الهوية البصرية
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-8">
              <div className="relative group">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                />
                <div className="w-32 h-32 bg-primary/5 rounded-3xl flex items-center justify-center text-primary border-2 border-dashed border-primary/20 overflow-hidden">
                  <Store size={48} />
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-2 -right-2 bg-white shadow-lg border border-gray-100 p-2 rounded-full text-primary hover:scale-110 transition"
                >
                  <Camera size={18} />
                </button>
              </div>
              <div className="flex-1">
                <div className="font-bold text-foreground">شعار المتجر</div>
                <p className="text-xs text-muted-foreground mt-1">يفضل استخدام صورة مربعة بحجم 512x512 بكسل على الأقل. صيغ JPG أو PNG.</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 text-sm font-bold text-primary hover:underline"
                >
                  تغيير الصورة
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* معلومات المتجر — كل حقل بقلم تعديل مستقل */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Store size={20} className="text-primary" /> معلومات المتجر
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {FIELDS.map(f => {
                const editing = editField === f.key
                const value = form[f.key] || ''
                return (
                  <div
                    key={f.key}
                    className={`border border-border rounded-xl p-4 bg-muted/30 transition-colors hover:bg-muted/50 ${
                      f.type === 'textarea' ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="text-xs text-muted-foreground">{f.label}</div>
                      <div className="flex items-center gap-1">
                        {editing ? (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => saveField(f.key)}
                              disabled={savingField === f.key}
                              title="حفظ"
                              className="h-8 w-8 bg-green-50 text-green-600 hover:bg-green-100 hover:text-green-700"
                            >
                              {savingField === f.key ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => cancelEdit(f.key)}
                              title="إلغاء"
                              className="h-8 w-8 bg-secondary text-secondary-foreground hover:bg-secondary/80"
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
                            className="h-8 w-8 text-primary hover:bg-primary/10 hover:text-primary"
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
                          className="border-primary/40 focus-visible:ring-primary/20 bg-background"
                        />
                      ) : (
                        <Input
                          type={f.type}
                          autoFocus
                          value={form[f.key]}
                          onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                          onKeyDown={e => { if (e.key === 'Enter') saveField(f.key) }}
                          placeholder={f.placeholder}
                          className="border-primary/40 focus-visible:ring-primary/20 bg-background"
                        />
                      )
                    ) : (
                      <div className="text-sm text-foreground whitespace-pre-wrap break-words">
                        {value || <span className="text-muted-foreground/50">غير محدد</span>}
                      </div>
                    )}
                    {f.hint && <div className="text-[10px] text-muted-foreground mt-1.5">{f.hint}</div>}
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
