import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { adTextLabel } from '../../lib/ads'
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
  bg_color: string | null
  bg_image_url: string | null
  slide_seconds: number | null
}

const CTABtn = ({ ad, dark }: { ad: AdData; dark?: boolean }) => {
  const { t, i18n } = useTranslation()
  const isRtl = i18n.dir() === 'rtl'
  if (!ad.button_text || !ad.cta_url) return null
  return (
    <Link to={ad.cta_url}
      className={`inline-flex items-center gap-2 py-2.5 px-6 rounded-lg font-bold text-xs sm:text-sm transition-all duration-200 hover:-translate-y-0.5 shadow-md ${dark
        ? 'bg-gray-900 text-white hover:bg-gray-800 shadow-gray-900/20'
        : 'bg-primary text-white hover:bg-primary/90 shadow-primary/25'}`}>
      {adTextLabel(ad.button_text, t)} <span aria-hidden>{isRtl ? '←' : '→'}</span>
    </Link>
  )
}

/** بطاقة العد التنازلي — للإعلانات التي لها ends_at */
export function AdCountdownCard({ ad }: { ad: AdData }) {
  return (
    <div
      style={!ad.bg_image_url && ad.bg_color ? { backgroundColor: ad.bg_color } : undefined}
      className={`relative overflow-hidden rounded-2xl border border-gray-100 shadow-sm flex flex-col-reverse sm:block sm:min-h-[280px] lg:min-h-[340px] ${!ad.bg_image_url && !ad.bg_color ? 'bg-gradient-to-l from-primary/[0.07] via-primary/[0.04] to-gray-50' : ''}`}>
      {/* صورة الإعلان — مطلقة على أرضية البطاقة يساراً (مرآة المرجع)، خلف النص */}
      {ad.image_url && (
        <img src={ad.image_url} alt={ad.headline || ''}
          className="mx-auto sm:mx-0 sm:absolute sm:bottom-0 sm:end-3 lg:end-10 w-[150px] h-[185px] sm:w-[210px] sm:h-[260px] lg:w-[255px] lg:h-[315px] object-cover rounded-t-xl drop-shadow-2xl pointer-events-none select-none shrink-0" />
      )}

      {/* النص — عرض أقصى 422px، لا يمتد فوق الصورة */}
      <div className="relative max-w-[422px] w-full px-4 pb-4 sm:p-6 lg:p-8 text-center sm:text-start">
        {ad.subtitle && (
          <span className="block text-primary font-bold text-xs sm:text-sm mb-2.5">{ad.subtitle}</span>
        )}
        {ad.headline && (
          <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-gray-900 mb-2 leading-snug">
            {ad.headline}
          </h2>
        )}
        {ad.caption && (
          <p className="text-gray-500 text-sm md:text-base leading-relaxed line-clamp-2">{ad.caption}</p>
        )}

        <div className="flex justify-center sm:justify-start"><CountdownTimer target={ad.ends_at} /></div>

        <div className="mt-4 sm:mt-6 flex justify-center sm:justify-start">
          <CTABtn ad={ad} />
        </div>
      </div>
    </div>
  )
}

/** شريحة سلايدر الإعلانات — عمودان: نص يمين بعرض أقصى 394px + صورة ثابتة 320×400 يساراً */
export function AdSlide({ ad }: { ad: AdData }) {
  return (
    <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 sm:gap-3 py-4 sm:py-5">
      {/* النص — محصور، لا يمتد نحو الصورة */}
      <div className="w-full max-w-[394px] px-5 sm:pr-6 lg:pr-10">
        {ad.subtitle && (
          <span className="block text-primary font-bold text-xs mb-2">{ad.subtitle}</span>
        )}
        {ad.headline && (
          <h2 className="text-lg sm:text-xl lg:text-2xl font-extrabold text-gray-900 mb-2 leading-snug">
            {ad.headline}
          </h2>
        )}
        {ad.caption && (
          <p className="text-gray-500 text-xs sm:text-sm leading-relaxed line-clamp-2">{ad.caption}</p>
        )}
        <div className="mt-5">
          <CTABtn ad={ad} dark />
        </div>
      </div>

      {/* الصورة — أبعاد ثابتة كما في المرجع، تُعرض كما رُفعت */}
      {ad.image_url && (
        <div className="shrink-0">
          <img src={ad.image_url} alt={ad.headline || ''}
            className="w-[170px] h-[212px] sm:w-[210px] sm:h-[262px] lg:w-[240px] lg:h-[300px] object-cover rounded-xl shadow-lg shadow-gray-300/60 border border-gray-100" />
        </div>
      )}
    </div>
  )
}
