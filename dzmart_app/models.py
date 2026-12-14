# -*- coding: utf-8 -*-
"""
نماذج متجر DZ MART متعدد البائعين
"""

from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext_lazy as _
from django.core.validators import MinValueValidator
from django.utils import timezone
import io
import os


# ==================== Choices ====================

class SupplierType(models.IntegerChoices):
    INTERNAL = 1, _('داخلي')
    EXTERNAL = 2, _('خارجي')


class ShopStatus(models.IntegerChoices):
    DISABLED = 0, _('معطل')
    ENABLED = 1, _('مفعل')


class ProductMode(models.IntegerChoices):
    NORMAL = 1, _('عادي')
    VARIATION = 2, _('متغير')


class ShippingMode(models.IntegerChoices):
    NOT_SHIPPED = 0, _('غير قابل للشحن')
    SHIPPED = 1, _('قابل للشحن')



class OrderStatus(models.TextChoices):
    PENDING = 'pending', _('في الانتظار')
    CONFIRMED = 'confirmed', _('مؤكد')
    SHIPPED = 'shipped', _('تم الشحن')
    DELIVERED = 'delivered', _('تم التسليم')
    RETURNED = 'returned', _('مرتجع')
    CANCELLED = 'cancelled', _('ملغي')


# ==================== Customer ====================

class Customer(models.Model):
    """ملف شخصي للعميل"""
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='customer',
        verbose_name=_('المستخدم')
    )
    phone = models.CharField(max_length=20, blank=True, verbose_name=_('رقم الهاتف'))
    address = models.TextField(blank=True, verbose_name=_('العنوان'))
    city = models.CharField(max_length=64, blank=True, verbose_name=_('المدينة'))
    wilaya = models.CharField(max_length=64, blank=True, verbose_name=_('الولاية'))
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))

    class Meta:
        verbose_name = _('عميل')
        verbose_name_plural = _('عملاء')

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username}"


# ==================== Supplier ====================

class Supplier(models.Model):
    """نموذج البائع"""
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='supplier',
        null=True, blank=True, verbose_name=_('المستخدم')
    )
    name = models.CharField(max_length=64, verbose_name=_('اسم البائع'))
    type = models.IntegerField(
        choices=SupplierType.choices,
        default=SupplierType.EXTERNAL,
        verbose_name=_('نوع البائع')
    )
    enabled = models.BooleanField(default=True, verbose_name=_('مفعل'))
    is_approved = models.BooleanField(default=False, verbose_name=_('موافق عليه'))
    stock_managed = models.BooleanField(default=True, verbose_name=_('يدير المخزون'))
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    phone = models.CharField(max_length=20, blank=True, verbose_name=_('رقم الهاتف'))
    address = models.TextField(blank=True, verbose_name=_('العنوان'))
    subscription_start = models.DateField(
        null=True, blank=True, verbose_name=_('بداية الاشتراك'),
        help_text=_('يحددها الأدمن يدوياً — تاريخ بدء اشتراك البائع')
    )
    subscription_ends_at = models.DateField(
        null=True, blank=True, verbose_name=_('نهاية الاشتراك'),
        help_text=_('عند تجاوزها يظهر تنبيه للبائع فقط — لا حجب تلقائي')
    )
    logo = models.ImageField(
        upload_to='suppliers/logos/', null=True, blank=True,
        verbose_name=_('الشعار')
    )
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('بائع')
        verbose_name_plural = _('بائعون')
        ordering = ['name']

    def __str__(self):
        return self.name

    @property
    def active_products_count(self):
        return self.supplied_products.filter(is_active=True).count()

    # ==================== الاشتراك ====================

    @property
    def subscription_days_left(self):
        """الأيام المتبقية للاشتراك — None إن لم تحدد الإدارة نهاية"""
        if not self.subscription_ends_at:
            return None
        return (self.subscription_ends_at - timezone.localdate()).days

    @property
    def subscription_state(self):
        """unset: بلا نهاية محددة · active · expiring: 7 أيام أو أقل · expired"""
        if not self.subscription_ends_at:
            return 'unset'
        days = self.subscription_days_left
        if days < 0:
            return 'expired'
        if days <= 7:
            return 'expiring'
        return 'active'


class SupplierStaff(models.Model):
    """
    مساعد تابع لبائع — حساب فرعي يدخل من نفس صفحة دخول البائع.
    orders: يرى الطلبات المسندة إليه فقط ويؤكدها. full: تحكم كامل بلوحة البائع.
    """
    class Role(models.TextChoices):
        ORDERS = 'orders', _('مساعد طلبات')
        FULL = 'full', _('تحكم كامل')

    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE, related_name='staff_members',
        verbose_name=_('البائع')
    )
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='staff_of',
        verbose_name=_('الحساب'),
        help_text=_('حساب فرعي ينشئه البائع — لا يملك ملف بائع مستقلاً')
    )
    name = models.CharField(max_length=64, verbose_name=_('اسم المساعد'))
    role = models.CharField(
        max_length=10, choices=Role.choices,
        default=Role.ORDERS, verbose_name=_('الصلاحية')
    )
    is_active = models.BooleanField(default=True, verbose_name=_('مفعل'))
    created_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _('مساعد بائع')
        verbose_name_plural = _('مساعدو البائعين')
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ← {self.supplier.name}"


