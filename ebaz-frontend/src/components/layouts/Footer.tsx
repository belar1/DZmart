import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Phone, Mail, MapPin, Facebook, Instagram, Music2, MessageCircle } from 'lucide-react'
import api from '../../lib/api'

interface SiteConfig {
  facebook_url: string
  instagram_url: string
  tiktok_url: string
  whatsapp_number: string
  phone: string
  email: string
  address: string
}

/** الفوتر الديناميكي — يقرأ إعدادات الموقع من الإدارة؛ الحقل الفارغ أيقونته/سطره يختفيان */
export default function Footer() {
  const [cfg, setCfg] = useState<SiteConfig | null>(null)

  useEffect(() => {
    api.get('/site-config/').then(res => setCfg(res.data)).catch(() => {})
  }, [])

  const socials = cfg ? [
    { url: cfg.facebook_url, label: 'فيسبوك', Icon: Facebook },
    { url: cfg.instagram_url, label: 'انستغرام', Icon: Instagram },
    { url: cfg.tiktok_url, label: 'تيك توك', Icon: Music2 },
    { url: cfg.whatsapp_number ? `https://wa.me/${cfg.whatsapp_number}` : '', label: 'واتساب', Icon: MessageCircle },
  ].filter(s => s.url) : []

  const hasContact = cfg && (cfg.phone || cfg.email || cfg.address)

  const SocialRow = ({ size }: { size: number }) => (
    socials.length > 0 && (
      <div className="flex items-center gap-2.5">
        {socials.map(({ url, label, Icon }) => (
          <a
            key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}
            className={`w-${size} h-${size} bg-white/[0.07] ring-1 ring-white/10 hover:bg-[#FF5E00] hover:ring-[#FF5E00] rounded-full flex items-center justify-center transition`}
          >
            <Icon size={size === 8 ? 14 : 13} />
          </a>
        ))}
      </div>
    )
  )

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
                <SocialRow size={7} />
              </div>
            </div>
            <p className="text-gray-400 text-xs md:text-sm leading-relaxed mt-2.5">
              المنصة الجزائرية الأولى للتجارة الإلكترونية متعددة البائعين. تسوق بأمان وادفع عند الاستلام.
            </p>
            <div className="hidden md:flex items-center gap-2.5 mt-4">
              <SocialRow size={8} />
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

          {/* Contact — يظهر فقط إن أدخلت الإدارة معلومة واحدة على الأقل */}
          {hasContact && (
            <div className="col-span-2 md:col-span-1">
              <h3 className="text-white font-bold text-sm md:text-lg mb-2.5 md:mb-4">تواصل معنا</h3>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs md:text-sm md:flex-col md:gap-0 md:space-y-3">
                {cfg?.phone && <li className="flex items-center gap-1.5"><Phone size={13} className="text-[#FFB25A] shrink-0" /> {cfg.phone}</li>}
                {cfg?.email && <li className="flex items-center gap-1.5"><Mail size={13} className="text-[#FFB25A] shrink-0" /> {cfg.email}</li>}
                {cfg?.address && <li className="flex items-center gap-1.5"><MapPin size={13} className="text-[#FFB25A] shrink-0" /> {cfg.address}</li>}
              </ul>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 pt-4 text-center text-[11px] md:text-sm text-slate-500">
          <p>جميع الحقوق محفوظة &copy; {new Date().getFullYear()} <span className="text-[#FFB25A] font-bold">DZORAI</span> — الجزائر</p>
        </div>
      </div>
    </footer>
  )
}
