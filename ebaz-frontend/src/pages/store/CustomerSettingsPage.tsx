import { useState, useEffect, useRef } from 'react'
import { Pencil, Check, X, AlertCircle, CheckCircle, Loader2, MapPin, Lock, User as UserIcon } from 'lucide-react'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { Button } from '../../components/ui/button'

// حقول الإعدادات — كل حقل يُعدَّل وحده بأيقونة القلم
const FIELDS = [
  { key: 'first_name', label: 'الاسم', type: 'text', placeholder: 'اسمك الكامل' },
  { key: 'email', label: 'البريد الإلكتروني', type: 'email', placeholder: 'example@mail.com' },
  { key: 'phone', label: 'رقم الهاتف', type: 'tel', placeholder: '05XXXXXXXX' },
  { key: 'wilaya', label: 'الولاية', type: 'text', placeholder: 'مثلاً: سطيف' },
  { key: 'city', label: 'المدينة / البلدية', type: 'text', placeholder: 'مثلاً: العلمة' },
  { key: 'address', label: 'العنوان بالتفصيل', type: 'textarea', placeholder: 'رقم الشارع، الحي، المبنى...' },
] as const

export default function CustomerSettingsPage() {
  const { user, setUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [savingField, setSavingField] = useState<string | null>(null)
  const [editField, setEditField] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null)
  const [form, setForm] = useState<Record<string, string>>({
    first_name: '', email: '', phone: '', wilaya: '', city: '', address: '',
  })
  const backup = useRef<Record<string, string>>({})

  useEffect(() => {
    api.get('/auth/me/').then(res => {
      setForm({
        first_name: res.data.first_name || '',
        email: res.data.email || '',
        phone: res.data.phone || '',
        wilaya: res.data.wilaya || '',
        city: res.data.city || '',
        address: res.data.address || '',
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
      await api.patch('/auth/me/', { [key]: form[key] })
      backup.current[key] = form[key]
      // حدّث الجلسة كي يتغير الاسم في الترويسة فوراً
      if (user && (key === 'first_name' || key === 'email')) {
        setUser({ ...user, [key]: form[key] })
      }
      setEditField(null)
      setMessage({ type: 'success', text: 'تم الحفظ بنجاح' })
    } catch (err) {
      const msgs = (err as { response?: { data?: Record<string, string[]> } })?.response?.data
      const first = msgs ? Object.values(msgs)[0]?.[0] : null
      setMessage({ type: 'error', text: first || 'حدث خطأ أثناء الحفظ' })
    } finally {
      setSavingField(null)
    }
  }

  const displayName = user?.first_name || user?.username || 'المستخدم'

  return (
    <>
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-foreground">إعدادات الحساب</h1>
          <p className="text-muted-foreground mt-1">انقر على القلم بجانب أي حقل لتعديله</p>
        </div>

        {message && (
          <div className={`flex items-center gap-2 px-4 py-3 rounded-xl mb-6 text-sm border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-destructive/10 text-destructive border-destructive/20'
          }`}>
            {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
            <span className="font-medium">{message.text}</span>
            <button
              onClick={() => setMessage(null)}
              className="mr-auto p-1 rounded-full hover:bg-black/5 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* الملف الشخصي */}
        <Card className="mb-6 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex-row items-center gap-3 space-y-0 pb-4">
            <UserIcon size={20} className="text-primary" />
            <CardTitle className="text-lg">الملف الشخصي</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row items-center gap-6 pb-6 border-b border-border">
              <div className="relative group">
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" />
                <div className="w-24 h-24 bg-gradient-to-br from-primary/10 to-primary/5 text-primary rounded-3xl flex items-center justify-center text-3xl font-bold shadow-sm overflow-hidden transition-all group-hover:scale-[1.02]">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <button type="button" onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1 -left-1 bg-white shadow-lg border border-border p-2 rounded-full text-primary hover:scale-110 transition-all hover:bg-primary/5">
                  <Pencil size={14} />
                </button>
              </div>
              <div className="text-center md:text-right">
                <h3 className="text-xl font-bold text-foreground">{displayName}</h3>
                <p className="text-muted-foreground text-sm mt-0.5">{user?.username ? `@${user.username}` : ''}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {FIELDS.map(f => {
                const editing = editField === f.key
                const value = form[f.key] || ''
                return (
                  <div
                    key={f.key}
                    className={`border border-border/50 rounded-xl p-4 bg-muted/20 hover:bg-muted/40 transition-all duration-200 hover:border-border hover:shadow-sm ${
                      f.type === 'textarea' ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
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
                          rows={2}
                          value={form[f.key]}
                          onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                          placeholder={f.placeholder}
                          className="border-primary/40 focus-visible:ring-primary/30 bg-background resize-none"
                        />
                      ) : (
                        <Input
                          type={f.type}
                          autoFocus
                          value={form[f.key]}
                          onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                          onKeyDown={e => { if (e.key === 'Enter') saveField(f.key) }}
                          placeholder={f.placeholder}
                          className="border-primary/40 focus-visible:ring-primary/30 bg-background"
                        />
                      )
                    ) : (
                      <div className="text-sm text-foreground break-words py-1">
                        {value || <span className="text-muted-foreground/60 italic">غير محدد</span>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex items-center gap-2 mt-6 pt-4 border-t border-border text-xs text-muted-foreground">
              <MapPin size={14} /> عنوان التوصيل المحفوظ يُستخدم تلقائياً عند إتمام الطلبات
            </div>
          </CardContent>
        </Card>

        {/* Password */}
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Lock size={20} className="text-primary" /> تغيير كلمة المرور
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input type="password" placeholder="كلمة المرور الحالية" />
              <Input type="password" placeholder="كلمة المرور الجديدة" />
              <Button className="w-full">تحديث</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