# ==================== Shop ====================

class Shop(models.Model):
    """نموذج المتجر"""
    name = models.CharField(max_length=64, verbose_name=_('الاسم'))
    public_name = models.CharField(max_length=64, verbose_name=_('اسم المتجر'))
    status = models.IntegerField(
        choices=ShopStatus.choices,
        default=ShopStatus.ENABLED,
        verbose_name=_('الحالة')
    )
    currency = models.CharField(max_length=3, default='DZD', verbose_name=_('العملة'))
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    short_description = models.CharField(max_length=150, blank=True, verbose_name=_('الوصف المختصر'))
    logo = models.ImageField(
        upload_to='shops/logos/', null=True, blank=True,
        verbose_name=_('الشعار')
    )
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    # ==================== التكاملات ====================
    facebook_pixel_id = models.CharField(
        max_length=32, blank=True, default='',
        verbose_name=_('معرف فيسبوك بيكسل')
    )
    facebook_pixel_enabled = models.BooleanField(
        default=False, verbose_name=_('تفعيل فيسبوك بيكسل')
    )
    google_sheet_webhook_url = models.URLField(
        blank=True, default='',
        verbose_name=_('رابط تطبيق جوجل شيت'),
        help_text=_('رابط Web App من Apps Script — الطلبات الجديدة تُدفع إليه')
    )
    google_sheet_secret = models.CharField(
        max_length=64, blank=True, default='',
        verbose_name=_('مفتاح تحقق جوجل شيت')
    )
    google_sheet_enabled = models.BooleanField(
        default=False, verbose_name=_('تفعيل جوجل شيت')
    )
    cover_image = models.ImageField(
        upload_to='shops/covers/', null=True, blank=True,
        verbose_name=_('صورة الغلاف'),
        help_text=_('الصورة العريضة أعلى صفحة المتجر العامة — يفضل 1200×400')
    )

    class Meta:
        verbose_name = _('متجر')
        verbose_name_plural = _('متاجر')
        ordering = ['name']

    def __str__(self):
        return self.public_name or self.name

    @property
    def is_enabled(self):
        return self.status == ShopStatus.ENABLED


class Follow(models.Model):
    """متابعة عميل لمتجر — عدّاد المتابعين في رأس صفحة المتجر وعمود «بائعون تتابعهم»"""
    customer = models.ForeignKey(
        Customer, on_delete=models.CASCADE, related_name='follows',
        verbose_name=_('العميل')
    )
    shop = models.ForeignKey(
        Shop, on_delete=models.CASCADE, related_name='followers',
        verbose_name=_('المتجر')
    )
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ المتابعة'))

    class Meta:
        verbose_name = _('متابعة')
        verbose_name_plural = _('متابعات المتاجر')
        constraints = [
            models.UniqueConstraint(fields=['customer', 'shop'], name='unique_customer_shop_follow'),
        ]
        ordering = ['-created_on']

    def __str__(self):
        return f'{self.customer} ← {self.shop}'


class SupplierShop(models.Model):
    """ربط البائع بالمتجر"""
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, related_name='supplier_shops', verbose_name=_('البائع'))
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='supplier_shops', verbose_name=_('المتجر'))
    is_approved = models.BooleanField(default=False, verbose_name=_('موافق عليه'))
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))

    class Meta:
        verbose_name = _('ربط بائع بمتجر')
        verbose_name_plural = _('ربط البائع بمتجره')
        unique_together = [('supplier', 'shop')]

    def __str__(self):
        return f"{self.supplier} @ {self.shop.name}"


# ==================== Product ====================

class ProductCategory(models.Model):
    """تصنيف المنتج"""
    name = models.CharField(max_length=64, verbose_name=_('الاسم'))
    slug = models.SlugField(max_length=64, unique=True, verbose_name=_('الرابط'))
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    parent = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.SET_NULL,
        related_name='children', verbose_name=_('التصنيف الأب')
    )
    image = models.ImageField(
        upload_to='categories/', null=True, blank=True,
        verbose_name=_('الصورة'),
        help_text=_('يُفضّل مربعة 256×256 بكسل (PNG/JPG) — تُعرض دائرية/مستديرة صغيرة في المتجر')
    )

    class Meta:
        verbose_name = _('تصنيف')
        verbose_name_plural = _('تصنيفات')
        ordering = ['name']

    def __str__(self):
        return self.name


