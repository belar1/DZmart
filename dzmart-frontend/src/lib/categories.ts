// ترجمة الفئات — الفئة من الخادم باسمها العربي، والمفتاح يترجمها حسب اللغة
// الفئات الجديدة من الإدارة بلا مفتاح تظهر باسمها الأصلي (سلوك آمن)
const CAT_KEYS: Record<string, string> = {
  'أزياء': 'fashion',
  'ألعاب أطفال': 'kidsToys',
  'إلكترونيات': 'electronics',
  'رياضة': 'sports',
  'صحة وجمال': 'healthBeauty',
  'منزل وديكور': 'homeDecor',
}

export function categoryLabel(name: string | null | undefined, t: (k: string) => string): string {
  if (!name) return ''
  const key = CAT_KEYS[name]
  return key ? t(`cats.${key}`) : name
}
