# -*- coding: utf-8 -*-
"""
نموذج البائع المبسط من Shuup
"""
from django.db import models
from django.utils.translation import gettext_lazy as _


class SupplierType(models.IntegerChoices):
    INTERNAL = 1, _("داخلي")
    EXTERNAL = 2, _("خارجي")


class Supplier(models.Model):
    """نموذج البائع المبسط"""
    
    created_on = models.DateTimeField(auto_now_add=True, editable=False, verbose_name=_("تاريخ الإنشاء"))
    modified_on = models.DateTimeField(auto_now=True, editable=False, verbose_name=_("تاريخ التعديل"))
    
    name = models.CharField(
        verbose_name=_("اسم البائع"),
        max_length=128,
        db_index=True,
        help_text=_("اسم بائع المنتجات. يمكن للبائعين إدارة مخزون المنتجات."),
    )
    
    type = models.IntegerField(
        choices=SupplierType.choices,
        verbose_name=_("نوع البائع"),
        default=SupplierType.INTERNAL,
        help_text=_("نوع البائع يشير إلى ما إذا كانت المنتجات تورد من خلال بائع داخلي أو خارجي."),
    )
    
    stock_managed = models.BooleanField(
        verbose_name=_("إدارة المخزون"),
        default=False,
        help_text=_("فعّل هذا إذا كان هذا البائع سيدير مخزون المنتجات."),
    )
    
    enabled = models.BooleanField(
        default=True,
        verbose_name=_("مفعل"),
        help_text=_("يشير إلى ما إذا كان هذا البائع مفعلاً حالياً."),
    )
    
    is_approved = models.BooleanField(
        default=False,
        verbose_name=_("موافقة المشرف"),
        help_text=_("يشير إلى ما إذا كان هذا البائع موافقاً عليه من قبل المشرف."),
    )
    
    description = models.TextField(
        blank=True,
        verbose_name=_("وصف البائع"),
    )
    
    slug = models.SlugField(
        verbose_name=_("الرابط"),
        max_length=255,
        blank=True,
        null=True,
        help_text=_("رابط صديق لمحركات البحث يستخدم في عنوان URL."),
    )
    
    deleted = models.BooleanField(default=False, verbose_name=_("محذوف"))

    class Meta:
        verbose_name = _("بائع")
        verbose_name_plural = _("بائعون")

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            from django.utils.text import slugify
            self.slug = slugify(self.name)
        return super().save(*args, **kwargs)


class SupplierShop(models.Model):
    """نموذج ربط البائع بالمتجر"""
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, related_name="supplier_shops")
    shop = models.ForeignKey("Shop", on_delete=models.CASCADE, related_name="supplier_shops")
    is_approved = models.BooleanField(
        default=True,
        verbose_name=_("موافق عليه"),
        help_text=_("يشير إلى ما إذا كان هذا البائع موافقاً عليه حالياً للعمل في هذا المتجر."),
    )

    class Meta:
        unique_together = ("supplier", "shop")
        verbose_name = _("بائع المتجر")
        verbose_name_plural = _("بائعو المتجر")