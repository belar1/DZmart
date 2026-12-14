# -*- coding: utf-8 -*-
"""
API views لنظام شركات التوصيل
"""
import os
import re
from typing import Optional

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from django.conf import settings
from django.shortcuts import get_object_or_404

from dzmart_app.models import (
    DeliveryProvider, VendorDeliverySetting, Supplier,
    ShippingProfile, ShippingRule,
)
from dzmart_app.delivery import get_all_providers, instantiate_provider
from dzmart_app.api.serializers import (
    ShippingProfileSerializer, ShippingProfileCreateSerializer,
    ShippingRuleSerializer, ShippingRuleCreateSerializer,
)


def _normalize_dz_phone(raw) -> str:
    """
    توحيد رقم الهاتف الجزائري إلى الصيغة المطلوبة لدى شركات التوصيل
    (Ecotrack / Procolis): أرقام فقط، 10 خانات تبدأ بـ 0 — بدون +213.
    أمثلة: +213662123456 أو 00213662123456 أو 662123456 → 0662123456
    """
    digits = re.sub(r'\D', '', str(raw or ''))
    if digits.startswith('00213'):
        digits = digits[5:]
    elif digits.startswith('213'):
        digits = digits[3:]
    if len(digits) == 9:
        digits = '0' + digits
    return digits


def _logo_url_with_version(filename: str) -> str:
    """
    رابط الشعار + بصمة الإصدار (mtime) حتى يتجدد كاش المتصفح
    تلقائياً عند استبدال ملف الشعار بمحتوى جديد بنفس الاسم.
    """
    url = f"{settings.STATIC_URL}delivery/{filename}"
    try:
        mtime = os.path.getmtime(
            os.path.join(settings.BASE_DIR, 'assets', 'delivery', filename)
        )
        return f"{url}?v={int(mtime)}"
    except OSError:
        return url


