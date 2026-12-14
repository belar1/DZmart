# -*- coding: utf-8 -*-
"""
مسارات API لمشروع DZ MART
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from dzmart_app.api.views import (
    SupplierViewSet,
    ShopViewSet,
    ProductCategoryViewSet,
    ProductViewSet,
    SuppliedProductViewSet,
    OrderViewSet,
    VendorShopView,
    AdvertisementViewSet,
    vendor_team_list,
    vendor_team_create,
    vendor_team_toggle,
    vendor_team_delete,
    vendor_team_set_role,
    vendor_team_assign,
    vendor_subscription,
    vendor_sheet_test,
    customer_follows,
    geo_reference,
    customer_following_feed,
    vendor_reports,
    site_config,
)
from dzmart_app.api.abandoned_views import (
    capture_upsert,
    vendor_abandoned_list,
    vendor_abandoned_action,
)
from dzmart_app.api.auth_views import (
    RegisterView,
    VendorRegisterView,
    LoginView,
    LogoutView,
    MeView,
    RateLimitedTokenRefreshView,
)
from dzmart_app.api.delivery_views import (
    list_available_plugins,
    toggle_plugin,
    vendor_delivery_list,
    vendor_delivery_save,
    vendor_delivery_delete,
    get_shipping_cost,
    ship_vendor_order,
    order_shipping_label,
    bulk_shipping_labels,
    sync_order_carrier_status,
    sync_all_orders_carrier_statuses,
    test_provider_connection,
    update_order_shipment,
    cancel_order_shipment,
    vendor_shipping_profiles,
    vendor_shipping_profile_create,
    vendor_shipping_profile_detail,
    vendor_shipping_rule_create,
    vendor_shipping_rule_detail,
    vendor_shipping_cost_preview,
)
from dzmart_app.api.message_views import (
    message_thread,
    conversations_list,
    unread_count,
    send_message,
)

# إنشاء الموجه (Router)
router = DefaultRouter()
router.register(r'suppliers', SupplierViewSet, basename='supplier')
router.register(r'shops', ShopViewSet, basename='shop')
router.register(r'categories', ProductCategoryViewSet, basename='category')
router.register(r'products', ProductViewSet, basename='product')
router.register(r'supplied-products', SuppliedProductViewSet, basename='suppliedproduct')
router.register(r'orders', OrderViewSet, basename='order')
router.register(r'ads', AdvertisementViewSet, basename='ad')

urlpatterns = [
    # مسارات Auth
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/vendor/register/', VendorRegisterView.as_view(), name='vendor-register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/refresh/', RateLimitedTokenRefreshView.as_view(), name='token_refresh'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/me/', MeView.as_view(), name='me'),

    # مسارات التوصيل — للمسؤول
    path('admin/delivery/plugins/', list_available_plugins, name='admin-delivery-plugins'),
    path('admin/delivery/plugins/<str:provider_id>/toggle/', toggle_plugin, name='admin-toggle-plugin'),

    # مسارات التوصيل — للبائع
    path('vendor/delivery/', vendor_delivery_list, name='vendor-delivery-list'),
    path('vendor/delivery/<str:provider_id>/save/', vendor_delivery_save, name='vendor-delivery-save'),
    path('vendor/delivery/<str:provider_id>/delete/', vendor_delivery_delete, name='vendor-delivery-delete'),
    path('vendor/delivery/<str:provider_id>/test-connection/', test_provider_connection, name='vendor-delivery-test-connection'),

    # Shipping Profiles & Rates (for vendors)
    path('vendor/shipping-profiles/', vendor_shipping_profiles, name='vendor-shipping-profiles'),
    path('vendor/shipping-profiles/create/', vendor_shipping_profile_create, name='vendor-shipping-profile-create'),
    path('vendor/shipping-profiles/<int:profile_id>/', vendor_shipping_profile_detail, name='vendor-shipping-profile-detail'),
    path('vendor/shipping-profiles/<int:profile_id>/rules/', vendor_shipping_rule_create, name='vendor-shipping-rule-create'),
    path('vendor/shipping-profiles/<int:profile_id>/rules/<int:rule_id>/', vendor_shipping_rule_detail, name='vendor-shipping-rule-detail'),

    # Shipping rates preview
    path('vendor/shipping-cost-preview/', vendor_shipping_cost_preview, name='vendor-shipping-cost-preview'),
    path('vendor/delivery/test-connection/', test_provider_connection, name='vendor-delivery-test-connection'),

    # شحن طلبات البائع وطباعة الملصقات
    path('vendor/orders/sync-all/', sync_all_orders_carrier_statuses, name='vendor-orders-sync-all'),
    path('vendor/orders/<int:order_id>/ship/', ship_vendor_order, name='vendor-order-ship'),
    path('vendor/orders/<int:order_id>/label/', order_shipping_label, name='vendor-order-label'),
    path('vendor/orders/labels-bulk/', bulk_shipping_labels, name='vendor-orders-labels-bulk'),
    path('vendor/orders/<int:order_id>/sync/', sync_order_carrier_status, name='vendor-order-sync'),
    path('vendor/orders/<int:order_id>/update-shipment/', update_order_shipment, name='vendor-order-update-shipment'),
    path('vendor/orders/<int:order_id>/cancel-shipment/', cancel_order_shipment, name='vendor-order-cancel-shipment'),

    # المراسلة بين الإدارة والبائعين
    path('messages/thread/', message_thread, name='message-thread'),
    path('messages/conversations/', conversations_list, name='message-conversations'),
    path('messages/unread-count/', unread_count, name='message-unread-count'),
    path('messages/', send_message, name='message-send'),

    # إعدادات متجر البائع الحالي
    path('vendor/shop/', VendorShopView.as_view(), name='vendor-shop'),

    # سعر الشحن — للمتجر (Checkout)
    path('delivery/shipping-cost/', get_shipping_cost, name='shipping-cost'),

    # السلة المهجورة
    path('abandoned/capture/', capture_upsert, name='abandoned-capture'),
    path('vendor/abandoned/', vendor_abandoned_list, name='vendor-abandoned-list'),
    path('vendor/abandoned/<int:record_id>/action/', vendor_abandoned_action, name='vendor-abandoned-action'),

    # اشتراك البائع (تنبيه فقط لا حجب)
    path('vendor/subscription/', vendor_subscription, name='vendor-subscription'),

    # تكاملات البائع — جوجل شيت
    path('vendor/sheet/test/', vendor_sheet_test, name='vendor-sheet-test'),

    # ملف العميل — المتاجر التي يتابعها + تغذية الرئيسية
    path('customer/follows/', customer_follows, name='customer-follows'),
    path('customer/following-feed/', customer_following_feed, name='customer-following-feed'),

    # تقارير البائع
    path('vendor/reports/', vendor_reports, name='vendor-reports'),

    # إعدادات الموقع العامة (الفوتر)
    path('site-config/', site_config, name='site-config'),
    path('geo/reference/', geo_reference, name='geo-reference'),

    # فريق البائع (المساعدون)
    path('vendor/team/', vendor_team_list, name='vendor-team-list'),
    path('vendor/team/create/', vendor_team_create, name='vendor-team-create'),
    path('vendor/team/<int:staff_id>/toggle/', vendor_team_toggle, name='vendor-team-toggle'),
    path('vendor/team/<int:staff_id>/set-role/', vendor_team_set_role, name='vendor-team-set-role'),
    path('vendor/team/<int:staff_id>/delete/', vendor_team_delete, name='vendor-team-delete'),
    path('vendor/team/assign/', vendor_team_assign, name='vendor-team-assign'),

    # مسارات الموارد
    path('', include(router.urls)),
]