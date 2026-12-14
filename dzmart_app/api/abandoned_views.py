# -*- coding: utf-8 -*-
"""
السلة المهجورة — الالتقاط من المتجر + لوحة البائع.

الالتقاط (capture_upsert): يستدعيه الواجهة فقط عندما يكون الزبون مسجلاً —
نفس شرط إتمام الطلب — فيكون الزبون والبائع معروفين من الخادم، ولا يُقبل
معرف البائع أو المنتج من المتصفح إلا بعد التحقق من ملكيته.

«المهجور» حالة محسوبة لا مخزنة: أي سجل pending عمره أكثر من 30 دقيقة
يُعرض كمهجور في اللوحة — لا حاجة لمجدول يقلب الحالات.
"""
from django.utils import timezone
from django.db.models import Q, Sum
from rest_framework import status as http_status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from dzmart_app.models import AbandonedCheckout, Customer, Order, SuppliedProduct


ABANDONED_AFTER_MINUTES = 30
MAX_ITEMS = 20


def _supplier_for_user(user):
    return getattr(user, 'supplier', None)


def _is_abandoned(record):
    """السجل مهجور إذا تجاوز عمره الحد ولم يُتواصل معه بعد."""
    age = timezone.now() - record.modified_on
    return record.status == AbandonedCheckout.Status.PENDING and \
        age.total_seconds() > ABANDONED_AFTER_MINUTES * 60


def _record_payload(record):
    return {
        'id': record.pk,
        'customer_name': record.customer_name,
        'phone': record.phone,
        'wilaya': record.wilaya,
        'commune': record.commune,
        'address': record.address,
        'delivery_type': record.delivery_type,
        'items': record.items,
        'total_value': record.total_value,
        'status': record.status,
        'is_abandoned': _is_abandoned(record),
        'converted_order_id': record.converted_order_id,
        'created_on': record.created_on,
        'modified_on': record.modified_on,
    }


# ==============================================================
# الالتقاط — الواجهة ترسل ما كتبه الزبون (المستخدم مسجل دائماً)
# ==============================================================

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def capture_upsert(request):
    """
    UPSERT بمفتاح الجلسة: كل تعديل في النموذج داخل نفس التبويب يحدّث سجلاً واحداً.
    البائع يُستنتج من المنتج نفسه — لا يُقبل supplier_id من المتصفح.
    """
    user = request.user
    data = request.data or {}

    session_key = str(data.get('session_key') or '')[:64]
    if len(session_key) < 8:
        return Response({'error': 'session_key غير صالح'}, status=http_status.HTTP_400_BAD_REQUEST)

    # تحقق المنتجات: كل منتج يجب أن يكون معروضاً فعلاً — البائع يُستنتج منه
    raw_items = data.get('items') or []
    if not isinstance(raw_items, list) or not (1 <= len(raw_items) <= MAX_ITEMS):
        return Response({'error': 'محتوى السلة غير صالح'}, status=http_status.HTTP_400_BAD_REQUEST)

    verified = []
    for raw in raw_items:
        try:
            pid, sid = int(raw.get('product_id')), int(raw.get('supplier_id'))
            qty = max(1, min(999, int(raw.get('quantity') or 1)))
        except (TypeError, ValueError):
            return Response({'error': 'سطر غير صالح'}, status=http_status.HTTP_400_BAD_REQUEST)
        try:
            sp = SuppliedProduct.objects.select_related('product', 'supplier').get(
                product_id=pid, supplier_id=sid)
        except SuppliedProduct.DoesNotExist:
            return Response({'error': f'منتج غير معروف ({pid})'}, status=http_status.HTTP_400_BAD_REQUEST)
        verified.append({
            'product_id': sp.product_id,
            'supplier_id': sp.supplier_id,
            'name': sp.product.name[:200],
            'quantity': qty,
            'unit_price': float(sp.selling_price),
        })

    phone = str(data.get('phone') or '').strip()[:20]
    customer_name = str(data.get('customer_name') or '').strip()[:128]
    if phone and not phone.replace(' ', '').replace('+', '').isdigit():
        return Response({'error': 'هاتف غير صالح'}, status=http_status.HTTP_400_BAD_REQUEST)
    if not phone and not customer_name:
        # لا شيء يستحق الالتقاط بعد — لا اسم ولا هاتف
        return Response({'ok': True, 'skipped': True})

    try:
        customer = Customer.objects.get(user=user)
    except Customer.DoesNotExist:
        customer = Customer.objects.create(user=user)

    record, created = AbandonedCheckout.objects.update_or_create(
        # نطاق المفتاح لكل مستخدم: معرفة مفتاح شخص آخر لا تتيح العبث بسجلّه
        session_key=f"{user.pk}:{session_key}",
        defaults={
            # السلات متعددة البائعين: أول منتج يحدد البائع المالك
            'supplier_id': verified[0]['supplier_id'],
            'customer': customer,
            'customer_name': customer_name,
            'phone': phone,
            'wilaya': str(data.get('wilaya') or '')[:64],
            'commune': str(data.get('commune') or '')[:64],
            'address': str(data.get('address') or '')[:500],
            'delivery_type': data.get('delivery_type') if data.get('delivery_type') in ('home', 'desk') else 'home',
            'items': verified,
            # بعد فشل الطلب وإعادة المحاولة يرجع السجل "جديد"
            'status': AbandonedCheckout.Status.PENDING,
            'converted_order': None,
        },
    )
    record.recalc_total()
    record.save(update_fields=['total_value'])

    return Response({'ok': True, 'id': record.pk, 'created': created},
                    status=http_status.HTTP_200_OK if not created else http_status.HTTP_201_CREATED)