class Product(models.Model):
    """نموذج المنتج الأساسي"""
    class DescriptionFormat(models.TextChoices):
        TEXT = 'text', _('نص عادي')
        HTML = 'html', _('منسّق (مطهّر على الخادم)')

    name = models.CharField(max_length=128, verbose_name=_('الاسم'))
    sku = models.CharField(max_length=64, unique=True, verbose_name=_('رمز المخزون'))
    category = models.ForeignKey(
        ProductCategory, null=True, blank=True, on_delete=models.SET_NULL,
        related_name='products', verbose_name=_('التصنيف')
    )
    mode = models.IntegerField(
        choices=ProductMode.choices,
        default=ProductMode.NORMAL,
        verbose_name=_('وضع المنتج')
    )
    shipping_mode = models.IntegerField(
        choices=ShippingMode.choices,
        default=ShippingMode.SHIPPED,
        verbose_name=_('وضع الشحن')
    )
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    description_format = models.CharField(
        max_length=4,
        choices=DescriptionFormat.choices,
        default=DescriptionFormat.TEXT,
        verbose_name=_('صيغة الوصف'),
        help_text=_('الأوصاف القديمة نص عادي. المنسّق يُطهَّر على الخادم قبل الحفظ.'),
    )
    short_description = models.CharField(max_length=255, blank=True, verbose_name=_('الوصف المختصر'))

    # المنتجات المتغيرة (Variation)
    variation_parent = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.CASCADE,
        related_name='variations', verbose_name=_('المنتج الأب')
    )
    attributes = models.JSONField(default=dict, blank=True, null=True, verbose_name=_('خصائص التغيير (اللون، المقاس...)'))

    # الأبعاد والوزن
    width = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name=_('العرض (سم)'))
    height = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name=_('الارتفاع (سم)'))
    depth = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name=_('العمق (سم)'))
    net_weight = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name=_('الوزن الصافي (كغ)'))
    gross_weight = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name=_('الوزن الإجمالي (كغ)'))

    # SEO
    slug = models.SlugField(max_length=255, blank=True, null=True, unique=True, verbose_name=_('الرابط'))
    keywords = models.TextField(blank=True, verbose_name=_('الكلمات المفتاحية'))

    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('منتج')
        verbose_name_plural = _('منتجات')
        ordering = ['name']

    def save(self, *args, **kwargs):
        # دفاع بالعمق: التطهير الأساسي في ProductWriteSerializer،
        # وهنا نضمنه لأي مسار حفظ آخر (إدارة Django، سكربتات، shell).
        if self.description_format == self.DescriptionFormat.HTML and self.description:
            from dzmart_app.richtext import sanitize_product_description
            self.description = sanitize_product_description(self.description)
        elif not self.description_format:
            self.description_format = self.DescriptionFormat.TEXT
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.name

    @property
    def primary_image(self):
        return self.images.filter(is_primary=True).first() or self.images.first()

    @property
    def min_price(self):
        """أقل سعر متاح لدى البائعين"""
        prices = self.supplied_products.filter(
            is_active=True, logical_count__gt=0
        ).values_list('selling_price', flat=True)
        return min(prices) if prices else None


class ProductImage(models.Model):
    """صورة المنتج"""
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name='images',
        verbose_name=_('المنتج')
    )
    image = models.ImageField(upload_to='products/', verbose_name=_('الصورة'))
    alt_text = models.CharField(max_length=128, blank=True, verbose_name=_('النص البديل'))
    is_primary = models.BooleanField(default=False, verbose_name=_('صورة رئيسية'))
    sort_order = models.PositiveIntegerField(default=0, verbose_name=_('ترتيب العرض'))

    class Meta:
        verbose_name = _('صورة منتج')
        verbose_name_plural = _('صور المنتجات')
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"صورة {self.product.name}"

    def save(self, *args, **kwargs):
        # إذا عُلِّمت كصورة رئيسية، ألغِ التعليم عن الأخريات
        if self.is_primary:
            ProductImage.objects.filter(
                product=self.product, is_primary=True
            ).exclude(pk=self.pk).update(is_primary=False)
        super().save(*args, **kwargs)


# ==================== Supplied Product ====================

class SuppliedProduct(models.Model):
    """منتج مزود من قبل بائع — مخزون + سعر"""
    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE, related_name='supplied_products',
        verbose_name=_('البائع')
    )
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name='supplied_products',
        verbose_name=_('المنتج')
    )
    sku = models.CharField(max_length=64, blank=True, verbose_name=_('رمز المخزون'))
    alert_limit = models.IntegerField(default=5, verbose_name=_('حد التنبيه'))
    physical_count = models.IntegerField(default=0, verbose_name=_('المخزون الفعلي'))
    logical_count = models.IntegerField(default=0, verbose_name=_('المخزون المتاح'))
    cost_price = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        verbose_name=_('سعر التكلفة')
    )
    selling_price = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(0)],
        verbose_name=_('سعر البيع')
    )
    is_active = models.BooleanField(default=True, verbose_name=_('مفعل'))
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('سعر ومخزون منتج')
        verbose_name_plural = _('أسعار ومخزون المنتجات')
        unique_together = [('supplier', 'product')]
        ordering = ['product__name']

    def __str__(self):
        return f"{self.product.name} ← {self.supplier}"

    @property
    def stock_status(self):
        if self.logical_count <= 0:
            return 'out_of_stock'
        elif self.logical_count <= self.alert_limit:
            return 'low'
        return 'in_stock'

    def adjust_stock(self, delta):
        self.physical_count = max(0, self.physical_count + delta)
        self.logical_count = max(0, self.logical_count + delta)
        self.save(update_fields=['physical_count', 'logical_count', 'modified_on'])


