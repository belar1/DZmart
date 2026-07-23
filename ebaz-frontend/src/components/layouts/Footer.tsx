import { Link } from 'react-router-dom'
import { Store, Phone, Mail, MapPin, Facebook, Instagram, Twitter } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 pt-16 pb-8 border-t-4 border-primary" dir="rtl">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <Link to="/" className="flex items-center gap-2 text-white font-extrabold text-2xl mb-4">
              <Store size={28} className="text-primary" />
              <span>إيباز</span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed">
              المنصة الجزائرية الأولى للتجارة الإلكترونية متعددة البائعين. تسوق بأمان وادفع عند الاستلام.
            </p>
            <div className="flex items-center gap-3 mt-4">
              <a href="#" className="w-9 h-9 bg-gray-800 hover:bg-primary rounded-full flex items-center justify-center transition"><Facebook size={16} /></a>
              <a href="#" className="w-9 h-9 bg-gray-800 hover:bg-primary rounded-full flex items-center justify-center transition"><Instagram size={16} /></a>
              <a href="#" className="w-9 h-9 bg-gray-800 hover:bg-primary rounded-full flex items-center justify-center transition"><Twitter size={16} /></a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">روابط سريعة</h3>
            <ul className="space-y-2 text-sm">
              {[['الرئيسية', '/'], ['المنتجات', '/products'], ['عربة التسوق', '/cart'], ['طلباتي', '/orders']].map(([label, path]) => (
                <li key={label}><Link to={path} className="hover:text-primary transition">{label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Vendors */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">للبائعين</h3>
            <ul className="space-y-2 text-sm">
              {[['كن بائعاً', '/vendor/register'], ['تسجيل الدخول للبائعين', '/vendor/login'], ['لوحة التحكم', '/vendor/dashboard'], ['إدارة المنتجات', '/vendor/products']].map(([label, path]) => (
                <li key={label}><Link to={path} className="hover:text-primary transition">{label}</Link></li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-bold text-lg mb-4">تواصل معنا</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2"><Phone size={15} className="text-primary shrink-0" /> +213 55 000 0000</li>
              <li className="flex items-center gap-2"><Mail size={15} className="text-primary shrink-0" /> contact@ebaz.dz</li>
              <li className="flex items-center gap-2"><MapPin size={15} className="text-primary shrink-0" /> الجزائر العاصمة، الجزائر</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-8 text-center text-sm text-gray-500">
          <p>جميع الحقوق محفوظة &copy; {new Date().getFullYear()} منصة إيباز — الجزائر</p>
        </div>
      </div>
    </footer>
  )
}
