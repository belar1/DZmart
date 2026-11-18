// ترجمة نصوص أزرار الإعلانات — نصوص الإعلانات من الخادم بالعربية،
// والمفتاح يعرضها بالفرنسية عند اللغة الفرنسية (النص الجديد بلا مفتاح يظهر كما هو)
// المطابقة تتجاهل التشكيل (اشترِ/اشتري متكافئتان) والفراغات الطرفية
const strip = (s: string) => s.replace(/[\u064B-\u0652\u0670]/g, '').trim()

const AD_TEXT_KEYS: Record<string, string> = {
  [strip('اشتري الآن')]: 'buyNow',
  [strip('تصفح العروض')]: 'browseOffers',
}

export function adTextLabel(text: string | null | undefined, t: (k: string) => string): string {
  if (!text) return ''
  const key = AD_TEXT_KEYS[strip(text)]
  return key ? t(`ads.${key}`) : text
}
