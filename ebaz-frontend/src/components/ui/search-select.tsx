import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapPin, ChevronDown, Search, Check } from 'lucide-react'

/**
 * قائمة منسدلة مخصصة — تفتح للأسفل دائماً، نص أسود واضح، مع بحث.
 * مشتركة بين صفحة المنتج وصفحة السلة — بنمط بطاقة الحقل الرمادية.
 */
export default function SearchSelect({
  value, onChange, options, placeholder, disabled, labelOf }: {
  value: string
  onChange: (v: string) => void
  options: string[]
  placeholder: string
  disabled?: boolean
  /** عرض بديل للقيمة (الفرنسية للولايات مثلاً) — القيمة المرسلة تبقى كما هي */
  labelOf?: (v: string) => string
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const show = (v: string) => (labelOf ? labelOf(v) : v)

  // البحث يشمل الاسم المعروض والأصلي معاً
  const q = query.toLowerCase()
  const filtered = options.filter(o =>
    o.toLowerCase().includes(q) || show(o).toLowerCase().includes(q))

  // إغلاق عند النقر خارج القائمة
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filtered = options.filter(o => o.toLowerCase().includes(query.toLowerCase()))

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => { setOpen(!open); setQuery('') }}
        className={`w-full rounded-xl pr-11 pl-10 py-3.5 text-sm transition flex items-center justify-between gap-2 text-right
          bg-gray-100/80 border border-transparent
          ${open ? 'border-primary ring-4 ring-primary/10 bg-white' : ''}
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-gray-300'}`}
      >
        <MapPin size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <span className={`truncate font-medium ${value ? 'text-gray-900' : 'text-gray-500'}`}>
          {value ? show(value) : placeholder}
        </span>
        <ChevronDown size={16} className={`text-gray-400 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && !disabled && (
        <div className="absolute top-full right-0 left-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-2xl z-50 overflow-hidden animate-in slide-in-from-top-1 duration-150">
          {/* بحث */}
          <div className="p-2 border-b border-gray-100 bg-gray-50/50">
            <div className="relative">
              <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('components.searchPh')}
                className="w-full pr-9 pl-3 py-2 text-sm text-gray-900 bg-white border border-gray-200 rounded-lg outline-none focus:border-primary placeholder:text-gray-400"
              />
            </div>
          </div>
          {/* الخيارات — تنسدل للأسفل بنص أسود */}
          <div className="max-h-56 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-4 py-4 text-sm text-gray-400 text-center">{t('components.noResults')}</div>
            ) : (
              filtered.map(o => (
                <button
                  key={o}
                  type="button"
                  onClick={() => { onChange(o); setOpen(false); setQuery('') }}
                  className={`w-full text-right px-4 py-2.5 text-sm font-medium transition flex items-center justify-between gap-2
                    ${o === value ? 'bg-primary/10 text-primary' : 'text-gray-900 hover:bg-gray-50'}`}
                >
                  <span className="truncate">{show(o)}</span>
                  {o === value && <Check size={15} className="shrink-0" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