class QuantityTier(models.Model):
    """
    درجة عرض كمية (باك العروض) لمنتج بائع: قطعتان بـ 150 بدل 200.
    البائع يكتب الأسعار بيده — الخادم يرفض فقط إن كانت الدرجة أغلى
    من الشراء المفرد (وإلا تصبح مشبوهاً أمام الزبون).
    """
    offer = models.ForeignKey(
        SuppliedProduct, on_delete=models.CASCADE, related_name='quantity_tiers',
        verbose_name=_('عرض البائع')
    )
    quantity = models.PositiveIntegerField(verbose_name=_('الكمية'))
    price = models.DecimalField(
        max_digits=12, decimal_places=2,
        validators=[MinValueValidator(0)],
        verbose_name=_('سعر الدرجة (الإجمالي)'),
        help_text=_('السعر الإجمالي للكمية كاملة لا لكل قطعة')
    )
    is_most_popular = models.BooleanField(
        default=False, verbose_name=_('الأكثر طلباً'),
        help_text=_('الشارة الزرقاء على بطاقة هذه الدرجة عند الزبون')
    )
    is_active = models.BooleanField(default=True, verbose_name=_('مفعل'))
    created_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _('درجة عرض كمية')
        verbose_name_plural = _('درجات عروض الكمية')
        ordering = ['quantity']
        unique_together = [('offer', 'quantity')]

    def __str__(self):
        return f"{self.quantity}× {self.price} دج"

    @property
    def savings(self):
        """ما يوفره الزبون مقارنة بشراء القطع منفردة"""
        unit_total = self.offer.selling_price * self.quantity
        return max(unit_total - self.price, 0)

    @property
    def unit_price(self):
        """سعر القطعة الفعلي داخل هذه الدرجة — لسطر الطلب"""
        return self.price / self.quantity if self.quantity else self.price


# ==================== Shop Product ====================

# ==================== Order ====================

class Order(models.Model):
    """طلب شراء"""
    STATUS_CHOICES = OrderStatus.choices

    shop = models.ForeignKey(
        Shop, on_delete=models.PROTECT, related_name='orders',
        verbose_name=_('المتجر')
    )
    customer = models.ForeignKey(
        Customer, on_delete=models.PROTECT, related_name='orders',
        verbose_name=_('العميل')
    )
    status = models.CharField(
        max_length=20,
        choices=OrderStatus.choices,
        default=OrderStatus.PENDING,
        verbose_name=_('الحالة')
    )
    # معلومات التوصيل
    shipping_address = models.TextField(verbose_name=_('عنوان التوصيل'))
    shipping_city = models.CharField(max_length=64, verbose_name=_('المدينة'))
    shipping_wilaya = models.CharField(max_length=64, verbose_name=_('الولاية'))
    shipping_phone = models.CharField(max_length=20, verbose_name=_('هاتف التوصيل'))

    # الأسعار
    delivery_type = models.CharField(
        max_length=10,
        choices=[('home', _('منزلي')), ('desk', _('مكتب'))],
        default='home',
        verbose_name=_('نوع التوصيل')
    )
    # المساعد المكلَّف بالطلب — يحدده البائع أو التقسيم التلقائي
    assigned_to = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='assigned_orders',
        verbose_name=_('المكلَّف')
    )
    delivery_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        verbose_name=_('سعر التوصيل')
    )
    total_price = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        verbose_name=_('إجمالي السعر')
    )

    # ملاحظات
    customer_notes = models.TextField(blank=True, verbose_name=_('ملاحظات العميل'))

    # الخصم الوحيد من الشركة — يدخله البائع يدوياً بعد التسوية في حالتين فقط:
    # توصيل مجاني سلّم (الأجرة ليست في الإجمالي) أو مرتجع بخصم (روتور مدفوع)
    carrier_deduction = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        verbose_name=_('الخصم الوحيد من الشركة'),
        help_text=_('رقم واحد — أجرة الشركة كما خصمتها التسوية (صفر أو أكثر إن كان روتور مجاني)'))

    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('طلب')
        verbose_name_plural = _('طلبات')
        ordering = ['-created_on']

    def __str__(self):
        return f"طلب #{self.pk} — {self.customer}"

    def calculate_total(self):
        self.total_price = sum(line.line_total for line in self.lines.all())
        self.save(update_fields=['total_price', 'modified_on'])


class SiteConfig(models.Model):
    """إعدادات الموقع العامة — سجل واحد تحرره الإدارة ويقرأه الفوتر ديناميكياً"""
    facebook_url = models.URLField(blank=True, default='', verbose_name=_('رابط فيسبوك'))
    instagram_url = models.URLField(blank=True, default='', verbose_name=_('رابط إنستغرام'))
    tiktok_url = models.URLField(blank=True, default='', verbose_name=_('رابط تيك توك'))
    whatsapp_number = models.CharField(
        max_length=20, blank=True, default='',
        verbose_name=_('رقم واتساب'),
        help_text=_('بالصيغة الدولية بدون + — مثال: 213661234567'))
    phone = models.CharField(max_length=20, blank=True, default='', verbose_name=_('الهاتف'))
    email = models.EmailField(blank=True, default='', verbose_name=_('البريد الإلكتروني'))
    address = models.TextField(blank=True, default='', verbose_name=_('العنوان / الموقع الجغرافي'))

    class Meta:
        verbose_name = _('إعدادات الموقع (الفوتر)')
        verbose_name_plural = _('إعدادات الموقع (الفوتر)')

    def save(self, *args, **kwargs):
        # Singleton: سجل واحد دائماً
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return 'إعدادات الموقع'


