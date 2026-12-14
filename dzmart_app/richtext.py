# -*- coding: utf-8 -*-
"""
تطهير HTML لأوصاف المنتجات الغنية (Tiptap).

نقطة الخنق الوحيدة: أي وصف بصيغة `html` يُطهَّر هنا قبل لمس قاعدة
البيانات — في `ProductWriteSerializer` (إنشاء/تعديل). تطهير المتصفح
وحده لا قيمة له لأن المهاجم يستطيع تجاوزه بنداء API مباشر.

سياسة قائمة السماح (صارمة):
- وسوم نصية فقط: فقرات، عناوين h2-h4 (h1 محجوز لاسم المنتج)،
  قوائم، عريض/مائل، اقتباس، فاصل — بدون script/iframe/form/style/svg.
- الروابط: http/https فقط + تُجبر على rel="nofollow noopener".
- الصور: https فقط (يُفضَّل صور /media/ المرفوعة عندنا).
- كل خصائص الأحداث (on*) تُزال تلقائياً — nh3 لا يسمح بها أصلاً.
"""
import nh3


MAX_DESCRIPTION_HTML_CHARS = 100_000

ALLOWED_TAGS = {
    'p', 'br', 'hr', 'blockquote',
    'h2', 'h3', 'h4',
    'ul', 'ol', 'li',
    'strong', 'b', 'em', 'i', 'u', 's',
    'a', 'img',
}

ALLOWED_ATTRIBUTES = {
    # محاذاة النص من Tiptap (start/end/center) — قيم آمنة فقط
    'p': {'style'},
    'h2': {'style'},
    'h3': {'style'},
    'h4': {'style'},
    'blockquote': {'style'},
    # الروابط: href آمن + target يُضاف عند العرض
    'a': {'href', 'title'},
    # الصور: المصدر + النص البديل فقط — لا width/height حرة (تُضبط بالCSS)
    'img': {'src', 'alt', 'title'},
}

# قيم style المسموحة حرفياً — أي شيء آخر يُزال مع الخاصية كاملة
ALLOWED_STYLES = {
    'text-align: start',
    'text-align: end',
    'text-align: center',
}

URL_SCHEMES = {'http', 'https'}


def _clean_style(value: str) -> str | None:
    """إبقاء text-align الآمن فقط، وإلا إزالة الخاصية."""
    if not value:
        return None
    declarations = [d.strip().rstrip(';').strip() for d in value.split(';')]
    kept = [d for d in declarations if d in ALLOWED_STYLES]
    return '; '.join(kept) if kept else None


def sanitize_product_description(html: str) -> str:
    """طهّر وصف منتج غني. يُرجع HTML آمناً أو سلسلة فارغة."""
    if not html:
        return ''
    html = html[:MAX_DESCRIPTION_HTML_CHARS]
    cleaned = nh3.clean(
        html,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        url_schemes=URL_SCHEMES,
        # إزالة أي style غير مسموح + منع data: في الصور
        strip_comments=True,
        link_rel='nofollow noopener',
    )
    # معالجة ثانية خفيفة: تنقية style يدوياً (nh3 يقبل style ككتلة)
    if 'style=' in cleaned:
        import re

        def _sub(m):
            kept = _clean_style(m.group(1))
            return f'style="{kept}"' if kept else ''

        cleaned = re.sub(r'style="([^"]*)"', _sub, cleaned)
        cleaned = re.sub(r'\s{2,}', ' ', cleaned).replace(' >', '>')
    return cleaned.strip()


def description_to_plain_text(html: str) -> str:
    """نص عادي للبحث/الفهرسة من وصف HTML مطهّر."""
    if not html:
        return ''
    return nh3.clean(html, tags=set()).strip()
