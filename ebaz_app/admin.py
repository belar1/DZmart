# -*- coding: utf-8 -*-
"""
إدارة Django لتطبيق ebaz - مع ثيم Unfold العصري
"""
from django import forms
from django.contrib import admin
from django.utils.translation import gettext_lazy as _
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from django.contrib.auth.models import User, Group
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin, GroupAdmin as BaseGroupAdmin
from django.views.generic import TemplateView
from django.shortcuts import redirect, get_object_or_404
from django.db.models import Q
from django.urls import path
from django.utils import timezone
from unfold.views import UnfoldModelAdminViewMixin
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm
from unfold.forms import ActionForm as UnfoldActionForm
from .models import (
    SiteConfig,
    Supplier, SupplierShop, Shop, ShopStaff, Product, ProductType,
    SuppliedProduct, ShopProduct, ProductCategory,
    DeliveryProvider, VendorDeliverySetting, OrderShipment, AbandonedCheckout,
    Advertisement, Message,
)


class ToolbarActionForm(UnfoldActionForm):
    """
    قائمة الإجراءات تُعرض في شريط الأدوات خارج وسم <form id="changelist-form">
    (لأن نموذج البحث GET لا يجوز تداخله مع نموذج الإجراءات POST)،
    لذا نربط الحقول بالنموذج عبر خاصية form في HTML.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['action'].widget.attrs.setdefault('form', 'changelist-form')
        self.fields['select_across'].widget.attrs.setdefault('form', 'changelist-form')


# تطبيق نموذج الإجراءات المربوط على كل لوحات الإدارة المبنية على Unfold
ModelAdmin.action_form = ToolbarActionForm

admin.site.unregister(User)
admin.site.unregister(Group)

@admin.register(User)
class UserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm
    
    list_display = ['username', 'email', 'first_name', 'last_name', 'is_active', 'is_staff', 'date_joined']
    actions = ['suspend_users', 'restore_users']

    @admin.action(description=_('تعليق المستخدمين المحددين (إيقاف)'))
    def suspend_users(self, request, queryset):
        updated = queryset.update(is_active=False)
        self.message_user(request, _('تم تعليق %d مستخدم بنجاح.') % updated)

    @admin.action(description=_('إعادة تفعيل المستخدمين المحددين'))
    def restore_users(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, _('تم تفعيل %d مستخدم بنجاح.') % updated)

@admin.register(Group)
class GroupAdmin(BaseGroupAdmin, ModelAdmin):
    pass

@admin.register(Supplier)
class SupplierAdmin(ModelAdmin):
    list_display = ['name', 'type', 'enabled', 'is_approved', 'stock_managed', 'created_on']
    list_filter = ['type', 'enabled', 'is_approved', 'stock_managed']
    search_fields = ['name', 'description']
    readonly_fields = ['created_on', 'modified_on']
    compressed_fields = True
    actions = ['suspend_suppliers', 'restore_suppliers']

    @admin.action(description=_('تعليق البائعين المحددين (إيقاف)'))
    def suspend_suppliers(self, request, queryset):
        updated = queryset.update(enabled=False)
        self.message_user(request, _('تم تعليق %d بائع بنجاح.') % updated)

    @admin.action(description=_('إعادة تفعيل وموافقة البائعين المحددين'))
    def restore_suppliers(self, request, queryset):
        updated = queryset.update(enabled=True, is_approved=True)
        self.message_user(request, _('تم تفعيل %d بائع بنجاح.') % updated)

    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('name', 'type', 'description')
        }),
        (_('الحالة'), {
            'fields': ('enabled', 'is_approved', 'stock_managed')
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related('supplied_products')


class SupplierShopInline(TabularInline):
    model = SupplierShop
    extra = 0
    fields = ['shop', 'is_approved']


@admin.register(SupplierShop)
class SupplierShopAdmin(ModelAdmin):
    list_display = ['get_supplier_name', 'shop', 'is_approved', 'created_on']
    search_fields = ['supplier__name', 'supplier__user__username', 'shop__name']

    @admin.display(description=_('البائع'), ordering='supplier__name')
    def get_supplier_name(self, obj):
        return str(obj.supplier) if obj.supplier else '-'
    list_filter = ['is_approved']
    search_fields = ['supplier__name', 'shop__name']
    readonly_fields = ['created_on']
    compressed_fields = True


@admin.register(Shop)
class ShopAdmin(ModelAdmin):
    list_display = ['name', 'public_name', 'status', 'currency', 'created_on']

    list_filter = ['status', 'currency']
    search_fields = ['name', 'public_name', 'description']
    readonly_fields = ['created_on', 'modified_on']
    compressed_fields = True

    fieldsets = (
        (_('معلومات المتجر'), {
            'fields': ('name', 'public_name', 'description', 'short_description')
        }),
        (_('الإعدادات'), {
            'fields': ('status', 'currency')
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )

    inlines = [SupplierShopInline]


@admin.register(ShopStaff)
class ShopStaffAdmin(ModelAdmin):
    list_display = ['shop', 'user', 'created_on']
    list_filter = ['created_on']
    search_fields = ['shop__name', 'user__username', 'user__email']
    readonly_fields = ['created_on']
    compressed_fields = True


@admin.register(ProductType)
class ProductTypeAdmin(ModelAdmin):
    list_display = ['name', 'description']
    search_fields = ['name', 'description']
    compressed_fields = True


@admin.register(ProductCategory)
class ProductCategoryAdmin(ModelAdmin):
    list_display = ['image_preview', 'name', 'slug', 'parent']
    list_display_links = ['image_preview', 'name']
    list_filter = ['parent']
    search_fields = ['name', 'slug', 'description']
    prepopulated_fields = {'slug': ('name',)}
    compressed_fields = True

    @admin.display(description=_('الصورة'))
    def image_preview(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="height:40px;width:40px;border-radius:8px;object-fit:cover;" />', obj.image.url)
        return '—'

    fieldsets = (
        (_('معلومات القسم'), {
            'fields': ('name', 'slug', 'description', 'parent')
        }),
        (_('صورة القسم'), {
            'fields': ('image',)
        }),
    )


@admin.register(Product)
class ProductAdmin(ModelAdmin):
    list_display = ['name', 'sku', 'type', 'mode', 'shipping_mode', 'description_format']
    list_filter = ['type', 'mode', 'shipping_mode', 'description_format']
    search_fields = ['name', 'sku', 'description']
    readonly_fields = ['created_on', 'modified_on', 'description_preview']
    compressed_fields = True

    @admin.display(description=_('معاينة الوصف (مُهرَّبة — آمنة)'))
    def description_preview(self, obj):
        # تُعرض مُهرَّبة دائماً: وصف بائع خبيث لا يُنفَّذ في متصفح الأدمن أبداً
        return format_html('<div style="direction:rtl;text-align:right">{}</div>', obj.description[:2000])

    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('name', 'sku', 'type', 'description', 'description_format', 'description_preview', 'short_description')
        }),
        (_('الإعدادات'), {
            'fields': ('mode', 'shipping_mode')
        }),
        (_('الأبعاد والوزن'), {
            'fields': ('width', 'height', 'depth', 'net_weight', 'gross_weight'),
            'classes': ('collapse',)
        }),
        (_('SEO'), {
            'fields': ('slug', 'keywords'),
            'classes': ('collapse',)
        }),
        (_('منتج متغير'), {
            'fields': ('variation_parent',),
            'classes': ('collapse',)
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )


class SuppliedProductInline(TabularInline):
    model = SuppliedProduct
    extra = 0
    fields = ['supplier', 'sku', 'physical_count', 'logical_count', 'selling_price', 'is_active']


@admin.register(SuppliedProduct)
class SuppliedProductAdmin(ModelAdmin):
    list_display = ['product', 'get_supplier_username', 'sku', 'physical_count', 'logical_count', 'selling_price', 'is_active', 'stock_status']
    
    @admin.display(description=_('البائع'), ordering='supplier__user__username')
    def get_supplier_username(self, obj):
        if obj.supplier and obj.supplier.user:
            return obj.supplier.user.username
        return obj.supplier.name if obj.supplier else '-'
    list_filter = ['is_active']
    search_fields = ['product__name', 'supplier__name', 'sku']
    readonly_fields = ['stock_status', 'created_on', 'modified_on']
    compressed_fields = True

    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('supplier', 'product', 'sku')
        }),
        (_('المخزون'), {
            'fields': ('physical_count', 'logical_count', 'alert_limit', 'stock_status')
        }),
        (_('الأسعار'), {
            'fields': ('cost_price', 'selling_price')
        }),
        (_('الحالة'), {
            'fields': ('is_active',)
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('product', 'supplier')


@admin.register(ShopProduct)
class ShopProductAdmin(ModelAdmin):
    list_display = ['shop', 'product', 'visibility', 'purchasable', 'default_price_value', 'minimum_purchase_quantity']
    list_filter = ['visibility', 'purchasable']
    search_fields = ['shop__name', 'product__name']
    readonly_fields = ['created_on', 'modified_on']
    filter_horizontal = ['suppliers']
    compressed_fields = True

    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('shop', 'product')
        }),
        (_('الإعدادات'), {
            'fields': ('visibility', 'purchasable', 'suppliers')
        }),
        (_('الأسعار والكمية'), {
            'fields': ('default_price_value', 'minimum_price_value', 'minimum_purchase_quantity')
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('shop', 'product').prefetch_related('suppliers')


# ==================== Shipping Admin ====================

class VendorDeliverySettingInline(TabularInline):
    model = VendorDeliverySetting
    extra = 0
    fields = ['provider', 'is_enabled', 'credentials']
    readonly_fields = ['created_on']


@admin.register(DeliveryProvider)
class DeliveryProviderAdmin(ModelAdmin):
    list_display = ['name', 'provider_id', 'is_active', 'created_on']
    list_filter = ['is_active']
    search_fields = ['name', 'provider_id']
    readonly_fields = ['created_on']
    compressed_fields = True
    actions = ['hide_providers', 'show_providers']

    @admin.action(description=_('إخفاء شركات التوصيل المحددة عن البائعين'))
    def hide_providers(self, request, queryset):
        updated = queryset.update(is_active=False)
        self.message_user(request, _('تم إخفاء %d شركة توصيل بنجاح.') % updated)

    @admin.action(description=_('إظهار شركات التوصيل المحددة للبائعين'))
    def show_providers(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, _('تم إظهار %d شركة توصيل بنجاح.') % updated)

    fieldsets = (
        (_('معلومات الإضافة'), {
            'fields': ('provider_id', 'name', 'description', 'logo')
        }),
        (_('الحالة'), {
            'fields': ('is_active',)
        }),
    )


@admin.register(VendorDeliverySetting)
class VendorDeliverySettingAdmin(ModelAdmin):
    list_display = ['get_supplier_username', 'provider', 'is_enabled', 'created_on']
    
    @admin.display(description=_('البائع'), ordering='supplier__user__username')
    def get_supplier_username(self, obj):
        if obj.supplier and obj.supplier.user:
            return obj.supplier.user.username
        return obj.supplier.name if obj.supplier else '-'
    list_filter = ['is_enabled', 'provider']
    search_fields = ['supplier__name', 'provider__name']
    readonly_fields = ['created_on', 'modified_on']
    compressed_fields = True


@admin.register(OrderShipment)
class OrderShipmentAdmin(ModelAdmin):
    list_display = ['order', 'provider', 'delivery_type', 'tracking_id', 'shipping_cost', 'status', 'created_on']
    list_filter = ['delivery_type', 'provider', 'status']
    search_fields = ['tracking_id', 'order__id']
    readonly_fields = ['created_on', 'modified_on', 'raw_response']
    compressed_fields = True

    fieldsets = (
        (_('معلومات الشحنة'), {
            'fields': ('order', 'provider', 'delivery_type', 'tracking_id', 'shipping_cost', 'status')
        }),
        (_('استجابة API'), {
            'fields': ('raw_response',),
            'classes': ('collapse',)
        }),
    )


# ==================== Advertisements Admin ====================

@admin.register(AbandonedCheckout)
class AbandonedCheckoutAdmin(ModelAdmin):
    list_display = ['customer_name', 'phone', 'supplier', 'total_value', 'status', 'modified_on']
    list_filter = ['status', 'delivery_type']
    search_fields = ['customer_name', 'phone', 'wilaya']
    readonly_fields = ['created_on', 'modified_on']
    compressed_fields = True


class AdvertisementForm(forms.ModelForm):
    class Meta:
        model = Advertisement
        fields = '__all__'
        widgets = {
            'bg_color': forms.TextInput(attrs={'type': 'color'}),
        }


@admin.register(Advertisement)
class AdvertisementAdmin(ModelAdmin):
    form = AdvertisementForm
    list_display = ['image_preview', 'title', 'headline', 'bg_color_swatch', 'button_text', 'ends_at', 'is_active', 'sort_order']
    list_display_links = ['image_preview', 'title']
    list_filter = ['is_active']
    search_fields = ['title', 'headline', 'caption']
    readonly_fields = ['created_on']
    compressed_fields = True
    actions = ['activate_ads', 'deactivate_ads']

    @admin.display(description=_('الصورة'))
    def image_preview(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="height:44px;width:auto;border-radius:8px;object-fit:cover;" />', obj.image.url)
        return '—'

    def get_urls(self):
        urls = super().get_urls()
        from django.urls import path
        custom = [
            path('slide-interval/', self.admin_site.admin_view(self.slide_interval_view),
                 name='advertisement-slide-interval'),
        ]
        return custom + urls

    def slide_interval_view(self, request):
        """مدة بقاء شريحة الإعلان — يتحكم بها الأدمن من داخل قسم الإعلانات"""
        from django.contrib import messages
        from django.shortcuts import redirect, render
        from django.urls import reverse
        from .models import SiteConfig

        cfg = SiteConfig.load()
        if request.method == 'POST':
            try:
                cfg.ad_interval_seconds = max(1, int(request.POST.get('ad_interval_seconds', 5)))
                cfg.save()
                self.message_user(request, _('تم حفظ مدة تبديل شرائح الإعلانات.'))
            except (TypeError, ValueError):
                self.message_user(request, _('قيمة غير صالحة — أدخل عدداً بالثواني'), level=messages.ERROR)
            return redirect(reverse('admin:advertisement-slide-interval'))

        return render(request, 'admin/advertisement_slide_interval.html', {
            'cfg': cfg,
            'title': _('مدة تبديل شرائح الإعلانات'),
            'site_header': _('إيباز — الإدارة'),
            'site_title': _('إيباز'),
        })

    @admin.display(description=_('الخلفية'))
    def bg_color_swatch(self, obj):
        if obj.bg_color:
            return format_html('<span style="display:inline-block;width:22px;height:22px;border-radius:6px;background:{};border:1px solid #ddd"></span>', obj.bg_color)
        return '—'

    @admin.action(description=_('تفعيل الإعلانات المحددة'))
    def activate_ads(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, _('تم تفعيل %d إعلان بنجاح.') % updated)

    @admin.action(description=_('إيقاف الإعلانات المحددة (تختفي من الواجهة)'))
    def deactivate_ads(self, request, queryset):
        updated = queryset.update(is_active=False)
        self.message_user(request, _('تم إيقاف %d إعلان بنجاح.') % updated)

    fieldsets = (
        (_('محتوى الإعلان'), {
            'fields': ('title', 'image', 'subtitle', 'headline', 'caption', 'link', 'button_text', 'product', 'bg_color', 'bg_image')
        }),
        (_('العد التنازلي (اختياري)'), {
            'fields': ('ends_at',),
            'description': _('اتركه فارغاً ليظهر الإعلان في السلايدر — عند ضبطه يُعرض بطاقة عد تنازلي حية'),
        }),
        (_('العرض'), {
            'fields': ('is_active', 'sort_order', 'start_date', 'end_date')
        }),
        (_('تواريخ'), {
            'fields': ('created_on',),
            'classes': ('collapse',)
        }),
    )

def _vendor_rows(me):
    """بائعو المنصة المفعّلون مع آخر رسالة وعدد غير المقروء"""
    rows = []
    vendors = User.objects.filter(
        supplier__isnull=False, supplier__is_approved=True, supplier__enabled=True
    ).distinct()
    for vendor in vendors:
        thread = Message.objects.filter(
            Q(sender=me, recipient=vendor) | Q(sender=vendor, recipient=me)
        ).order_by('-created_on')
        last = thread.first()
        if not last:
            continue
        rows.append({
            'peer_id': vendor.id,
            'peer_name': vendor.get_full_name() or vendor.username,
            'last_body': last.body[:90],
            'last_created_on': last.created_on,
            'unread': thread.filter(sender=vendor, read_at__isnull=True).count(),
        })
    rows.sort(key=lambda x: x['last_created_on'], reverse=True)
    return rows


class ChatListView(UnfoldModelAdminViewMixin, TemplateView):
    """قائمة المحادثات + زر الإرسال الجماعي"""
    title = "المحادثات"
    permission_required = ()
    template_name = "admin/messages_chat_list.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['rows'] = _vendor_rows(self.request.user)
        vendors = User.objects.filter(
            supplier__isnull=False, supplier__is_approved=True, supplier__enabled=True
        ).distinct()
        context['vendors'] = [
            {'id': v.id, 'name': v.supplier.name} for v in vendors
        ]
        return context

    def post(self, request, *args, **kwargs):
        body = request.POST.get('body', '').strip()
        peer_id = request.POST.get('peer_id')

        # مراسلة بائع محدد ← فتح محادثته بعد الإرسال
        if peer_id:
            peer = get_object_or_404(User, pk=peer_id)
            if body:
                Message.objects.create(sender=request.user, recipient=peer, body=body)
            return redirect(f'/admin/ebaz_app/message/chat/{peer.id}/')

        # بث جماعي لكل البائعين المفعّلين
        broadcast = request.POST.get('broadcast_body', '').strip()
        if broadcast:
            vendors = User.objects.filter(
                supplier__isnull=False, supplier__is_approved=True, supplier__enabled=True
            ).distinct()
            for v in vendors:
                Message.objects.create(sender=request.user, recipient=v, body=broadcast)
        return redirect('/admin/ebaz_app/message/chat/')


class ChatDetailView(UnfoldModelAdminViewMixin, TemplateView):
    """محادثة فردية مع بائع — فقاعات + إرسال، وتعليم الوارد كمقروء"""
    title = "محادثة"
    permission_required = ()
    template_name = "admin/messages_chat_detail.html"

    def _thread(self, me, peer):
        return Message.objects.filter(
            Q(sender=me, recipient=peer) | Q(sender=peer, recipient=me)
        ).order_by('created_on')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        me = self.request.user
        peer = get_object_or_404(User, pk=kwargs['peer_id'])
        self._thread(me, peer).filter(
            sender=peer, recipient=me, read_at__isnull=True
        ).update(read_at=timezone.now())
        context['peer'] = peer
        context['thread'] = self._thread(me, peer)
        return context

    def post(self, request, *args, **kwargs):
        peer = get_object_or_404(User, pk=kwargs['peer_id'])
        body = request.POST.get('body', '').strip()
        if body:
            Message.objects.create(sender=request.user, recipient=peer, body=body)
        return redirect(f'/admin/ebaz_app/message/chat/{peer.id}/')


@admin.register(Message)
class MessageAdmin(ModelAdmin):
    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path('chat/', self.admin_site.admin_view(ChatListView.as_view(model_admin=self)), name='ebaz_app_message_chat'),
            path('chat/<int:peer_id>/', self.admin_site.admin_view(ChatDetailView.as_view(model_admin=self)), name='ebaz_app_message_chat_peer'),
        ]
        return custom + urls

    """الرسائل — الإدارة ترى كل المراسلات وتستطيع مراسلة بائع من هنا"""
    list_display = ('sender', 'recipient', 'body_preview', 'is_read_display', 'created_on')
    list_filter = ('read_at', 'created_on')
    search_fields = ('body', 'sender__username', 'recipient__username')
    ordering = ('-created_on',)
    readonly_fields = ('created_on',)

    @admin.display(description=_('نص الرسالة'))
    def body_preview(self, obj):
        return obj.body[:60]

    @admin.display(description=_('الحالة'), boolean=True)
    def is_read_display(self, obj):
        return obj.read_at is not None


@admin.register(SiteConfig)
class SiteConfigAdmin(ModelAdmin):
    list_display = ['ad_interval_seconds']
    fieldsets = (
        (_('سلايدر الإعلانات'), {
            'fields': ('ad_interval_seconds',),
            'description': _('مدة بقاء كل شريحة إعلان بالثواني قبل الانتقال للتالية (1 = ثانية واحدة)'),
        }),
    )

    def has_add_permission(self, request):
        return not SiteConfig.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
