// ترجمة نصوص أزرار الإعلانات — نصوص الإعلانات من الخادم بالعربية،
// والمفتاح يعرضها بالفرنسية عند اللغة الفرنسية (النص الجديد بلا مفتاح يظهر كما هو)
// التطبيع: إزالة التشكيل + توحيد الهمزات/الألف + فراغ واحد — فتتساوى «اشترِ/اشتري» و«الآن/الان»
const norm = (s: string) => s
  .replace(/[\u064B-\u0652\u0670]/g, '')      // التشكيل
  .replace(/[\u0622\u0623\u0625]/g, '\u0627') // آ أ إ → ا
  .replace(/\u0649/g, '\u064A')               // ى → ي
  .replace(/\u0629/g, '\u0647')               // ة → ه
  .replace(/\s+/g, ' ')
  .trim()

const AD_TEXT_KEYS: Record<string, string> = {
  // «اشترِ» بلا ياء (الكسرة مقامها) و«اشتري» بالياء — الصيغتان في الخادم والاستعمال
  [norm('اشتري الآن')]: 'buyNow',
  [norm('اشترِ الآن')]: 'buyNow',
  [norm('تصفح العروض')]: 'browseOffers',
}

export function adTextLabel(text: string | null | undefined, t: (k: string) => string): string {
  if (!text) return ''
  const key = AD_TEXT_KEYS[norm(text)]
  return key ? t(`ads.${key}`) : text
}
