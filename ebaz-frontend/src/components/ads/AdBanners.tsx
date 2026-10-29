import { Link } from 'react-router-dom'
import CountdownTimer from './CountdownTimer'

/**
 * بطاقة العد التنازلي — نفس تشريح المساحة المرجعي:
 * 3 طبقات (خلفية زخرفية ← صورة مطلقة على أرضية البطاقة ← نص بعرض أقصى 422px)
 * النص يمين (RTL) والصورة مرساة أرضية البطاقة يساراً.
 */
export interface AdData {
  id: number
  headline: string
  subtitle: string
  caption: string
  image_url: string
  button_text: string
  cta_url: string | null
  ends_at: string | null
}

const CTABtn = ({ ad, dark }: { ad: AdData; dark?: boolean }) => {
  if (!ad.button_text || !ad.cta_url) return null
  return (
    <Link to={ad.cta_url}
      className={`inline-flex items-center gap-2 py-3.5 px-8 rounded-xl font-extrabold text-sm sm:text-base transition-all duration-200 hover:-translate-y-0.5 shadow-lg ${dark
        ? 'bg-gray-900 text-white hover:bg-gray-800 shadow-gray-900/20'
        : 'bg-primary text-white hover:bg-primary/90 shadow-primary/25'}`}>
      {ad.button_text} <span aria-hidden>←</span>
    </Link>
  )
}

/** بطاقة العد التنازلي — للإعلانات التي لها ends_at */
export function AdCountdownCard({ ad }: { ad: AdData }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-primary/[0.07] via-primary/[0.04] to-gray-50 border border-gray-100 shadow-sm p-6 sm:p-10 lg:p-12 min-h-[300px]">
      {/* صورة الإعلان — مطلقة على أرضية البطاقة يساراً (مرآة المرجع)، خلف النص */}
      {ad.image_url && (
        <img src={ad.image_url} alt={ad.headline || ''}
          className="absolute bottom-0 left-2 lg:left-12 h-[72%] w-auto max-w-[42%] object-contain object-bottom drop-shadow-xl pointer-events-none select-none" />
      )}

      {/* النص — عرض أقصى 422px، لا يمتد فوق الصورة */}
      <div className="relative max-w-[422px]">
        {ad.subtitle && (
          <span className="block text-primary font-bold text-sm mb-2.5">{ad.subtitle}</span>
        )}
        {ad.headline && (
          <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-2.5 leading-snug">
            {ad.headline}
          </h2>
        )}
        {ad.caption && (
          <p className="text-gray-500 text-sm md:text-base leading-relaxed line-clamp-2">{ad.caption}</p>
        )}

        <CountdownTimer target={ad.ends_at} />

        <div className="mt-6">
          <CTABtn ad={ad} />
        </div>
      </div>
    </div>
  )
}

/** شريحة سلايدر الإعلانات — عمودان: نص يمين بعرض أقصى 394px + صورة ثابتة 320×400 يساراً */
export function AdSlide({ ad }: { ad: AdData }) {
  return (
    <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-6 sm:gap-4 py-6 sm:py-8">
      {/* النص — محصور، لا يمتد نحو الصورة */}
      <div className="w-full max-w-[394px] px-5 sm:pr-6 lg:pr-10">
        {ad.subtitle && (
          <span className="block text-primary font-bold text-sm mb-3">{ad.subtitle}</span>
        )}
        {ad.headline && (
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 mb-3 leading-snug">
            {ad.headline}
          </h2>
        )}
        {ad.caption && (
          <p className="text-gray-500 text-sm sm:text-base leading-relaxed line-clamp-3">{ad.caption}</p>
        )}
        <div className="mt-8">
          <CTABtn ad={ad} dark />
        </div>
      </div>

      {/* الصورة — أبعاد ثابتة كما في المرجع، تُعرض كما رُفعت */}
      {ad.image_url && (
        <div className="shrink-0">
          <img src={ad.image_url} alt={ad.headline || ''}
            className="w-[220px] h-[275px] sm:w-[260px] sm:h-[325px] lg:w-[300px] lg:h-[375px] object-cover rounded-2xl shadow-xl shadow-gray-300/60 border border-gray-100" />
        </div>
      )}
    </div>
  )
}
