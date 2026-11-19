import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from './api'

// مرجع الجغرافيا من الخادم (جسر الشركات) — الولايات والبلديات بالعربية والفرنسية
// القيم في النماذج تبقى بالعربية كما هي — الفرنسية للعرض فقط عندما تكون اللغة فرنسية
export interface GeoWilaya {
  code: number
  name_ar: string
  name_fr: string
  communes: { name_ar: string; name_fr: string }[]
}

let cache: GeoWilaya[] | null = null
let fetching: Promise<GeoWilaya[]> | null = null

export function fetchGeoReference(): Promise<GeoWilaya[]> {
  if (cache) return Promise.resolve(cache)
  if (!fetching) {
    const p: Promise<GeoWilaya[]> = api
      .get('/geo/reference/')
      .then(res => {
        cache = res.data as GeoWilaya[]
        return cache
      })
      .catch(() => {
        fetching = null
        return [] as GeoWilaya[]
      })
    fetching = p
  }
  return fetching
}

/** خريطة اسم عربي → اسم فرنسي (للولايات بصيغة "01 - أدرار" وللبلديات بالاسم المجرد) */
function buildFrMap(list: GeoWilaya[]): Record<string, string> {
  const m: Record<string, string> = {}
  for (const w of list) {
    const code = String(w.code).padStart(2, '0')
    m[`${code} - ${w.name_ar}`] = `${code} - ${w.name_fr}`
    m[w.name_ar] = w.name_fr
    for (const c of w.communes) m[c.name_ar] = c.name_fr
  }
  return m
}

/**
 * خطاف يرجع دالة عرض: تحول الاسم العربي للفرنسي عندما تكون اللغة فرنسية،
 * ويعيد الاسم كما هو عربياً أو عند غياب المفتاح (بلدية غير متزامنة مثلاً)
 */
export function useGeoLabel(): (nameAr: string) => string {
  const { i18n } = useTranslation()
  const [frMap, setFrMap] = useState<Record<string, string>>({})

  useEffect(() => {
    let alive = true
    fetchGeoReference().then(list => {
      if (!alive) return
      setFrMap(buildFrMap(list))
    })
    return () => { alive = false }
  }, [])

  const isFr = i18n.language === 'fr'
  return (nameAr: string) => (isFr && frMap[nameAr]) || nameAr
}
