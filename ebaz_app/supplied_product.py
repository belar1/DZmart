# -*- coding: utf-8 -*-
"""
نموذج المنتج المزود المبسط من Shuup
"""
from django.db import models
from django.utils.translation import gettext_lazy as _


class SuppliedProduct(models.Model):
    """نموذج ربط المنتج بالمورد مع إدارة المخزون"""
    
    supplier = models.ForeignKey(
        "Supplier", 
        on_delete=models.CASCADE, 
        verbose_name=_("البائع"),
        related_name="supplied_products"
    )
    
    product = models.ForeignKey(
        "Product", 
        on_delete=models.CASCADE, 
        verbose_name=_("المنتج"),
        related_name="supplied_products"
    )
    
    sku = models.CharField(
        db_index=True, 
        max_length=128, 
        verbose_name=_("SKU خاص بالبائع"),
        help_text=_("كود المنتج الخاص بالبائع (قد يختلف عن SKU الرئيسي)"),
    )
    
    alert_limit = models.IntegerField(
        default=0, 
        verbose_name=_("حد التنبيه"),
        help_text=_("عند الوصول إلى هذا الرقم سيتم إرسال تنبيه بانخفاض المخزون"),
    )
    
    physical_count = models.IntegerField(
        default=0,
        editable=False, 
        verbose_name=_("عدد المخزون الفعلي"),
        help_text=_("العدد الفعلي للقطع في المخزون"),
    )
    
    logical_count = models.IntegerField(
        default=0,
        editable=False, 
        verbose_name=_("عدد المخزون المنطقي"),
        help_text=_("العدد المنطقي المتاح للبيع (بعد طرح الطلبات الغير مكتملة)"),
    )
    
    cost_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("سعر التكلفة"),
        help_text=_("سعر تكلفة المنتج للبائع"),
    )
    
    selling_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name=_("سعر البيع"),
        help_text=_("سعر بيع المنتج للعملاء"),
    )
    
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("نشط"),
        help_text=_("هل هذا المنتج نشط لهذا البائع؟"),
    )
    
    created_at = models.DateTimeField(auto_now_add=True, verbose_name=_("تاريخ الإنشاء"))
    updated_at = models.DateTimeField(auto_now=True, verbose_name=_("تاريخ التحديث"))

    class Meta:
        unique_together = (("supplier", "product"),)
        verbose_name = _("منتج مزود")
        verbose_name_plural = _("منتجات المزودين")

    def __str__(self):
        return f"{self.product.name} - {self.supplier.name}"

    @property
    def is_in_stock(self):
        """هل المنتج متوفر في المخزون؟"""
        return self.logical_count > 0

    @property
    def stock_status(self):
        """حالة المخزون"""
        if self.logical_count <= 0:
            return _("غير متوفر")
        elif self.logical_count <= self.alert_limit:
            return _("منخفض")
        else:
            return _("متوفر")

    def adjust_stock(self, delta, operation_type="adjustment"):
        """تعديل المخزون"""
        self.physical_count += delta
        self.logical_count += delta
        self.save(update_fields=["physical_count", "logical_count"])

    def update_stock_from_orders(self):
        """تحديث المخزون المنطقي بناءً على الطلبات"""
        # يمكن تنفيذ هذا لاحقاً عند إضافة نموذج الطلبات
        pass