def _logo_urls_from_registry():
    """
    خريطة provider_id → رابط الشعار من الملفات الثابتة (assets/delivery/)
    الشعارات جزء من الكود وليست ملفات media مرفوعة، لأن مجلد media/
    غير مرفوع إلى git وبالتالي غير موجود في بيئة الإنتاج.
    """
    return {
        p['id']: _logo_url_with_version(p['logo'].rsplit('/', 1)[-1])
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
    from dzmart_app.delivery import get_provider_class
    cls = get_provider_class(provider_id)
    return cls.required_fields if cls else []


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_delivery_save(request, provider_id):
    """
    البائع يحفظ مفاتيح API الخاصة به لشركة توصيل
    Body: {"token": "xxx", "key": "yyy", "is_enabled": true}
    التفعيل يُرفض إن نقص أي حقل إلزامي من تعريف الدرايفر — بلا تحقق
    كانت الشركات تُفعَّل فارغة وتفشل الشحنة لاحقاً بعيداً عن العين.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)

    provider = get_object_or_404(DeliveryProvider, provider_id=provider_id, is_active=True)

    is_enabled = request.data.get('is_enabled', True)
    # كل الحقول الأخرى هي credentials
    credentials = {k: v for k, v in request.data.items() if k != 'is_enabled'}

    if is_enabled:
        from dzmart_app.delivery import get_provider_class
        cls = get_provider_class(provider.provider_id)
        missing = [
            field.get('label') or field['key']
            for field in (cls.required_fields if cls else [])
            if not str(credentials.get(field['key']) or '').strip()
        ]
        if missing:
            return Response(
                {'error': f"أكمل الحقول الإلزامية أولاً: {'، '.join(missing)}"},
                status=400,
            )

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


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def test_provider_connection(request, provider_id):
    """
    اختبار اتصال بمفاتيح النموذج قبل الحفظ — أو بالمحفوظة إن جاء الجسم فارغاً.
    Body (اختياري): {"token": ..., "url": ...} حسب حقول الشركة
    """
    from dzmart_app.delivery import get_provider_class

    cls = get_provider_class(provider_id)
    if not cls or not hasattr(cls, 'verify_connection'):
        return Response(
            {'ok': False, 'message': 'هذه الشركة لا تدعم اختبار الاتصال'},
            status=400,
        )

    creds = {
        k: v for k, v in request.data.items()
        if k not in ('is_enabled',) and v not in (None, '')
    }
    if not creds:
        qs = VendorDeliverySetting.objects.filter(provider__provider_id=provider_id)
        supplier = _get_supplier(request)
        if supplier:
            qs = qs.filter(supplier=supplier)
        setting = qs.first()
        creds = setting.credentials if setting else {}

    if not creds:
        return Response(
            {'ok': False, 'message': 'لا توجد مفاتيح — أدخلها أولاً'},
            status=400,
        )

    provider_obj = instantiate_provider(provider_id, creds)
    if not provider_obj:
        return Response({'ok': False, 'message': 'إضافة غير موجودة'}, status=400)
    return Response(provider_obj.verify_connection())


def _shipment_provider_for(request, shipment):
    """provider instance من مفاتيح البائع المحفوظة"""
    from dzmart_app.delivery import get_provider_class
    qs = VendorDeliverySetting.objects.filter(
        provider=shipment.provider, is_enabled=True
    )
    supplier = _get_supplier(request)
    if supplier:
        qs = qs.filter(supplier=supplier)
    setting = qs.first()
    credentials = setting.credentials if setting else {}
    cls = get_provider_class(shipment.provider.provider_id)
    if not cls:
        return None
    return instantiate_provider(shipment.provider.provider_id, credentials)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_order_shipment(request, order_id):
    """
    دفع تعديلات بيانات الشحنة إلى الشركة (الهاتف/العنوان/البلدية).
    تعمل فقط قبل قفل الطرد لديها — وإلا يرجع خطأ الشركة كما هو.
    """
    order, _supplier = _order_for_vendor(request, order_id)
    if order is None:
        return Response({'error': 'هذا الطلب لا يحتوي منتجاتك'}, status=403)
    shipment = getattr(order, 'shipment', None)
    if not shipment:
        return Response({'error': 'لم تُنشأ شحنة لهذا الطلب بعد'}, status=404)

    provider_obj = _shipment_provider_for(request, shipment)
    if not provider_obj or not hasattr(type(provider_obj), 'update_shipment'):
        return Response(
            {'error': f'{shipment.provider.name} لا تدعم تعديل الشحنة عبر API'},
            status=400,
        )

    result = provider_obj.update_shipment(shipment.tracking_id, {
        'client_name': request.data.get('client_name'),
        'phone': request.data.get('phone'),
        'address': request.data.get('address'),
        'commune': request.data.get('commune'),
        'wilaya_id': _wilaya_code_from_name(order.shipping_wilaya),
    })
    if not result.get('success'):
        return Response(
            {'error': 'فشل تحديث الشحنة لدى الشركة', 'details': result.get('error')},
            status=502,
        )
    return Response({'success': True})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_order_shipment(request, order_id):
    """
    إلغاء الشحنة لدى الشركة وإرجاع الطلب إلى "مؤكد".
    ترفضه الشركة إن غادر الطرد مرحلة التحضير.
    """
    from dzmart_app.models import OrderStatus

    order, _supplier = _order_for_vendor(request, order_id)
    if order is None:
        return Response({'error': 'هذا الطلب لا يحتوي منتجاتك'}, status=403)
    shipment = getattr(order, 'shipment', None)
    if not shipment:
        return Response({'error': 'لم تُنشأ شحنة لهذا الطلب بعد'}, status=404)

    provider_obj = _shipment_provider_for(request, shipment)
    if not provider_obj or not hasattr(type(provider_obj), 'delete_shipment'):
        return Response(
            {'error': f'{shipment.provider.name} لا تدعم إلغاء الشحنة عبر API — '
                      f'ألغها من لوحة الشركة'},
            status=400,
        )

    result = provider_obj.delete_shipment(shipment.tracking_id)
    if not result.get('success'):
        return Response(
            {'error': 'فشل الإلغاء لدى الشركة', 'details': result.get('error')},
            status=502,
        )
    shipment.delete()
    order.status = OrderStatus.CONFIRMED
    order.save(update_fields=['status', 'modified_on'])
    # الشيت الحي: الحالة تعود مؤكداً ورقم التتبع يُمسح
    from dzmart_app.api.views import sync_order_to_sheet
    sync_order_to_sheet(order)
    return Response({'success': True, 'message': 'أُلغيت الشحنة وعاد الطلب إلى "مؤكد"'})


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
    # يقبل أيضاً اسم الولاية كما تختاره الواجهة ويحوّله لكود رقمي
    if not wilaya_id and request.query_params.get('wilaya'):
        wilaya_id = _wilaya_code_from_name(request.query_params.get('wilaya'))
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

    # 1) أولوية لأسعار البائع اليدوية (ملف الشحن) — إن وُجدت
    if supplier_id:
        try:
            supplier_obj = Supplier.objects.get(pk=int(supplier_id))
            vendor_fee = _vendor_shipping_fee(supplier_obj, int(wilaya_id), delivery_type)
            if vendor_fee is not None:
                if vendor_fee == 0 and not _vendor_rule_enabled(supplier_obj, int(wilaya_id), delivery_type):
                    # الولاية معطّلة من البائع = غير مدعومة لدى هذا المورّد
                    return Response([])
                return Response([{
                    'provider_id': 'vendor_profile',
                    'provider_name': 'أسعار البائع',
                    'cost': vendor_fee,
                    'delivery_type': delivery_type,
                    'source': 'vendor_profile',
                }])
        except (Supplier.DoesNotExist, ValueError, TypeError):
            pass

    # 2) الاحتياط: الاستعلام من API شركة التوصيل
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
                'source': 'carrier_api',
            })

    return Response(results)


# ==============================================================
# 4. للبائع: شحن طلباته وطباعة ملصقات الشحن
# ==============================================================

def _order_for_vendor(request, order_id):
    """يجلب الطلب مع التحقق من أن البائع يملك سطراً فيه (أو مسؤول)"""
    from dzmart_app.models import Order

    order = get_object_or_404(Order, pk=order_id)
    supplier = _get_supplier(request)
    if supplier:
        if not order.lines.filter(supplier=supplier).exists():
            return None, None
    elif not request.user.is_staff:
        return None, None
    return order, supplier


def _vendor_rule_enabled(
    supplier: Supplier, wilaya_id: int, delivery_type: str,
) -> bool:
    """هل فعل البائع هذا النوع لهذه الولاية؟"""
    profile = (
        ShippingProfile.objects
        .filter(supplier=supplier, is_default=True, is_active=True)
        .prefetch_related('rules')
        .first()
    )
    if not profile:
        profile = (
            ShippingProfile.objects
            .filter(supplier=supplier, is_active=True)
            .prefetch_related('rules')
            .first()
        )
    if not profile:
        return False
    rule = next((r for r in profile.rules.all() if r.wilaya_id == int(wilaya_id)), None)
    if not rule:
        return False
    if delivery_type == 'desk':
        return bool(rule.stop_desk_enabled)
    return bool(rule.home_enabled)


def _vendor_shipping_fee(
    supplier: Supplier, wilaya_id: int, delivery_type: str,
) -> Optional[float]:
    """
    سعر البائع اليدوي من ملفه الافتراضي للشحن — الأولوية على API الشركة.
    يرجع None فقط إذا لم يضبط البائع أي سعر (فنلجأ للشركة)،
    ويرجع 0.0 إذا عطّل البائع الولاية/النوع صراحة (ولاية غير مدعومة).
    """
    profile = (
        ShippingProfile.objects
        .filter(supplier=supplier, is_default=True, is_active=True)
        .prefetch_related('rules')
        .first()
    )
    if not profile:
        profile = (
            ShippingProfile.objects
            .filter(supplier=supplier, is_active=True)
            .prefetch_related('rules')
            .first()
        )
    if not profile:
        return None
    rule = next((r for r in profile.rules.all() if r.wilaya_id == int(wilaya_id)), None)
    if not rule:
        return None
    if delivery_type == 'desk':
        if not rule.stop_desk_enabled:
            return 0.0
        return float(rule.stop_desk_price)
    if not rule.home_enabled:
        return 0.0
    return float(rule.home_price)


def _wilaya_code_from_name(wilaya_name: str):
    """استخراج كود الولاية من صيغة المتجر '01 - أدرار' أو رقم مباشر"""
    if not wilaya_name:
        return None
    part = str(wilaya_name).split(' - ')[0].strip()
    return int(part) if part.isdigit() else None


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ship_vendor_order(request, order_id):
    """
    إرسال الطلب لشركة التوصيل وإنشاء الشحنة
    Body: {"provider_id": "ecotrack_dhd", "delivery_type": "home"|"desk"}
    """
    from dzmart_app.models import OrderShipment, OrderStatus

    order, supplier = _order_for_vendor(request, order_id)
    if order is None:
        return Response({'error': 'هذا الطلب لا يحتوي منتجاتك'}, status=403)

    if getattr(order, 'shipment', None):
        return Response(
            {'error': 'الطلب مشحون مسبقاً', 'tracking_id': order.shipment.tracking_id},
            status=400,
        )

    provider_id = request.data.get('provider_id')
    delivery_type = request.data.get('delivery_type', 'home')
    setting_qs = VendorDeliverySetting.objects.filter(
        provider__provider_id=provider_id or '',
        is_enabled=True,
        provider__is_active=True,
    ).select_related('provider')
    if supplier:
        setting_qs = setting_qs.filter(supplier=supplier)
    setting = setting_qs.first()
    if not setting:
        return Response({'error': 'شركة التوصيل غير مفعّلة أو غير مهيأة لحسابك'}, status=400)

    provider_obj = instantiate_provider(provider_id, setting.credentials)
    if not provider_obj:
        return Response({'error': 'إضافة غير موجودة في النظام'}, status=400)

    product_names = '، '.join(l.product.name for l in order.lines.all()[:3])
    wilaya_code = request.data.get('wilaya_id') or _wilaya_code_from_name(order.shipping_wilaya)
    if not wilaya_code:
        return Response({'error': 'تعذّر تحديد كود الولاية'}, status=400)

    result = provider_obj.create_shipment({
        'external_id': order.pk,
        'client_name': str(order.customer),
        'phone': _normalize_dz_phone(order.shipping_phone),
        'address': order.shipping_address,
        'commune': order.shipping_city,
        'wilaya_id': wilaya_code,
        'total': order.total_price,
        'note': order.customer_notes,
        'product_name': product_names,
        'delivery_type': delivery_type,
    })

    tracking = result.get('tracking') or ''
    if not result.get('success') or not tracking:
        return Response(
            {'error': 'فشل إنشاء الشحنة لدى شركة التوصيل', 'details': result.get('error')},
            status=502,
        )

    shipment = OrderShipment.objects.create(
        order=order,
        provider=setting.provider,
        delivery_type=delivery_type,
        tracking_id=tracking,
        raw_response=result.get('raw') or {},
    )
    order.status = OrderStatus.SHIPPED
    order.save(update_fields=['status', 'modified_on'])
    # الشيت الحي: صف الطلب يتحدث تلقائياً — تم الشحن + رقم التتبع + اسم الشركة
    from dzmart_app.api.views import sync_order_to_sheet
    sync_order_to_sheet(order)

    return Response({
        'success': True,
        'tracking_id': shipment.tracking_id,
        'provider_name': setting.provider.name,
        'has_label': hasattr(type(provider_obj), 'get_label'),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def order_shipping_label(request, order_id):
    """
    طباعة ملصق الشحن (PDF بصيغة base64) — متاح لشركات Ecotrack فقط
    """
    order, _supplier = _order_for_vendor(request, order_id)
    if order is None:
        return Response({'error': 'هذا الطلب لا يحتوي منتجاتك'}, status=403)

    shipment = getattr(order, 'shipment', None)
    if not shipment:
        return Response({'error': 'لم تُنشأ شحنة لهذا الطلب بعد'}, status=404)

    from dzmart_app.delivery import get_provider_class
    cls = get_provider_class(shipment.provider.provider_id)
    if not hasattr(cls, 'get_label'):
        return Response(
            {'error': f'{shipment.provider.name} لا تدعم طباعة الملصق عبر API'},
            status=400,
        )

    credentials = {}
    qs = VendorDeliverySetting.objects.filter(provider=shipment.provider)
    if _get_supplier(request):
        qs = qs.filter(supplier=_get_supplier(request))
    setting = qs.first()
    if setting:
        credentials = setting.credentials

    provider_obj = instantiate_provider(shipment.provider.provider_id, credentials)
    if not provider_obj:
        return Response({'error': 'إضافة غير موجودة في النظام'}, status=400)

    result = provider_obj.get_label(shipment.tracking_id)
    if not result.get('success'):
        return Response({'error': 'تعذّر جلب الملصق', 'details': result.get('error')}, status=502)
    return Response(result)


MAX_BULK_LABELS = 50


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def bulk_shipping_labels(request):
    """
    طباعة جماعية: يجلب ملصقات عدة طلبات ويدمجها في PDF واحد.
    Body: {"order_ids": [..]} — بحد أقصى 50 طلباً في الدفعة.
    يرجع {"pdf_base64": ..., "merged": n, "failed": [{order_id, error}]}
    — الطلبات الفاشلة لا تُسقط الدفعة، تُذكر في القائمة.
    """
    import base64
    from io import BytesIO
    from pypdf import PdfReader, PdfWriter

    order_ids = request.data.get('order_ids') or []
    if not isinstance(order_ids, list) or not order_ids:
        return Response({'error': 'order_ids مطلوب'}, status=400)
    order_ids = list(dict.fromkeys(order_ids))[:MAX_BULK_LABELS]

    writer = PdfWriter()
    merged, failed = 0, []
    from django.http import Http404
    for oid in order_ids:
        try:
            try:
                order, _supplier = _order_for_vendor(request, oid)
            except Http404:
                failed.append({'order_id': oid, 'error': 'الطلب غير موجود'})
                continue
            if order is None:
                failed.append({'order_id': oid, 'error': 'غير مسموح'})
                continue
            shipment = getattr(order, 'shipment', None)
            if not shipment or not shipment.tracking_id:
                failed.append({'order_id': oid, 'error': 'لا شحنة'})
                continue

            from dzmart_app.delivery import get_provider_class
            cls = get_provider_class(shipment.provider.provider_id)
            if not cls or not hasattr(cls, 'get_label'):
                failed.append({'order_id': oid, 'error': f'{shipment.provider.name} بلا ملصق'})
                continue

            qs = VendorDeliverySetting.objects.filter(provider=shipment.provider, is_enabled=True)
            supplier = _get_supplier(request)
            if supplier:
                qs = qs.filter(supplier=supplier)
            setting = qs.first()
            provider_obj = instantiate_provider(
                shipment.provider.provider_id,
                setting.credentials if setting else {})
            if not provider_obj:
                failed.append({'order_id': oid, 'error': 'إعدادات الشركة ناقصة'})
                continue

            result = provider_obj.get_label(shipment.tracking_id)
            pdf_b64 = result.get('pdf_base64') or result.get('label_base64')
            if not result.get('success') or not pdf_b64:
                failed.append({'order_id': oid, 'error': result.get('error') or 'تعذّر جلب الملصق'})
                continue

            reader = PdfReader(BytesIO(base64.b64decode(pdf_b64)))
            for page in reader.pages:
                writer.add_page(page)
            merged += 1
        except Exception as exc:  # فشل طلب واحد لا يُسقط الدفعة
            failed.append({'order_id': oid, 'error': str(exc)[:120]})

    if merged == 0:
        return Response({'error': 'لم ينجح أي ملصق', 'failed': failed}, status=502)

    buf = BytesIO()
    writer.write(buf)
    return Response({
        'pdf_base64': base64.b64encode(buf.getvalue()).decode(),
        'merged': merged,
        'failed': failed,
    })


def _carrier_provider_for(request, shipment):
    """ينشئ كائن شركة التوصيل من إعدادات البائع لمزامنة الحالة"""
    from dzmart_app.delivery import get_provider_class
    qs = VendorDeliverySetting.objects.filter(provider=shipment.provider, is_enabled=True)
    supplier = _get_supplier(request)
    if supplier:
        qs = qs.filter(supplier=supplier)
    setting = qs.first()
    credentials = setting.credentials if setting else {}
    cls = get_provider_class(shipment.provider.provider_id)
    if not cls or not hasattr(cls, 'track_shipment'):
        return None
    return instantiate_provider(shipment.provider.provider_id, credentials)


def _apply_carrier_status(order, result):
    """يحدّث حالة الطلب من حالة الشركة إن كانت نهائية (تسليم/إرجاع) — يرجع (تغيّر؟)"""
    new_status = result.get('status')
    if new_status in ('delivered', 'returned') and new_status != order.status:
        order.status = new_status
        order.save(update_fields=['status', 'modified_on'])
        # الشيت الحي: الحالة النهائية (تسليم/إرجاع) تصل لشيت البائع تلقائياً
        from dzmart_app.api.views import sync_order_to_sheet
        sync_order_to_sheet(order)
        return True
    return False


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sync_order_carrier_status(request, order_id):
    """مزامنة حالة طلب واحد من شركة التوصيل (تسليم / إرجاع)"""
    order, _supplier = _order_for_vendor(request, order_id)
    if order is None:
        return Response({'error': 'هذا الطلب لا يحتوي منتجاتك'}, status=403)
    shipment = getattr(order, 'shipment', None)
    if not shipment:
        return Response({'error': 'لم تُنشأ شحنة لهذا الطلب بعد'}, status=404)

    provider_obj = _carrier_provider_for(request, shipment)
    if not provider_obj:
        return Response({'error': f'{shipment.provider.name} لا تدعم التتبع عبر API'}, status=400)

    result = provider_obj.track_shipment(shipment.tracking_id)
    if not result.get('success'):
        return Response({'error': 'فشل جلب الحالة من الشركة', 'details': result.get('error')}, status=502)

    changed = _apply_carrier_status(order, result)
    return Response({
        'success': True,
        'order_status': order.status,
        'carrier_activity': result.get('carrier_activity', ''),
        'changed': changed,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sync_all_orders_carrier_statuses(request):
    """
    مزامنة كل طلبات البائع المشحونة التي ما زالت في الطريق.
    يجلب حالتها من شركة التوصيل ويحدّث المسلَّم والمرتجع تلقائياً.
    """
    from dzmart_app.models import Order

    supplier = _get_supplier(request)
    qs = Order.objects.filter(status='shipped', shipment__isnull=False).distinct()
    if supplier:
        qs = qs.filter(lines__supplier=supplier)
    elif not request.user.is_staff:
        return Response({'error': 'لستَ بائعاً'}, status=403)

    results = {'checked': 0, 'updated': 0, 'delivered': 0, 'returned': 0, 'failed': 0}
    for order in qs.select_related('shipment', 'shipment__provider'):
        provider_obj = _carrier_provider_for(request, order.shipment)
        if not provider_obj:
            continue
        results['checked'] += 1
        try:
            result = provider_obj.track_shipment(order.shipment.tracking_id)
        except Exception:
            results['failed'] += 1
            continue
        if not result.get('success'):
            results['failed'] += 1
            continue
        if _apply_carrier_status(order, result):
            results['updated'] += 1
            results[result['status']] = results.get(result['status'], 0) + 1
    return Response({'success': True, **results})


# ==============================================================
# 5. Shipping Profiles & Rates (for vendors)
# ==============================================================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def vendor_shipping_profiles(request):
    """
    List vendor's shipping profiles with their rules.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)
    
    profiles = ShippingProfile.objects.filter(supplier=request.user.supplier).prefetch_related('rules')
    serializer = ShippingProfileSerializer(profiles, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_shipping_profile_create(request):
    """
    Create a new shipping profile for the vendor.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)
    
    serializer = ShippingProfileCreateSerializer(data=request.data)
    if serializer.is_valid():
        profile = serializer.save(supplier=request.user.supplier)
        return Response(ShippingProfileSerializer(profile).data, status=201)
    return Response(serializer.errors, status=400)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def vendor_shipping_profile_detail(request, profile_id):
    """
    Get, update, or delete a shipping profile.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)
    
    profile = get_object_or_404(ShippingProfile, id=profile_id, supplier=request.user.supplier)
    
    if request.method == 'GET':
        serializer = ShippingProfileSerializer(profile)
        return Response(serializer.data)
    
    elif request.method == 'PUT':
        serializer = ShippingProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(ShippingProfileSerializer(profile).data)
        return Response(serializer.errors, status=400)
    
    elif request.method == 'DELETE':
        if profile.is_default:
            return Response({'error': 'لا يمكن حذف الملف الافتراضي'}, status=400)
        profile.delete()
        return Response({'success': True})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_shipping_rule_create(request, profile_id):
    """
    Add a shipping rule (wilaya pricing) to a shipping profile.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)
    
    profile = get_object_or_404(ShippingProfile, id=profile_id, supplier=request.user.supplier)
    
    serializer = ShippingRuleCreateSerializer(data=request.data)
    if serializer.is_valid():
        rule = serializer.save(profile=profile)
        return Response(ShippingRuleSerializer(rule).data, status=201)
    return Response(serializer.errors, status=400)


@api_view(['PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def vendor_shipping_rule_detail(request, profile_id, rule_id):
    """
    Update or delete a shipping rule.
    """
    supplier = _get_supplier(request)
    if not supplier:
        return Response({'error': 'لا يوجد حساب بائع'}, status=403)
    
    profile = get_object_or_404(ShippingProfile, id=profile_id, supplier=request.user.supplier)
    rule = get_object_or_404(ShippingRule, id=rule_id, profile=profile)
    
    if request.method == 'PUT':
        serializer = ShippingRuleCreateSerializer(rule, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(ShippingRuleSerializer(rule).data)
        return Response(serializer.errors, status=400)
    
    elif request.method == 'DELETE':
        rule.delete()
        return Response({'success': True})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def test_provider_connection(request, provider_id):
    """
    Test connection with provider credentials before saving — or with saved ones if body is empty.
    Body (optional): {"token": ..., "url": ...} depending on provider fields.
    """
    from dzmart_app.delivery import get_provider_class
    
    cls = get_provider_class(provider_id)
    if not cls or not hasattr(cls, 'verify_connection'):
        return Response(
            {'ok': False, 'message': 'هذه الشركة لا تدعم اختبار الاتصال'},
            status=400,
        )
    
    creds = {
        k: v for k, v in request.data.items()
        if k not in ('is_enabled',) and v not in (None, '')
    }
    if not creds:
        qs = VendorDeliverySetting.objects.filter(provider__provider_id=provider_id)
        supplier = _get_supplier(request)
        if supplier:
            qs = qs.filter(supplier=supplier)
        setting = qs.first()
        creds = setting.credentials if setting else {}
    
    if not creds:
        return Response(
            {'ok': False, 'message': 'لا توجد مفاتيح — أدخلها أولاً'},
            status=400,
        )
    
    provider_obj = instantiate_provider(provider_id, creds)
    if not provider_obj:
        return Response({'ok': False, 'message': 'إضافة غير موجودة في النظام'}, status=400)
    
    return Response(provider_obj.verify_connection())


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_shipping_cost_preview(request):
    """
    Preview shipping cost for a wilaya without creating an order.
    Body: {"wilaya_id": 16, "delivery_type": "home", "provider_id": "ecotrack_dhd"}
    """
    wilaya_id = request.data.get('wilaya_id')
    delivery_type = request.data.get('delivery_type', 'home')
    provider_id = request.data.get('provider_id')
    
    if not wilaya_id:
        return Response({'error': 'wilaya_id مطلوب'}, status=400)
    
    # Get provider from saved settings or body
    provider_id = request.data.get('provider_id')
    if not provider_id:
        return Response({'error': 'provider_id مطلوب'}, status=400)
    
    # Get credentials
    creds = {}
    if hasattr(request, 'data'):
        creds = {k: v for k, v in request.data.items() if k not in ('wilaya_id', 'delivery_type', 'provider_id')}
    
    if not creds:
        # Try to get from saved settings
        qs = VendorDeliverySetting.objects.filter(provider__provider_id=provider_id)
        supplier = _get_supplier(request)
        if supplier:
            qs = qs.filter(supplier=supplier)
        setting = qs.first()
        creds = setting.credentials if setting else {}
    
    if not creds:
        return Response({'error': 'لا توجد مفاتيح — أدخلها أولاً'}, status=400)
    
    provider_obj = instantiate_provider(provider_id, creds)
    if not provider_obj:
        return Response({'error': 'إضافة غير موجودة في النظام'}, status=400)
    
    # Get the wilaya_id from request data
    wilaya_id = request.data.get('wilaya_id')
    delivery_type = request.data.get('delivery_type', 'home')
    cost = provider_obj.get_shipping_cost(int(wilaya_id), delivery_type)
    
    return Response({'cost': cost, 'wilaya_id': int(wilaya_id)})