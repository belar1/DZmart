# -*- coding: utf-8 -*-
"""
إدارة Django لمشروع DZ MART
"""
from django.contrib import admin
from django.utils.translation import gettext_lazy as _
from .models import (
    Supplier, SupplierShop, Shop, ShopStaff, Product, ProductType,
    SuppliedProduct, ShopProduct
)


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ['name', 'type', 'enabled', 'is_approved', 'stock_managed', 'created_on']
    list_filter = ['type', 'enabled', 'is_approved', 'stock_managed', 'created_on']
    search_fields = ['name', 'description']
    readonly_fields = ['created_on', 'modified_on']
    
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


class SupplierShopInline(admin.TabularInline):
    model = SupplierShop
    extra = 1
    fields = ['shop', 'is_approved', 'created_on']
    readonly_fields = ['created_on']


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ['name', 'public_name', 'status', 'currency', 'created_on']
    list_filter = ['status', 'currency', 'created_on']
    search_fields = ['name', 'public_name', 'description']
    readonly_fields = ['created_on', 'modified_on']
    inlines = [SupplierShopInline]
    
    fieldsets = (
        (_('معلومات المتجر'), {
            'fields': ('name', 'public_name', 'status', 'currency')
        }),
        (_('الوصف'), {
            'fields': ('description', 'short_description')
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )


@admin.register(ProductType)
class ProductTypeAdmin(admin.ModelAdmin):
    list_display = ['name', 'description']
    search_fields = ['name', 'description']


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['name', 'sku', 'type', 'mode', 'shipping_mode', 'created_on']
    list_filter = ['type', 'mode', 'shipping_mode', 'created_on']
    search_fields = ['name', 'sku', 'description']
    readonly_fields = ['created_on', 'modified_on']
    
    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('name', 'sku', 'type', 'mode', 'shipping_mode')
        }),
        (_('الوصف'), {
            'fields': ('description', 'short_description', 'keywords')
        }),
        (_('الأبعاد'), {
            'fields': ('width', 'height', 'depth', 'net_weight', 'gross_weight'),
            'classes': ('collapse',)
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )


class SuppliedProductInline(admin.TabularInline):
    model = SuppliedProduct
    extra = 1
    fields = ['supplier', 'sku', 'physical_count', 'logical_count', 'selling_price', 'is_active']


@admin.register(SuppliedProduct)
class SuppliedProductAdmin(admin.ModelAdmin):
    list_display = ['product', 'supplier', 'sku', 'physical_count', 'logical_count', 'selling_price', 'is_active']
    list_filter = ['is_active', 'supplier', 'created_on']
    search_fields = ['product__name', 'supplier__name', 'sku']
    readonly_fields = ['created_on', 'modified_on']
    
    fieldsets = (
        (_('معلومات أساسية'), {
            'fields': ('supplier', 'product', 'sku')
        }),
        (_('المخزون والأسعار'), {
            'fields': ('physical_count', 'logical_count', 'alert_limit', 'cost_price', 'selling_price')
        }),
        (_('الحالة'), {
            'fields': ('is_active',)
        }),
        (_('تواريخ'), {
            'fields': ('created_on', 'modified_on'),
            'classes': ('collapse',)
        }),
    )


@admin.register(ShopProduct)
class ShopProductAdmin(admin.ModelAdmin):
    list_display = ['shop', 'product', 'visibility', 'purchasable', 'default_price_value', 'created_on']
    list_filter = ['visibility', 'purchasable', 'shop', 'created_on']
    search_fields = ['shop__name', 'product__name']
    readonly_fields = ['created_on', 'modified_on']
    filter_horizontal = ['suppliers']
    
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


@admin.register(ShopStaff)
class ShopStaffAdmin(admin.ModelAdmin):
    list_display = ['shop', 'user', 'role', 'created_on']
    list_filter = ['role', 'created_on']
    search_fields = ['shop__name', 'user__username', 'user__first_name', 'user__last_name']