class OrderLine(models.Model):
    """سطر في الطلب"""
    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name='lines',
        verbose_name=_('الطلب')
    )
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, related_name='order_lines',
        verbose_name=_('المنتج')
    )
    supplier = models.ForeignKey(
        Supplier, on_delete=models.PROTECT, related_name='order_lines',
        verbose_name=_('البائع')
    )
    quantity = models.PositiveIntegerField(default=1, verbose_name=_('الكمية'))
    unit_price = models.DecimalField(
        max_digits=12, decimal_places=2,
        verbose_name=_('سعر الوحدة')
    )

    class Meta:
        verbose_name = _('سطر الطلب')
        verbose_name_plural = _('سطور الطلبات')

    def __str__(self):
        return f"{self.quantity}x {self.product.name}"

    @property
    def line_total(self):
        return self.quantity * self.unit_price


# ==================== Shipping Plugins ====================

class DeliveryProvider(models.Model):
    """شركات التوصيل المتاحة — يُدارها المسؤول"""
    provider_id = models.CharField(
        max_length=64, unique=True,
        verbose_name=_('معرف الإضافة'),
        help_text=_('يجب أن يطابق provider_id في الكود')
    )
    name = models.CharField(max_length=128, verbose_name=_('الاسم'))
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    logo = models.ImageField(
        upload_to='delivery/', null=True, blank=True,
        verbose_name=_('الشعار')
    )
    is_active = models.BooleanField(
        default=True, verbose_name=_('مفعل'),
        help_text=_('إذا كان مفعلاً يمكن للبائعين رؤيته وتفعيله')
    )
    created_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _('شركة توصيل')
        verbose_name_plural = _('شركات التوصيل')
        ordering = ['name']

    def __str__(self):
        return self.name


class VendorDeliverySetting(models.Model):
    """إعدادات شركة التوصيل لبائع معين — يحفظ المفاتيح"""
    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE,
        related_name='delivery_settings',
        verbose_name=_('البائع')
    )
    provider = models.ForeignKey(
        DeliveryProvider, on_delete=models.CASCADE,
        related_name='vendor_settings',
        verbose_name=_('شركة التوصيل')
    )
    is_enabled = models.BooleanField(default=True, verbose_name=_('مفعل'))
    # حقل مشفر يحتوي على credentials (token, key, ...) كـ JSON
    credentials = models.JSONField(
        default=dict, blank=True,
        verbose_name=_('بيانات الاعتماد'),
        help_text=_('يُخزّن JSON يحتوي على token/key وما شابهها')
    )
    created_on = models.DateTimeField(auto_now_add=True)
    modified_on = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('مفتاح ربط توصيل')
        verbose_name_plural = _('مفاتيح ربط التوصيل')
        unique_together = [('supplier', 'provider')]

    def __str__(self):
        return f"{self.supplier} ← {self.provider.name}"


class OrderShipment(models.Model):
    """بيانات الشحن المرتبطة بطلب"""
    order = models.OneToOneField(
        Order, on_delete=models.CASCADE,
        related_name='shipment',
        verbose_name=_('الطلب')
    )
    provider = models.ForeignKey(
        DeliveryProvider, on_delete=models.PROTECT,
        verbose_name=_('شركة التوصيل')
    )
    delivery_type = models.CharField(
        max_length=10,
        choices=[('home', _('منزلي')), ('desk', _('مكتب'))],
        default='home',
        verbose_name=_('نوع التوصيل')
    )
    tracking_id = models.CharField(
        max_length=128, blank=True,
        verbose_name=_('رقم التتبع')
    )
    shipping_cost = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        verbose_name=_('تكلفة الشحن')
    )
    status = models.CharField(
        max_length=64, blank=True,
        verbose_name=_('حالة الشحنة')
    )
    raw_response = models.JSONField(
        default=dict, blank=True,
        verbose_name=_('استجابة API')
    )
    created_on = models.DateTimeField(auto_now_add=True)
    modified_on = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('شحنة')
        verbose_name_plural = _('شحنات')

    def __str__(self):
        return f"شحنة #{self.tracking_id or self.pk} — طلب #{self.order_id}"


# ==================== السلة المهجورة ====================

