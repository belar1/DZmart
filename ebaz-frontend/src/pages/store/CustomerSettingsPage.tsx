import { useState, useRef } from 'react'
import { User, Mail, Phone, MapPin, Lock, Save, Camera } from 'lucide-react'
import UserLayout from '../../components/layouts/UserLayout'
import { useAuth } from '../../store/authStore'

export default function CustomerSettingsPage() {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    name: user?.username || '',
    email: user?.email || '',
    phone: '',
    address: '',
    city: '',
  })

  return (
    <UserLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-gray-900">إعدادات الحساب</h1>
        <p className="text-gray-500 mt-1">أدر بياناتك الشخصية وعناوين التوصيل الخاصة بك</p>
      </div>

      <div className="space-y-6">
        {/* Profile Info */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
          <div className="flex flex-col md:flex-row items-center gap-8 mb-8 pb-8 border-b border-gray-50">
            <div className="relative group">
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" />
              <div className="w-24 h-24 bg-primary text-white rounded-3xl flex items-center justify-center text-3xl font-bold shadow-xl overflow-hidden">
                {form.name[0]?.toUpperCase()}
              </div>
              <button type="button" onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-2 -right-2 bg-white border border-gray-100 shadow-lg p-2 rounded-xl text-primary hover:scale-110 transition">
                <Camera size={18} />
              </button>
            </div>
            <div className="text-center md:text-right">
              <h3 className="text-xl font-bold text-gray-900 mb-1">{form.name}</h3>
              <p className="text-sm text-gray-400">عضو منذ مايو 2024</p>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-2 text-xs font-bold text-primary hover:underline">تغيير الصورة الشخصية</button>
            </div>
          </div>

          <form className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">الاسم الكامل</label>
              <div className="relative">
                <User size={18} className="absolute right-4 top-3.5 text-gray-400" />
                <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  className="w-full pr-11 pl-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">البريد الإلكتروني</label>
              <div className="relative">
                <Mail size={18} className="absolute right-4 top-3.5 text-gray-400" />
                <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
                  className="w-full pr-11 pl-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">رقم الهاتف</label>
              <div className="relative">
                <Phone size={18} className="absolute right-4 top-3.5 text-gray-400" />
                <input type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
                  className="w-full pr-11 pl-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" placeholder="0XXXXXXXXX" />
              </div>
            </div>

            <div className="md:col-span-2 pt-4">
              <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><MapPin size={18} className="text-primary" /> عنوان التوصيل الافتراضي</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input placeholder="الولاية / المدينة" value={form.city} onChange={e => setForm({...form, city: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
                <input placeholder="العنوان بالتفصيل" value={form.address} onChange={e => setForm({...form, address: e.target.value})}
                  className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
              </div>
            </div>

            <div className="md:col-span-2 flex justify-end pt-6">
              <button type="button" className="flex items-center gap-2 bg-primary text-white px-8 py-3 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition">
                <Save size={18} /> حفظ التغييرات
              </button>
            </div>
          </form>
        </div>

        {/* Password */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
          <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2"><Lock size={20} className="text-primary" /> تغيير كلمة المرور</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="password" placeholder="كلمة المرور الحالية" className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
            <input type="password" placeholder="كلمة المرور الجديدة" className="w-full px-4 py-3 bg-gray-50 border border-transparent rounded-2xl outline-none focus:bg-white focus:border-primary transition text-sm" />
            <button className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-gray-800 transition">تحديث</button>
          </div>
        </div>
      </div>
    </UserLayout>
  )
}
