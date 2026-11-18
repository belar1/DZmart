// ترجمة نصوص أزرار الإعلانات — نصوص الإعلانات من الخادم بالعربية،
// والمفتاح يعرضها بالفرنسية عند اللغة الفرنسية (النص الجديد بلا مفتاح يظهر كما هو)
const AD_TEXT_KEYS: Record<string, string> = {
  'اشتري الآن': 'buyNow',
  'تصفح العروض': 'browseOffers',
}

export function adTextLabel(text: string | null | undefined, t: (k: string) => string): string {
  if (!text) return ''
  const key = AD_TEXT_KEYS[text]
  return key ? t(`ads.${key}`) : text
}
