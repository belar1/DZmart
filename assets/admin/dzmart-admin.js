/* DZ MART Admin — الوضع الداكن مفروض من الخادم عبر UNFOLD THEME=dark
   (settings.py) — هذا السكربت فقط يمنع أي اختيار 'light' سابق مخزن
   في localStorage من إعادة تفعيله عبر Alpine persist، فيستقر الثيم داكناً
   دائماً (سايدبار + خلفية الصفحة + الحقول). */
try { localStorage.removeItem('adminTheme'); } catch (e) {}
document.documentElement.classList.add('dark');
document.documentElement.style.colorScheme = 'dark';
