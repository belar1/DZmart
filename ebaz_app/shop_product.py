# -*- coding: utf-8 -*-
"""
نموذج منتج المتجر المبسط من Shuup
"""
from django.db import models
from django.utils.translation import gettext_lazy as _


class ShopProductVisibility(models.IntegerChoices):
    NOT_VISIBLE = 0, _("غير مرئي")
    SEARCHABLE = 1, _("قابل للبحث")
    LISTED = 2, _("مدرج")
    ALWAYS_VISIBLE = 3, _("مرئي دائمًا")


class ShopProduct(models.Model):
    """نموذج ربط المنتج بالمتجر"""
    
    shop = models.ForeignKey(
        "Shop", 
        related_name="shop_products", 
        on_delete=models.CASCADE, 
        verbose_name=_("المتجر")
    )
    
    product = models.ForeignKey(
        "Product", 
        related_name="shop_products", 
        on_delete=models.CASCADE, 
        verbose_name=_("المنتج")
    )
    
    suppliers = models.ManyToManyField(
        "Supplier",
        related_name="shop_products",
        blank=True,
        verbose_name=_("البائعون"),
        help_text=_("قائمة البائعين لهذا المنتج في هذا المتجر."),
    )
    
    visibility = models.IntegerField(
        choices=ShopProductVisibility.choices,
        default=ShopProductVisibility.ALWAYS_VISIBLE,
        db_index=True,
        verbose_name=_("الرؤية"),
        help_text=_("اختر كيف تريد أن يرى العملاء منتجك ويجده."),
    )
    
    purchasable = models.BooleanField(
        default=True, 
        db_index=True, 
        verbose_name=_("قابل للشراء"),
        help_text=_("هل هذا المنتج قابل للشراء في هذا المتجر؟"),
    )
    
    backorder_maximum = models.IntegerField(
        default=0,
        blank=True,
        null=True,
        verbose_name=_("الحد الأقصى للطلبات المعلقة"),
        help_text=_("عدد الوحدات التي يمكن شراؤها بعد نفاد المنتج من المخزون."),
    )
    
    purchase_multiple = models.IntegerField(
        default=0,
        verbose_name=_("مضاعفة الشراء"),
        help_text=_("اضبط هذا على غير 0 إذا كان المنتج يحتاج إلى الشراء بمضاعفات."),
    )
    
    minimum_purchase_quantity = models.IntegerField(
        default=1,
        verbose_name=_("الحد الأدنى لكمية الشراء"),
        help_text=_("اضبط الحد الأدنى من المنتجات التي تحتاج إلى طلبها للشراء."),
    )
    
    available_until = models.DateTimeField(
        verbose_name=_("متاح حتى"),
        null=True,
        blank=True,
        help_text=_("بعد هذا التاريخ سيكون هذا المنتج غير مرئي في واجهة المتجر."),
    )
    
    # الأسعار
    default_price_value = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("السعر الافتراضي"),
        help_text=_("هذا هو السعر الأساسي الافتراضي للمنتج."),
    )
    
    minimum_price_value = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("الحد الأدنى للسعر"),
        help_text=_("هذا هو الحد الأدنى للسعر الذي لا يمكن أن ينخفض عنه المنتج."),
    )
    
    # الترجمات
    name = models.CharField(
        blank=True,
        null=True,
        max_length=256,
        verbose_name=_("اسم المنتج في المتجر"),
        help_text=_("اسم المنتج الخاص بهذا المتجر (يمكن تركه فارغاً لاستخدام الاسم الافتراضي)."),
    )
    
    description = models.TextField(
        blank=True,
        null=True,
        verbose_name=_("وصف المنتج في المتجر"),
        help_text=_("وصف المنتج الخاص بهذا المتجر (يمكن تركه فارغاً لاستخدام الوصف الافتراضي)."),
    )
    
    short_description = models.CharField(
        blank=True,
        null=True,
        max_length=150,
        verbose_name=_("وصف قصير في المتجر"),
        help_text=_("وصف قصير خاص بالمتجر."),
    )
    
    status_text = models.CharField(
        max_length=128,
        blank=True,
        verbose_name=_("نص الحالة"),
        help_text=_("هذا النص سيتم عرضه إلى جانب المنتج في المتجر."),
    )
    
    created_at = models.DateTimeField(auto_now_add=True, verbose_name=_("تاريخ الإنشاء"))
    updated_at = models.DateTimeField(auto_now=True, verbose_name=_("تاريخ التحديث"))

    class Meta:
        unique_together = (("shop", "product"),)
        verbose_name = _("منتج المتجر")
        verbose_name_plural = _("منتجات المتجر")

    def __str__(self):
        return f"{self.product.name} في {self.shop.name}"

    @property
    def is_visible(self):
        """هل المنتج مرئي في هذا المتجر؟"""
        if self.product.deleted:
            return False
        return self.visibility != ShopProductVisibility.NOT_VISIBLE

    @property
    def is_listed(self):
        """هل المنتج مدرج في الصفحات التصنيفية؟"""
        return self.visibility in [ShopProductVisibility.LISTED, ShopProductVisibility.ALWAYS_VISIBLE]

    @property
    def is_searchable(self):
        """هل المنتج قابل للبحث؟"""
        return self.visibility in [ShopProductVisibility.SEARCHABLE, ShopProductVisibility.ALWAYS_VISIBLE]

    def get_available_suppliers(self):
        """الحصول على البائعين المتاحين لهذا المنتج"""
        from django.utils import timezone
        return self.suppliers.filter(
            enabled=True,
            supplier_shops__is_approved=True,
            supplier_shops__shop=self.shop
        ).distinct()

    def get_lowest_supplier_price(self):
        """الحصول على أقل سعر من البائعين"""
        from .supplied_product import SuppliedProduct
        supplied_products = SuppliedProduct.objects.filter(
            supplier__in=self.get_available_suppliers(),
            product=self.product,
            is_active=True,
            selling_price__isnull=False
        ).order_by('selling_price')
        
        return supplied_products.first().selling_price if supplied_products.exists() else None