class AbandonedCheckout(models.Model):
    """
    طلب شبه مكتمل: زبون كتب بياناته (اسم/هاتف على الأقل) ولم يُتمّ الطلب.
    يلتقطه الخادم من الواجهة تلقائياً — البائع يراه في صفحة «الطلبات المهجورة»
    ويتصرف فيه: يتواصل، يحوّله لطلب حقيقي، أو يحذفه.
    """
    class Status(models.TextChoices):
        PENDING = 'pending', _('جديد')
        CONTACTED = 'contacted', _('تم التواصل')
        CONVERTED = 'converted', _('تحوّل لطلب')

    session_key = models.CharField(
        max_length=64, unique=True,
        verbose_name=_('مفتاح الجلسة'),
        help_text=_('معرف تبويب المتصفح — كل تحديث يعيد كتابة نفس السجل')
    )
    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE, related_name='abandoned_checkouts',
        verbose_name=_('البائع'),
        help_text=_('بائع أول منتج في السلة — السجلات لا تُخلط بين البائعين')
    )
    customer = models.ForeignKey(
        Customer, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='abandoned_checkouts',
        verbose_name=_('العميل')
    )
    customer_name = models.CharField(max_length=128, blank=True, verbose_name=_('اسم الزبون'))
    phone = models.CharField(max_length=20, blank=True, verbose_name=_('الهاتف'))
    wilaya = models.CharField(max_length=64, blank=True, verbose_name=_('الولاية'))
    commune = models.CharField(max_length=64, blank=True, verbose_name=_('البلدية'))
    address = models.TextField(blank=True, verbose_name=_('العنوان'))
    delivery_type = models.CharField(
        max_length=10,
        choices=[('home', _('منزلي')), ('desk', _('مكتب'))],
        default='home', verbose_name=_('نوع التوصيل')
    )
    items = models.JSONField(
        default=list, blank=True,
        verbose_name=_('محتوى السلة'),
        help_text=_('[{product_id, name, quantity, unit_price}, ...]')
    )
    total_value = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        verbose_name=_('قيمة ما تُرك')
    )
    status = models.CharField(
        max_length=20, choices=Status.choices,
        default=Status.PENDING, verbose_name=_('الحالة')
    )
    converted_order = models.ForeignKey(
        Order, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='from_abandoned',
        verbose_name=_('الطلب الناتج'),
        help_text=_('يُملأ عند تحويل السجل إلى طلب حقيقي')
    )
    created_on = models.DateTimeField(auto_now_add=True)
    modified_on = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('طلب مهجور')
        verbose_name_plural = _('الطلبات المهجورة')
        ordering = ['-modified_on']

    def __str__(self):
        return f"مهجور #{self.pk} — {self.customer_name or 'بدون اسم'} ({self.phone})"

    def recalc_total(self):
        self.total_value = sum(
            (item.get('unit_price') or 0) * (item.get('quantity') or 1)
            for item in self.items if isinstance(item, dict)
        )


# ==================== Shipping Profile & Rates ====================

class ShippingProfile(models.Model):
    """ملف تعريف الشحن للبائع — يحوي إعدادات التسعير والتوصيل"""
    supplier = models.ForeignKey(
        Supplier, on_delete=models.CASCADE,
        related_name='shipping_profiles',
        verbose_name=_('البائع')
    )
    name = models.CharField(max_length=100, verbose_name=_('اسم الملف'))
    description = models.TextField(blank=True, verbose_name=_('الوصف'))
    is_default = models.BooleanField(default=False, verbose_name=_('ملف افتراضي'))
    is_active = models.BooleanField(default=True, verbose_name=_('مفعل'))
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('ملف شحن')
        verbose_name_plural = _('ملفات الشحن')
        ordering = ['-is_default', 'name']
        constraints = [
            models.UniqueConstraint(
                fields=['supplier', 'name'],
                name='unique_profile_per_supplier'
            ),
            models.UniqueConstraint(
                fields=['supplier'],
                condition=models.Q(is_default=True),
                name='unique_default_profile_per_supplier'
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.supplier})"


class ShippingRule(models.Model):
    """قاعدة تسعير التوصيل لولاية معينة ضمن ملف شحن"""
    profile = models.ForeignKey(
        ShippingProfile, on_delete=models.CASCADE,
        related_name='rules',
        verbose_name=_('ملف الشحن')
    )
    wilaya_id = models.IntegerField(verbose_name=_('كود الولاية'))
    wilaya_name = models.CharField(max_length=64, verbose_name=_('اسم الولاية'))
    
    # أسعار التوصيل
    home_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        verbose_name=_('سعر التوصيل المنزلي')
    )
    stop_desk_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        verbose_name=_('سعر مكتب التوصيل (Stop Desk)')
    )
    
    # تفعيل/تعطيل
    home_enabled = models.BooleanField(default=True, verbose_name=_('توصيل منزلي مفعل'))
    stop_desk_enabled = models.BooleanField(default=False, verbose_name=_('مكتب التوصيل مفعل'))
    
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))
    modified_on = models.DateTimeField(auto_now=True, verbose_name=_('تاريخ التعديل'))

    class Meta:
        verbose_name = _('قاعدة شحن')
        verbose_name_plural = _('قواعد الشحن')
        ordering = ['wilaya_id']
        constraints = [
            models.UniqueConstraint(
                fields=['profile', 'wilaya_id'],
                name='unique_wilaya_per_profile'
            ),
        ]

    def __str__(self):
        return f"{self.wilaya_name} — {self.profile.name}"




# ==================== Advertisement ====================


