import { Link } from 'react-router-dom'
import { Phone, Mail, MapPin, Facebook, Instagram, Twitter } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="bg-gradient-to-b from-[#1B2436] to-[#0F1622] text-slate-300 pt-7 md:pt-14 pb-5 border-t border-white/10" dir="rtl">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-6 md:gap-10 mb-6 md:mb-10">
          {/* Brand — بعرض كامل على الهاتف */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Link to="/" className="flex items-center gap-2.5 text-white font-extrabold text-lg md:text-2xl">
                <img src="/dzorai.svg" alt="DZORAI" className="h-10 w-10 rounded-xl ring-1 ring-white/15" />
                <span>DZORAI</span>
              </Link>
              <div className="flex items-center gap-2 md:hidden">
                <a href="#" aria-label="فيسبوك" className="w-7 h-7 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Facebook size={13} /></a>
                <a href="#" aria-label="انستغرام" className="w-7 h-7 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Instagram size={13} /></a>
                <a href="#" aria-label="تويتر" className="w-7 h-7 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Twitter size={13} /></a>
              </div>
            </div>
            <p className="text-gray-400 text-xs md:text-sm leading-relaxed mt-2.5">
              المنصة الجزائرية الأولى للتجارة الإلكترونية متعددة البائعين. تسوق بأمان وادفع عند الاستلام.
            </p>
            <div className="hidden md:flex items-center gap-2.5 mt-4">
              <a href="#" aria-label="فيسبوك" className="w-8 h-8 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Facebook size={14} /></a>
              <a href="#" aria-label="انستغرام" className="w-8 h-8 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Instagram size={14} /></a>
              <a href="#" aria-label="تويتر" className="w-8 h-8 bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition"><Twitter size={14} /></a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-bold text-sm md:text-lg mb-2.5 md:mb-4">روابط سريعة</h3>
            <ul className="space-y-1 md:space-y-2 text-xs md:text-sm">
              {[['الرئيسية', '/'], ['المنتجات', '/products'], ['المتاجر', '/shops'], ['عربة التسوق', '/cart'], ['طلباتي', '/orders']].map(([label, path]) => (
                <li key={label}><Link to={path} className="hover:text-[#FFB25A] transition">{label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Vendors */}
          <div>
            <h3 className="text-white font-bold text-sm md:text-lg mb-2.5 md:mb-4">للبائعين</h3>
            <ul className="space-y-1 md:space-y-2 text-xs md:text-sm">
              {[['كن بائعاً', '/vendor/register'], ['دخول البائعين', '/vendor/login'], ['لوحة التحكم', '/vendor/dashboard'], ['إدارة المنتجات', '/vendor/products']].map(([label, path]) => (
                <li key={label}><Link to={path} className="hover:text-[#FFB25A] transition">{label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Contact — أفقي مدمج على الهاتف */}
          <div className="col-span-2 md:col-span-1">
            <h3 className="text-white font-bold text-sm md:text-lg mb-2.5 md:mb-4">تواصل معنا</h3>
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs md:text-sm md:flex-col md:gap-0 md:space-y-3">
              <li className="flex items-center gap-1.5"><Phone size={13} className="text-[#FFB25A] shrink-0" /> +213 55 000 0000</li>
              <li className="flex items-center gap-1.5"><Mail size={13} className="text-[#FFB25A] shrink-0" /> contact@ebaz.dz</li>
              <li className="flex items-center gap-1.5"><MapPin size={13} className="text-[#FFB25A] shrink-0" /> الجزائر العاصمة، الجزائر</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4 text-center text-[11px] md:text-sm text-slate-500">
          <p>جميع الحقوق محفوظة &copy; {new Date().getFullYear()} <span className="text-[#FFB25A] font-bold">DZORAI</span> — الجزائر</p>
        </div>
      </div>
    </footer>
  )
}
