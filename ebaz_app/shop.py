# -*- coding: utf-8 -*-
"""
نموذج المتجر المبسط من Shuup
"""
from django.db import models
from django.utils.translation import gettext_lazy as _


class ShopStatus(models.IntegerChoices):
    DISABLED = 0, _("معطل")
    ENABLED = 1, _("مفعل")


class Shop(models.Model):
    """نموذج المتجر المبسط"""
    
    created_on = models.DateTimeField(auto_now_add=True, editable=False, verbose_name=_("تاريخ الإنشاء"))
    modified_on = models.DateTimeField(auto_now=True, editable=False, verbose_name=_("تاريخ التعديل"))
    
    name = models.CharField(
        max_length=64,
        verbose_name=_("اسم المتجر"),
        help_text=_("اسم المتجر. يتم عرض هذا الاسم في لوحة التحكم."),
    )
    
    public_name = models.CharField(
        max_length=64,
        verbose_name=_("الاسم العام"),
        help_text=_("اسم المتجر العام. يتم عرض هذا الاسم في واجهة المتجر وفي مراسلات العملاء."),
    )
    
    status = models.IntegerField(
        choices=ShopStatus.choices,
        default=ShopStatus.DISABLED,
        verbose_name=_("الحالة"),
        help_text=_("حالة المتجر الخاصة بك. عطّل المتجر إذا لم يعد قيد الاستخدام."),
    )
    
    maintenance_mode = models.BooleanField(
        verbose_name=_("وضع الصيانة"),
        default=False,
        help_text=_("فعّل هذا إذا كنت تريد جعل متجرك غير متاح للزوار مؤقتاً أثناء الصيانة."),
    )
    
    currency = models.CharField(
        max_length=3,
        default="DZD",
        verbose_name=_("العملة"),
        help_text=_("عملة المتجر الأساسية. هذه هي العملة المستخدمة عند بيع المنتجات."),
    )
    
    description = models.TextField(
        blank=True,
        verbose_name=_("وصف المتجر"),
        help_text=_("لجعل متجرك مميزاً، أعطه وصفاً رائعاً."),
    )
    
    short_description = models.CharField(
        max_length=150,
        blank=True,
        verbose_name=_("وصف قصير"),
        help_text=_("أدخل وصفاً قصيراً لمتجرك."),
    )
    
    maintenance_message = models.CharField(
        max_length=300,
        blank=True,
        verbose_name=_("رسالة الصيانة"),
        help_text=_("الرسالة التي سيتم عرضها للعملاء أثناء وضع الصيانة."),
    )

    class Meta:
        verbose_name = _("متجر")
        verbose_name_plural = _("متاجر")

    def __str__(self):
        return self.name


class ShopStaff(models.Model):
    """نموذج موظفي المتجر"""
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="staff_members")
    user = models.ForeignKey("auth.User", on_delete=models.CASCADE, related_name="shop_staff")
    
    class Meta:
        verbose_name = _("موظف المتجر")
        verbose_name_plural = _("موظفو المتجر")