class Advertisement(models.Model):
    """إعلان يُعرض كسلايدر صور تحت رأس المتجر"""
    title = models.CharField(
        max_length=128, blank=True,
        verbose_name=_('العنوان'),
        help_text=_('اسم داخلي للتعرّف على الإعلان (لا يُعرض للزوار)')
    )
    image = models.ImageField(
        upload_to='ads/',
        verbose_name=_('الصورة'),
        help_text=_('Banner Image (Recommended: 255×315) — تُعرض كما رُفعت داخل منطقة الصورة بالبطاقة، عمودية كما في المرجع')
    )
    caption = models.CharField(
        max_length=100, blank=True,
        verbose_name=_('نص على الإعلان'),
        help_text=_('اختياري — يظهر كشارة فوق الصورة، مثال: خصم 50٪ هذا الأسبوع')
    )
    link = models.CharField(
        max_length=255, blank=True,
        verbose_name=_('رابط عند النقر'),
        help_text=_('اختياري — مثال: /products أو https://example.com. إن رُبط منتج يغلب هذا الرابط')
    )
    headline = models.CharField(
        max_length=128, blank=True,
        verbose_name=_('العنوان الظاهر'),
        help_text=_('العنوان الكبير على الإعلان — فارغ يخفيه')
    )
    subtitle = models.CharField(
        max_length=100, blank=True,
        verbose_name=_('السطر التمهيدي'),
        help_text=_('سطر صغير ملوّن فوق العنوان — مثال: عرض محدود')
    )
    button_text = models.CharField(
        max_length=40, blank=True,
        verbose_name=('نص الزر'),
        help_text=_('اختياري — فارغ يخفي الزر. مثال: اشترِ الآن')
    )
    product = models.ForeignKey(
        'Product', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='ads', verbose_name=_('منتج مرتبط (اختياري)'),
        help_text=_('إن رُبط، يفتح الزر صفحة المنتج')
    )
    ends_at = models.DateTimeField(
        null=True, blank=True,
        verbose_name=('ينتهي في (عد تنازلي)'),
        help_text=_('اختياري — عند ضبطه يُعرض الإعلان بطاقة العد التنازلي الحي')
    )
    bg_color = models.CharField(
        max_length=9, blank=True,
        verbose_name=('لون خلفية الإعلان'),
        help_text=_('اختياري — كود لون (يُختار من المنتقي). فارغ = خلفية بيضاء افتراضية')
    )
    bg_image = models.ImageField(
        upload_to='ads/bg/', null=True, blank=True,
        verbose_name=('صورة الخلفية'),
        help_text=_('اختيارية — تغطي مساحة الإعلان كاملة وتغلب اللون. ارفع صورة مناسبة للنص فوقها')
    )
    slide_seconds = models.PositiveIntegerField(
        default=5,
        verbose_name=('مدة الظهور (ثواني)'),
        help_text=_('كم ثانية تبقى شريحة هذا الإعلان قبل الانتقال للتالية — مثال: 1 أو 2 أو 5')
    )
    is_active = models.BooleanField(
        default=True, verbose_name=_('نشط'),
        help_text=_('إذا لم يوجد أي إعلان نشط يختفي السلايدر من الواجهة')
    )
    sort_order = models.PositiveIntegerField(default=0, verbose_name=_('ترتيب العرض'))
    start_date = models.DateTimeField(null=True, blank=True, verbose_name=_('تاريخ البدء'))
    end_date = models.DateTimeField(null=True, blank=True, verbose_name=_('تاريخ الانتهاء'))
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإنشاء'))

    class Meta:
        verbose_name = _('إعلان')
        verbose_name_plural = _('إعلانات')
        ordering = ['sort_order', 'id']

    def __str__(self):
        return self.title or f"إعلان #{self.pk}"

    @property
    def is_currently_active(self):
        """نشط ضمن فترة العرض المحددة إن وُجدت"""
        if not self.is_active:
            return False
        now = timezone.now()
        if self.start_date and now < self.start_date:
            return False
        if self.end_date and now > self.end_date:
            return False
        return True

    @classmethod
    def active_ads(cls):
        """الإعلانات المعروضة حالياً في السلايدر"""
        now = timezone.now()
        return cls.objects.filter(
            models.Q(start_date__isnull=True) | models.Q(start_date__lte=now),
            models.Q(end_date__isnull=True) | models.Q(end_date__gte=now),
            is_active=True,
        )

# ==================== المراسلات (الإدارة ↔ البائعون) ====================

class Message(models.Model):
    """رسالة بين الإدارة والبائع — كل رسالة لها مرسل ومستلم محدد،
    والإرسال الجماعي ينشئ نسخة لكل بائع كي يكون تتبع القراءة فردياً"""
    sender = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='sent_messages',
        verbose_name=_('المرسل')
    )
    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='received_messages',
        verbose_name=_('المستلم')
    )
    body = models.TextField(verbose_name=_('نص الرسالة'))
    read_at = models.DateTimeField(
        null=True, blank=True, verbose_name=_('وقت القراءة')
    )
    created_on = models.DateTimeField(auto_now_add=True, verbose_name=_('تاريخ الإرسال'))

    class Meta:
        verbose_name = _('رسالة')
        verbose_name_plural = _('الرسائل')
        ordering = ['created_on']

    def __str__(self):
        return f'{self.sender.username} → {self.recipient.username}: {self.body[:30]}'

    def mark_read(self):
        if self.read_at is None:
            from django.utils import timezone
            self.read_at = timezone.now()
            self.save(update_fields=['read_at'])


# ==================== Geography reference (wilayas / communes) ====================

class Wilaya(models.Model):
    """Reference wilaya row — the numeric code is the carrier-facing identifier.
    Seeded from the official 2026 dataset (69 wilayas)."""
    code = models.IntegerField(unique=True, verbose_name=_('كود الولاية'))
    name_ar = models.CharField(max_length=100, verbose_name=_('الاسم بالعربية'))
    name_fr = models.CharField(max_length=100, verbose_name=_('الاسم بالفرنسية'))

    class Meta:
        verbose_name = _('ولاية (مرجع)')
        verbose_name_plural = _('الولايات (مرجع)')
        ordering = ['code']

    def __str__(self):
        return f'{self.code:02d} - {self.name_ar}'


