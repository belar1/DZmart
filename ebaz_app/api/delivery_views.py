# -*- coding: utf-8 -*-
"""
API views لنظام شركات التوصيل
"""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from django.conf import settings
from django.shortcuts import get_object_or_404

from ebaz_app.models import DeliveryProvider, VendorDeliverySetting, Supplier
from ebaz_app.delivery import get_all_providers, instantiate_provider


def _logo_urls_from_registry():
    """
    خريطة provider_id → رابط الشعار من الملفات الثابتة (assets/delivery/)
    الشعارات جزء من الكود وليست ملفات media مرفوعة، لأن مجلد media/
    غير مرفوع إلى git وبالتالي غير موجود في بيئة الإنتاج.
    """
    return {
        p['id']: f"{settings.STATIC_URL}delivery/{p['logo'].rsplit('/', 1)[-1]}"
        for p in get_all_providers() if p.get('logo')
    }


# ==============================================================
# 1. للمسؤول: إدارة الإضافات المتاحة في الكود
# ==============================================================

@api_view(['GET'])
@permission_classes([IsAdminUser])
def list_available_plugins(request):
    """
    قائمة كل إضافات التوصيل الموجودة في الكود (Registry)
    مع حالتها في قاعدة البيانات (هل هي مفعّلة للبائعين؟)
    """
    all_plugins = get_all_providers()
    db_providers = {p.provider_id: p for p in DeliveryProvider.objects.all()}
    static_logos = _logo_urls_from_registry()

    result = []
    for plugin in all_plugins:
        db_obj = db_providers.get(plugin['id'])
        result.append({
            **plugin,
            "db_id": db_obj.pk if db_obj else None,
            "is_active": db_obj.is_active if db_obj else False,
            "logo_url": static_logos.get(plugin['id']) or (db_obj.logo.url if db_obj and db_obj.logo else None),
        })
    return Response(result)


@api_view(['POST'])
@permission_classes([IsAdminUser])
def toggle_plugin(request, provider_id):
    """
    تفعيل / تعطيل شركة توصيل على مستوى المنصة
    إذا لم تكن موجودة في DB تُنشأ تلقائياً من Registry
    """
    all_plugins = {p['id']: p for p in get_all_providers()}
    if provider_id not in all_plugins:
        return Response({'error': 'إضافة غير موجودة'}, status=404)

    plugin_info = all_plugins[provider_id]
    obj, created = DeliveryProvider.objects.get_or_create(
        provider_id=provider_id,
        defaults={
            'name': plugin_info['name'],
            'description': plugin_info['description'],
        }
    )
    obj.is_active = not obj.is_active
    obj.save()
    return Response({'provider_id': provider_id, 'is_active': obj.is_active})


# ==============================================================
# 2. للبائع: إدارة إعداداته الخاصة
# ==============================================================

def _get_supplier(request):
    try:
        supplier = request.user.supplier
        if not supplier.is_approved or not supplier.enabled:
            return None
        return supplier
    except Supplier.DoesNotExist:
        return None


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def vendor_delivery_list(request):
    """
    قائمة شركات التوصيل المتاحة (المفعّلة من المسؤول)
    مع حالة البائع الحالي (هل فعّلها؟ وما إعداداته؟)
    """
    # السماح للمدير (admin/superuser) بالعرض بدون supplier
    supplier = _get_supplier(request)
    if not supplier and not request.user.is_staff:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)

    active_providers = DeliveryProvider.objects.filter(is_active=True)
    static_logos = _logo_urls_from_registry()
    vendor_settings = {}
    if supplier:
        vendor_settings = {
            s.provider.provider_id: s  # إصلاح: استخدام provider_id كمفتاح
            for s in VendorDeliverySetting.objects.filter(supplier=supplier).select_related('provider')
        }

    result = []
    for provider in active_providers:
        setting = vendor_settings.get(provider.provider_id)  # إصلاح: بحث بالمعرف الصحيح
        result.append({
            'provider_id': provider.provider_id,
            'name': provider.name,
            'description': provider.description,
            'logo_url': static_logos.get(provider.provider_id) or (provider.logo.url if provider.logo else None),
            'required_fields': get_all_providers_info(provider.provider_id),
            'is_enabled': setting.is_enabled if setting else False,
            'is_configured': bool(setting and setting.credentials),
        })
    return Response(result)


def get_all_providers_info(provider_id):
    from ebaz_app.delivery import get_provider_class
    cls = get_provider_class(provider_id)
    return cls.required_fields if cls else []


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_delivery_save(request, provider_id):
    """
    البائع يحفظ مفاتيح API الخاصة به لشركة توصيل
    Body: {"token": "xxx", "key": "yyy", "is_enabled": true}
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)

    provider = get_object_or_404(DeliveryProvider, provider_id=provider_id, is_active=True)

    is_enabled = request.data.get('is_enabled', True)
    # كل الحقول الأخرى هي credentials
    credentials = {k: v for k, v in request.data.items() if k != 'is_enabled'}

    setting, _ = VendorDeliverySetting.objects.update_or_create(
        supplier=supplier,
        provider=provider,
        defaults={'credentials': credentials, 'is_enabled': is_enabled}
    )
    return Response({'success': True, 'is_enabled': setting.is_enabled})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def vendor_delivery_delete(request, provider_id):
    """إزالة إعدادات البائع لشركة توصيل (إلغاء التفعيل)"""
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)

    VendorDeliverySetting.objects.filter(
        supplier=supplier, provider__provider_id=provider_id
    ).delete()
    return Response({'success': True})


# ==============================================================
# 3. جلب سعر الشحن للمتجر (Checkout)
# ==============================================================

@api_view(['GET'])
def get_shipping_cost(request):
    """
    جلب سعر التوصيل
    Params: wilaya_id, delivery_type (home|desk), supplier_id
    """
    wilaya_id = request.query_params.get('wilaya_id')
    delivery_type = request.query_params.get('delivery_type', 'home')
    supplier_id = request.query_params.get('supplier_id')

    if not wilaya_id:
        return Response({'error': 'wilaya_id مطلوب'}, status=400)

    results = []

    # إن أرسل المتجر supplier_id نجلب شركات توصيله فقط
    settings_qs = VendorDeliverySetting.objects.filter(
        is_enabled=True,
        provider__is_active=True,
    )
    if supplier_id:
        settings_qs = settings_qs.filter(supplier_id=supplier_id)

    for setting in settings_qs.select_related('provider'):
        provider_obj = instantiate_provider(
            setting.provider.provider_id,
            setting.credentials
        )
        if provider_obj:
            cost = provider_obj.get_shipping_cost(int(wilaya_id), delivery_type)
            results.append({
                'provider_id': setting.provider.provider_id,
                'provider_name': setting.provider.name,
                'cost': cost,
                'delivery_type': delivery_type,
            })

    return Response(results)