# ==============================================================
# لوحة البائع
# ==============================================================

def _stats(records):
    """إحصاءات اللوحة — المهجور محسوب من الوقت."""
    abandoned = [r for r in records if _is_abandoned(r)]
    contacted = [r for r in records if r.status == AbandonedCheckout.Status.CONTACTED]
    lost_value = sum(r.total_value for r in abandoned)
    return {
        'abandoned_count': len(abandoned),
        'contacted_count': len(contacted),
        'lost_value': lost_value,
        'abandoned_after_minutes': ABANDONED_AFTER_MINUTES,
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def vendor_abandoned_list(request):
    """قائمة سجلات البائع + الإحصاءات. البحث بالاسم أو الهاتف."""
    supplier = _supplier_for_user(request.user)
    if not supplier and not request.user.is_staff:
        return Response({'error': 'لا يوجد حساب بائع'}, status=http_status.HTTP_403_FORBIDDEN)

    qs = AbandonedCheckout.objects.select_related('converted_order')
    if supplier:
        qs = qs.filter(supplier=supplier)
    # المحوّل لطلب حقيقي يخرج من قائمة المهجورة (يراه البائع في الطلبات)
    qs = qs.exclude(status=AbandonedCheckout.Status.CONVERTED)

    search = (request.query_params.get('search') or '').strip()
    if search:
        qs = qs.filter(Q(customer_name__icontains=search) | Q(phone__icontains=search))

    records = list(qs[:500])
    payload = [_record_payload(r) for r in records]
    return Response({'records': payload, 'stats': _stats(records)})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_abandoned_action(request, record_id):
    """
    إجراءات البائع على سجل:
    - contact   : تم التواصل (يبقى في القائمة موسماً)
    - delete    : العميل ألغى الطلب نهائياً
    - converted : تحوّل لطلب حقيقي — يُمرر order_id بعد إنشائه من النموذج المعبأ
    """
    supplier = _supplier_for_user(request.user)
    try:
        record = AbandonedCheckout.objects.get(pk=record_id)
    except AbandonedCheckout.DoesNotExist:
        return Response({'error': 'غير موجود'}, status=http_status.HTTP_404_NOT_FOUND)
    if supplier and record.supplier_id != supplier.pk:
        return Response({'error': 'غير مسموح'}, status=http_status.HTTP_403_FORBIDDEN)

    action = request.data.get('action')
    if action == 'contact':
        record.status = AbandonedCheckout.Status.CONTACTED
        record.save(update_fields=['status', 'modified_on'])
    elif action == 'delete':
        record.delete()
        return Response({'ok': True, 'deleted': True})
    elif action == 'converted':
        order_id = request.data.get('order_id')
        if not order_id or not Order.objects.filter(pk=order_id).exists():
            return Response({'error': 'order_id غير صالح'}, status=http_status.HTTP_400_BAD_REQUEST)
        record.status = AbandonedCheckout.Status.CONVERTED
        record.converted_order_id = int(order_id)
        record.save(update_fields=['status', 'converted_order', 'modified_on'])
    else:
        return Response({'error': 'إجراء غير معروف'}, status=http_status.HTTP_400_BAD_REQUEST)
    return Response({'ok': True, **_record_payload(record)})