class Commune(models.Model):
    """Reference commune row. name_fr is what name-matching carriers
    (Yalidine) expect; name_ar feeds the Arabic checkout dropdown."""
    wilaya = models.ForeignKey(
        Wilaya, on_delete=models.CASCADE, related_name='communes',
        verbose_name=_('الولاية')
    )
    code_commune = models.IntegerField(null=True, blank=True, verbose_name=_('كود البلدية'))
    name_ar = models.CharField(max_length=100, verbose_name=_('الاسم بالعربية'))
    name_fr = models.CharField(max_length=100, verbose_name=_('الاسم بالفرنسية'))

    class Meta:
        verbose_name = _('بلدية (مرجع)')
        verbose_name_plural = _('البلديات (مرجع)')
        ordering = ['wilaya__code', 'name_ar']
        constraints = [
            models.UniqueConstraint(fields=['wilaya', 'name_ar'], name='uniq_commune_ar'),
            models.UniqueConstraint(fields=['wilaya', 'name_fr'], name='uniq_commune_fr'),
        ]

    def __str__(self):
        return f'{self.wilaya.code:02d} - {self.name_ar} / {self.name_fr}'


# ==================== Carrier geo mapping (per-provider spellings) ====================

class CarrierWilaya(models.Model):
    """How one carrier spells one wilaya. carrier_id holds whatever identifier
    the carrier uses for it (e.g. a territory UUID)."""
    provider_id = models.CharField(max_length=50, verbose_name=_('شركة التوصيل'))
    wilaya = models.ForeignKey(
        Wilaya, on_delete=models.CASCADE, related_name='carrier_names',
        verbose_name=_('الولاية')
    )
    carrier_name = models.CharField(max_length=100, verbose_name=_('اسمها لدى الشركة'))
    carrier_id = models.CharField(max_length=100, null=True, blank=True, verbose_name=_('معرّفها لدى الشركة'))
    synced_at = models.DateTimeField(auto_now=True, verbose_name=_('آخر مزامنة'))

    class Meta:
        verbose_name = _('اسم ولاية لدى شركة')
        verbose_name_plural = _('أسماء الولايات لدى الشركات')
        constraints = [
            models.UniqueConstraint(fields=['provider_id', 'wilaya'], name='uniq_carrier_wilaya'),
        ]

    def __str__(self):
        return f'{self.provider_id}: {self.wilaya.code:02d} → {self.carrier_name}'


class CarrierCommune(models.Model):
    """How one carrier spells one commune — the dispatch bridge. Dispatch
    resolves (provider, commune) here and sends carrier_name / carrier_uuid
    instead of the Arabic checkout text."""
    provider_id = models.CharField(max_length=50, verbose_name=_('شركة التوصيل'))
    commune = models.ForeignKey(
        Commune, on_delete=models.CASCADE, related_name='carrier_names',
        verbose_name=_('البلدية')
    )
    carrier_name = models.CharField(max_length=100, verbose_name=_('اسمها لدى الشركة'))
    carrier_uuid = models.CharField(max_length=100, null=True, blank=True, verbose_name=_('UUID لدى الشركة'))
    synced_at = models.DateTimeField(auto_now=True, verbose_name=_('آخر مزامنة'))

    class Meta:
        verbose_name = _('اسم بلدية لدى شركة')
        verbose_name_plural = _('أسماء البلديات لدى الشركات')
        constraints = [
            models.UniqueConstraint(fields=['provider_id', 'commune'], name='uniq_carrier_commune'),
        ]
        indexes = [
            models.Index(fields=['provider_id', 'carrier_name'], name='dzmart_app__provide_55426a_idx'),
        ]

    def __str__(self):
        return f'{self.provider_id}: {self.commune} → {self.carrier_name}'


# ==================== Auth rate limiting ====================

class AuthAttempt(models.Model):
    """عدّاد محاولات المصادقة (دخول/تسجيل/تجديد) لتفعيل rate limiting مشترك
    بين عمال gunicorn وقابل للبقاء بعد إعادة التشغيل."""
    scope = models.CharField(max_length=32, verbose_name=_('النطاق'))
    identifier = models.CharField(max_length=255, verbose_name=_('المعرّف'))
    attempts = models.PositiveIntegerField(default=0, verbose_name=_('عدد المحاولات'))
    window_start = models.DateTimeField(default=timezone.now, verbose_name=_('بداية النافذة'))
    locked_until = models.DateTimeField(null=True, blank=True, verbose_name=_('مقفل حتى'))
    updated_at = models.DateTimeField(auto_now=True, verbose_name=_('آخر تحديث'))

    class Meta:
        verbose_name = _('محاولة مصادقة')
        verbose_name_plural = _('محاولات المصادقة')
        constraints = [
            models.UniqueConstraint(
                fields=['scope', 'identifier'],
                name='uniq_auth_attempt',
            ),
        ]
        indexes = [
            models.Index(fields=['updated_at'], name='dzmart_auth_updated_idx'),
        ]

    def __str__(self):
        return f'{self.scope}:{self.identifier} ({self.attempts})'
