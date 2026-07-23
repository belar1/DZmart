# -*- coding: utf-8 -*-
"""
نموذج المنتج المبسط من Shuup
"""
from django.db import models
from django.utils.translation import gettext_lazy as _


class ProductMode(models.IntegerChoices):
    NORMAL = 0, _("عادي")
    PACKAGE_PARENT = 1, _("حزمة رئيسية")
    SIMPLE_VARIATION_PARENT = 2, _("تغيير بسيط رئيسي")
    VARIABLE_VARIATION_PARENT = 3, _("تغيير متغير رئيسي")
    VARIATION_CHILD = 4, _("تغيير فرعي")


class ShippingMode(models.IntegerChoices):
    NOT_SHIPPED = 0, _("غير قابل للشحن")
    SHIPPED = 1, _("قابل للشحن")


class ProductType(models.Model):
    """نموذج نوع المنتج"""
    name = models.CharField(
        max_length=64,
        verbose_name=_("اسم النوع"),
        help_text=_("أدخل اسمًا وصفيًا لنوع منتجك."),
    )
    
    description = models.TextField(
        blank=True,
        verbose_name=_("وصف النوع"),
    )

    class Meta:
        verbose_name = _("نوع المنتج")
        verbose_name_plural = _("أنواع المنتجات")

    def __str__(self):
        return self.name


class Product(models.Model):
    """نموذج المنتج المبسط"""
    
    created_on = models.DateTimeField(auto_now_add=True, editable=False, verbose_name=_("تاريخ الإنشاء"))
    modified_on = models.DateTimeField(auto_now=True, editable=False, verbose_name=_("تاريخ التعديل"))
    deleted = models.BooleanField(default=False, editable=False, verbose_name=_("محذوف"))
    
    # سلوك المنتج
    mode = models.IntegerField(
        choices=ProductMode.choices,
        default=ProductMode.NORMAL,
        verbose_name=_("الوضع"),
    )
    
    variation_parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        related_name="variation_children",
        on_delete=models.PROTECT,
        verbose_name=_("أصل التغيير"),
    )
    
    shipping_mode = models.IntegerField(
        choices=ShippingMode.choices,
        default=ShippingMode.SHIPPED,
        verbose_name=_("وضع الشحن"),
        help_text=_("اضبط على 'قابل للشحن' إذا كان المنتج يتطلب الشحن."),
    )
    
    # التعريف
    type = models.ForeignKey(
        ProductType,
        related_name="products",
        on_delete=models.SET_NULL,
        db_index=True,
        verbose_name=_("نوع المنتج"),
        null=True,
        help_text=_("حدد نوع المنتج لمنتجك."),
    )
    
    sku = models.CharField(
        db_index=True,
        max_length=128,
        verbose_name=_("SKU"),
        unique=True,
        help_text=_("أدخل رقم SKU (وحدة حفظ المخزون) لمنتجك."),
    )
    
    gtin = models.CharField(
        blank=True,
        max_length=40,
        verbose_name=_("GTIN"),
        help_text=_("يمكنك إدخال رقم GTIN."),
    )
    
    barcode = models.CharField(
        blank=True,
        max_length=40,
        verbose_name=_("الباركود"),
        help_text=_("يمكنك إدخال رقم الباركود للمنتج."),
    )
    
    # الأبعاد الفعلية
    width = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("العرض"),
        help_text=_("اضبط عرض منتجك أو عبوة منتجك."),
    )
    
    height = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("الارتفاع"),
        help_text=_("اضبط ارتفاع منتجك أو عبوة منتجك."),
    )
    
    depth = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("العمق"),
        help_text=_("اضبط عمق أو طول منتجك أو عبوة منتجك."),
    )
    
    net_weight = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("الوزن الصافي"),
        help_text=_("اضبط الوزن المقاس لمنتجك بدون عبوته."),
    )
    
    gross_weight = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("الوزن الإجمالي"),
        help_text=_("اضبط الوزن الإجمالي المقاس لمنتجك مع عبوته."),
    )
    
    # الترجمات
    name = models.CharField(
        max_length=256,
        verbose_name=_("اسم المنتج"),
        db_index=True,
        help_text=_("أدخل اسمًا وصفيًا لمنتجك."),
    )
    
    description = models.TextField(
        blank=True,
        verbose_name=_("وصف المنتج"),
        help_text=_("لجعل منتجك مميزًا، أعطه وصفًا رائعًا."),
    )
    
    short_description = models.CharField(
        max_length=150,
        blank=True,
        verbose_name=_("وصف قصير"),
        help_text=_("أدخل وصفًا قصيرًا لمنتجك."),
    )
    
    slug = models.SlugField(
        verbose_name=_("الرابط"),
        max_length=255,
        blank=True,
        null=True,
        help_text=_("أدخِل رابطًا صديقًا لمحركات البحث لمنتجك."),
    )
    
    keywords = models.TextField(
        blank=True,
        verbose_name=_("الكلمات المفتاحية"),
        help_text=_("يمكنك إدخال الكلمات المفتاحية التي تصف منتجك."),
    )

    class Meta:
        verbose_name = _("منتج")
        verbose_name_plural = _("منتجات")

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            from django.utils.text import slugify
            self.slug = slugify(self.name)
        return super().save(*args, **kwargs)