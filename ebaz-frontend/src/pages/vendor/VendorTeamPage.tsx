import { useEffect, useState } from 'react'
import { Users, UserPlus, Loader2, ShieldCheck, ShieldOff, PhoneCall, Crown, Trash2, CheckCircle } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'

interface TeamMember {
  id: number
  user_id: number
  username: string
  name: string
  role: 'orders' | 'full'
  is_active: boolean
  created_on: string
}

export default function VendorTeamPage() {
  const [team, setTeam] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'orders' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [roleMenuOpen, setRoleMenuOpen] = useState<number | null>(null)

  const load = () => {
    setLoading(true)
    api.get('/vendor/team/')
      .then(res => setTeam(Array.isArray(res.data) ? res.data : []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/vendor/team/create/', form)
      setForm({ name: '', username: '', password: '', role: 'orders' })
      setShowForm(false)
      load()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      setError(e.response?.data?.error || 'تعذر إنشاء الحساب')
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (id: number) => {
    await api.post(`/vendor/team/${id}/toggle/`).catch(() => {})
    load()
  }

  const setRole = async (id: number, role: 'orders' | 'full') => {
    await api.post(`/vendor/team/${id}/set-role/`, { role }).catch(() => {})
    load()
  }

  const deleteMember = async (m: TeamMember) => {
    if (!confirm(`حذف ${m.name} نهائياً مع حسابه؟ لا يمكن التراجع.`)) return
    try {
      await api.delete(`/vendor/team/${m.id}/delete/`)
      load()
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } }
      alert(e.response?.data?.error || 'تعذر الحذف')
    }
  }

  return (
    <VendorLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="text-primary" /> فريقي
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              مساعدون يعملون باسمك — يدخلون من نفس صفحة دخول البائع، وكل واحد يرى طلباته المسندة إليه فقط
            </p>
          </div>
          <Button onClick={() => setShowForm(!showForm)} className="gap-1.5">
            <UserPlus size={16} /> إضافة مساعد
          </Button>
        </div>

        {showForm && (
          <Card className="border-primary/30">
            <CardContent className="p-5">
              <form onSubmit={createStaff} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">اسم المساعد (يظهر في الطلبات)</label>
                    <Input required value={form.name}
                      onChange={e => setForm({ ...form, name: e.target.value })}
                      placeholder="مثال: أحمد" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">اسم المستخدم للدخول</label>
                    <Input required dir="ltr" className="text-left"
                      value={form.username}
                      onChange={e => setForm({ ...form, username: e.target.value.replace(/\s/g, '').toLowerCase() })}
                      placeholder="ahmed_staff" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">كلمة المرور</label>
                    <Input required type="text" dir="ltr" className="text-left"
                      value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      placeholder="6 أحرف على الأقل" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-1 block">الصلاحية</label>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant={form.role === 'orders' ? 'default' : 'outline'} className="flex-1 gap-1.5"
                        onClick={() => setForm({ ...form, role: 'orders' })}>
                        <PhoneCall size={14} /> طلبات فقط
                      </Button>
                      <Button type="button" size="sm" variant={form.role === 'full' ? 'default' : 'outline'} className="flex-1 gap-1.5"
                        onClick={() => setForm({ ...form, role: 'full' })}>
                        <Crown size={14} /> تحكم كامل
                      </Button>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5">
                      {form.role === 'orders'
                        ? 'يرى الطلبات المسندة إليه فقط — يتصل بالعملاء ويؤكد'
                        : 'يرى المتجر كله: المنتجات، المخزون، الطلبات'}
                    </p>
                  </div>
                </div>
                {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving} className="gap-1.5">
                    {saving ? <><Loader2 size={16} className="animate-spin" /> جارٍ الإنشاء…</> : 'إنشاء الحساب'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" size={32} /></div>
        ) : team.length === 0 ? (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={Users}
                title="لا يوجد مساعدون بعد"
                description="أضف مساعداً، عيّن له طلبات من صفحة الطلبات (أو قسمها تلقائياً)، وسيتصل بالعملاء ويؤكد الطلبات"
              />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {team.map(m => (
              <Card key={m.id} className={m.is_active ? '' : 'opacity-60'}>
                <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{m.name}</span>
                      <Badge variant={m.role === 'full' ? 'default' : 'secondary'}>
                        {m.role === 'full' ? 'تحكم كامل' : 'طلبات فقط'}
                      </Badge>
                      {!m.is_active && <Badge variant="destructive">معطل</Badge>}
                    </div>
                    <div className="text-xs text-slate-400 mt-1" dir="ltr">
                      {m.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {/* تبديل الصلاحية بالنقر على الشارة */}
                    <div className="relative">
                      <button
                      onClick={() => setRoleMenuOpen(roleMenuOpen === m.id ? null : m.id)}
                      title="تغيير الصلاحية"
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all cursor-pointer ${
                        roleMenuOpen === m.id
                          ? 'bg-primary/15 text-primary border-primary/40'
                          : m.role === 'full'
                            ? 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20'
                            : 'bg-emerald-500/10 text-emerald-600 border-emerald-300/40 hover:bg-emerald-500/20'
                      }`}>
                      {m.role === 'full' ? <><Crown size={12} /> تحكم كامل</> : <><PhoneCall size={12} /> طلبات فقط</>}
                      </button>
                    {roleMenuOpen === m.id && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setRoleMenuOpen(null)} />
                        <div className="absolute right-0 top-full mt-1 z-50 w-44 bg-[#1B2436] rounded-xl shadow-2xl shadow-black/60 ring-1 ring-white/15 py-1">
                          <p className="px-3 pt-1.5 pb-1 text-[10px] text-slate-400">اختر الصلاحية لـ {m.name}:</p>
                          {([
                            { role: 'orders' as const, label: 'طلبات فقط', icon: PhoneCall },
                            { role: 'full' as const, label: 'تحكم كامل', icon: Crown },
                          ]).map(({ role, label, icon: I }) => (
                            <button key={role}
                              onClick={() => { setRole(m.id, role); setRoleMenuOpen(null) }}
                              className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold transition ${m.role === role ? 'bg-primary/15 text-primary' : 'text-slate-200 hover:bg-white/10'}`}>
                              <span className="flex items-center gap-2"><I size={13} /> {label}</span>
                              {m.role === role && <CheckCircle size={13} />}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                    <Button
                      size="sm"
                      variant={m.is_active ? 'outline' : 'default'}
                      onClick={() => toggle(m.id)}
                      className={`gap-1.5 cursor-pointer ${!m.is_active ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500 hover:shadow-lg hover:shadow-emerald-500/40 hover:-translate-y-0.5 transition-all' : 'hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all'}`}
                    >
                      {m.is_active ? <><ShieldOff size={14} /> تعطيل</> : <><ShieldCheck size={14} /> تفعيل</>}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMember(m)}
                      className="h-8 w-8 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                      title="حذف نهائي"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card className="bg-slate-50 border-slate-200">
          <CardContent className="p-4 text-sm text-slate-600">
            <strong className="text-slate-800">كيف يعمل التقسيم؟</strong> من صفحة الطلبات: علّم الطلبات
            ثم اختر «عيّن المحدد لمساعد»، أو اضغط «قسّم تلقائياً» فيوزع كل طلبات «في الانتظار»
            غير المسندة بالتساوي على فريقك. المساعد يدخل من نفس صفحة دخول البائع ويرى طلباته فقط،
            ويؤكدها بعد الاتصال بالعميل — ويظهر التأكيد مع كل طلباتك المؤكدة.
          </CardContent>
        </Card>
      </div>
    </VendorLayout>
  )
}
