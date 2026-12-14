# -*- coding: utf-8 -*-
"""
API Views لمتجر DZ MART
"""

from rest_framework import viewsets, status, filters
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.decorators import action, api_view, permission_classes, authentication_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend
import threading
from django.utils import timezone

from dzmart_app.api.permissions import IsSupplierOwner, IsAdminOrReadOnly, IsOrderOwner
from dzmart_app.models import (
    Supplier, Shop, SupplierShop, ShopStatus,
    ProductCategory, Product, ProductImage,
    SuppliedProduct,
    Order, OrderLine, Customer, Follow,
    Advertisement, SupplierStaff,
    Wilaya, Commune,
)
from dzmart_app.api.serializers import (
    SupplierSerializer,
    ShopSerializer,
    ProductCategorySerializer,
    ProductListSerializer,
    ProductDetailSerializer,
    ProductWriteSerializer,
    ProductImageSerializer,
    SuppliedProductSerializer,
    StockAdjustSerializer,
    OrderSerializer,
    OrderCreateSerializer,
    CustomerSerializer,
    AdvertisementSerializer,
)


def effective_supplier(request):
    """
    (البائع الفعلي، دور الموظف) — حسابات المساعدين تابعة لبائع:
    بائع حقيقي → (supplier, None). مساعد → (بائعه, 'orders'|'full').
    """
    user = request.user
    if hasattr(user, 'supplier'):
        return user.supplier, None
    staff = getattr(user, 'staff_of', None)
    if staff and staff.is_active:
        return staff.supplier, staff.role
    return None, None


# ==================== جوجل شيت ====================

def sync_order_to_sheet(order, action='update'):
    """مزامنة الطلب مع شيت التاجر — append عند الولادة و update عند كل تطور (حالة/تتبع).
    خيط منفصل لا يعمل أي مسار طلبات، وفشل المزامنة لا يؤثر على الطلب أبداً."""
    shop = order.shop
    if not (shop.google_sheet_enabled and shop.google_sheet_webhook_url):
        return
    threading.Thread(
        target=_sheet_post,
        args=(shop.google_sheet_webhook_url, shop.google_sheet_secret, order, action),
        daemon=True,
    ).start()


def _order_shipment_info(order):
    """(رقم التتبع، اسم شركة التوصيل) من شحنة الطلب إن وُجدت"""
    shipment = getattr(order, 'shipment', None)
    return (
        shipment.tracking_id if shipment else '',
        shipment.provider.name if shipment and shipment.provider else '',
    )


def _sheet_profit(order):
    """الربح الصافي في صف الشيت — صيغة المالك: الإجمالي − التوصيل − ثمن الشراء.
    التوصيل المطرح: الخصم الوحيد إن سجّله البائع بعد التسوية، وإلا قيمة التوصيل المثبتة في الطلب.
    المرتجع: خسارة الخصم الوحيد فقط (المنتج عاد للمخزون). بلا ثمن شراء لسطر = ربح مجهول (None)."""
    line_suppliers = {l.supplier_id for l in order.lines.all()}
    costs = {(sp.supplier_id, sp.product_id): float(sp.cost_price) for sp in
             SuppliedProduct.objects.filter(supplier_id__in=line_suppliers, cost_price__gt=0)}
    products_cost, profit_known = 0.0, True
    for line in order.lines.all():
        cost = costs.get((line.supplier_id, line.product_id))
        if cost:
            products_cost += cost * line.quantity
        else:
            profit_known = False
    if not profit_known:
        return None
    delivery_cost = float(order.carrier_deduction) if order.carrier_deduction is not None else float(order.delivery_price)
    if order.status == 'returned':
        return -round(delivery_cost, 2)
    return round(float(order.total_price) - delivery_cost - products_cost, 2)


def _sheet_post(url, secret, order, action='append'):
    """الإرسال الفعلي لشيت التاجر عبر تطبيق Apps Script"""
    try:
        import requests
        tracking, carrier = _order_shipment_info(order)
        customer_user = order.customer.user
        order_data = {
            'id': order.pk,
            'status': order.get_status_display(),
            'tracking_number': tracking,
            'carrier_name': carrier,
        }
        # الربح الصافي — صيغة المالك: الإجمالي − التوصيل − ثمن الشراء (لكل سطر بتكلفة مورّده)
        order_data['profit'] = _sheet_profit(order)
        if action != 'update':
            products, quantity, products_price = [], 0, 0.0
            for line in order.lines.select_related('product'):
                products.append(f'{line.product.name} × {line.quantity}')
                quantity += line.quantity
                products_price += float(line.line_total)
            order_data.update({
                'created_on': timezone.localtime(order.created_on).strftime('%Y-%m-%d %H:%M'),
                'customer': (customer_user.get_full_name() or customer_user.username) if customer_user else '',
                'phone': order.shipping_phone,
                'wilaya': order.shipping_wilaya,
                'city': order.shipping_city,
                'address': order.shipping_address,
                'products': ' + '.join(products),
                'quantity': quantity,
                'products_price': round(products_price, 2),
                'delivery_price': float(order.delivery_price),
                'total': float(order.total_price),
            })
        requests.post(url, json={'secret': secret, 'action': action, 'order': order_data}, timeout=10)
    except Exception:
        pass


# ==================== Supplier ====================

class SupplierViewSet(viewsets.ModelViewSet):
    """البائعون — القراءة للجميع، التعديل للمسؤول أو البائع نفسه"""
    queryset = Supplier.objects.filter(enabled=True, is_approved=True)
    serializer_class = SupplierSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description']
    ordering_fields = ['name', 'created_on']

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        if self.action in ['my_products', 'my_orders', 'my_orders_export', 'my_stats', 'adjust_stock']:
            return [IsAuthenticated()]
        return [IsAdminUser()]

    @action(detail=False, methods=['get'], url_path='me')
    def my_profile(self, request):
        """ملف البائع الحالي"""
        try:
            supplier = request.user.supplier
            if not supplier.is_approved or not supplier.enabled:
                return Response({'error': 'الحساب غير مفعل أو غير موافق عليه'}, status=status.HTTP_403_FORBIDDEN)
        except Supplier.DoesNotExist:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)
        serializer = SupplierSerializer(supplier, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='me/products')
    def my_products(self, request):
        """منتجات البائع الحالي"""
        try:
            supplier = request.user.supplier
            if not supplier.is_approved or not supplier.enabled:
                return Response({'error': 'الحساب غير مفعل'}, status=status.HTTP_403_FORBIDDEN)
        except Supplier.DoesNotExist:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)
        qs = supplier.supplied_products.select_related('product').all()
        serializer = SuppliedProductSerializer(qs, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='me/stats')
    def my_stats(self, request):
        """أرقام حقيقية للوحة تحكم البائع: منتجاته وطلباته ومخزونه المنخفض"""
        from django.utils import timezone

        try:
            supplier = request.user.supplier
            if not supplier.is_approved or not supplier.enabled:
                return Response({'error': 'الحساب غير مفعل'}, status=status.HTTP_403_FORBIDDEN)
        except Supplier.DoesNotExist:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)

        now = timezone.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        sp_qs = supplier.supplied_products.select_related('product')
        order_ids = OrderLine.objects.filter(supplier=supplier).values_list('order_id', flat=True)
        orders = Order.objects.filter(id__in=order_ids)

        # منتجات المخزون المنخفض (المتاح <= حد التنبيه) — الأسوأ أولاً
        low_stock = sorted(
            (sp for sp in sp_qs if sp.logical_count <= sp.alert_limit),
            key=lambda s: s.logical_count,
        )[:5]

        recent = []
        for o in orders.order_by('-created_on').select_related('customer')[:5]:
            line = o.lines.filter(supplier=supplier).first()
            recent.append({
                'id': o.id,
                'customer': str(o.customer),
                'wilaya': o.shipping_wilaya,
                'product': line.product.name if line else '',
                'price': float(line.line_total) if line else 0,
                'status': o.status,
                'date': o.created_on.date().isoformat(),
            })

        return Response({
            'total_products': sp_qs.count(),
            'today_orders': orders.filter(created_on__gte=today_start).count(),
            'month_orders': orders.filter(created_on__gte=month_start).count(),
            'low_stock_count': sum(1 for sp in sp_qs if sp.logical_count <= sp.alert_limit),
            'low_stock': [
                {'id': sp.id, 'name': sp.product.name, 'stock': sp.logical_count, 'alert': sp.alert_limit}
                for sp in low_stock
            ],
            'recent_orders': recent,
        })

    @action(detail=False, methods=['get'], url_path='me/orders')
    def my_orders(self, request):
        """طلبات البائع الحالي — أو الطلبات المسندة للمساعد"""
        supplier, staff_role = effective_supplier(request)
        if not supplier:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)
        if not staff_role and (not supplier.is_approved or not supplier.enabled):
            return Response(
                {'error': 'حسابك في انتظار موافقة الإدارة', 'pending_approval': True},
                status=status.HTTP_403_FORBIDDEN,
            )
        lines = OrderLine.objects.filter(
            supplier=supplier
        ).select_related('order', 'product').order_by('-order__created_on')
        orders_ids = lines.values_list('order_id', flat=True).distinct()
        orders = Order.objects.filter(id__in=orders_ids).prefetch_related('lines')
        if staff_role == 'orders':
            # مساعد الطلبات: طلباته المكلَّف بها فقط
            orders = orders.filter(assigned_to=request.user)
        # المساعد الكامل ('full'): كل طلبات بائعه — كما تفُّق التصميم
        serializer = OrderSerializer(orders, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='me/orders/export')
    def my_orders_export(self, request):
        """تصدير طلبات البائع إكسل — بنفس نطاق me/orders وبفلتر الحالة الاختياري"""
        import io as _io
        from urllib.parse import quote
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from django.http import HttpResponse

        supplier, staff_role = effective_supplier(request)
        if not supplier:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)
        if not staff_role and (not supplier.is_approved or not supplier.enabled):
            return Response(
                {'error': 'حسابك في انتظار موافقة الإدارة', 'pending_approval': True},
                status=status.HTTP_403_FORBIDDEN,
            )

        orders = Order.objects.filter(lines__supplier=supplier).distinct().prefetch_related('lines__product')
        if staff_role == 'orders':
            orders = orders.filter(assigned_to=request.user)
        ids_param = request.query_params.get('ids')
        status_param = request.query_params.get('status')
        if ids_param:
            # التحديد يدوياً يتقدم على فلتر الحالة — وبنطاق البائع دائماً (آمن)
            id_list = [int(v) for v in ids_param.split(',') if v.strip().isdigit()]
            orders = orders.filter(id__in=id_list)
        elif status_param:
            orders = orders.filter(status=status_param)

        wb = Workbook()
        ws = wb.active
        ws.title = 'الطلبات'
        ws.sheet_view.rightToLeft = True   # الورقة تُفتح RTL — تجربة عربية سليمة في إكسل

        headers = ['رقم الطلب', 'التاريخ', 'العميل', 'الهاتف', 'الولاية', 'البلدية', 'العنوان',
                   'المنتجات', 'الكمية', 'سعر المنتجات', 'التوصيل', 'الإجمالي', 'الحالة']
        widths = [10, 17, 18, 14, 12, 14, 28, 32, 8, 13, 10, 12, 14]
        header_fill = PatternFill('solid', fgColor='FF5E00')
        header_font = Font(bold=True, color='FFFFFF')
        thin = Side(style='thin', color='D9D9D9')
        border = Border(left=thin, right=thin, top=thin, bottom=thin)

        for col, (header, width) in enumerate(zip(headers, widths), start=1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal='center', vertical='center')
            cell.border = border
            ws.column_dimensions[cell.column_letter].width = width

        for row_num, order in enumerate(orders.order_by('-created_on'), start=2):
            products, quantity, products_price = [], 0, 0.0
            for line in order.lines.all():
                name = line.product.name if line.product else ''
                products.append(f'{name} × {line.quantity}')
                quantity += line.quantity
                products_price += float(line.line_total)
            row = [
                f'#{order.pk}',
                timezone.localtime(order.created_on).strftime('%Y-%m-%d %H:%M'),
                (order.customer.user.get_full_name() or order.customer.user.username) if order.customer.user else '',
                order.shipping_phone,
                order.shipping_wilaya,
                order.shipping_city,
                order.shipping_address,
                ' + '.join(products),
                quantity,
                round(products_price, 2),
                float(order.delivery_price),
                float(order.total_price),
                order.get_status_display(),
            ]
            for col, value in enumerate(row, start=1):
                cell = ws.cell(row=row_num, column=col, value=value)
                cell.border = border
                cell.alignment = Alignment(horizontal='right', vertical='center', wrap_text=(col == 8))

        buffer = _io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)

        today = timezone.localdate().isoformat()
        response = HttpResponse(
            buffer.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = (
            f'attachment; filename="orders-{today}.xlsx"; '
            f"filename*=UTF-8''{quote(f'طلبات-{today}.xlsx')}"
        )
        return response


# ==================== Shop ====================

class ShopViewSet(viewsets.ReadOnlyModelViewSet):
    """المتاجر — قراءة فقط للعموم + متابعة/إلغاء متابعة للعملاء المسجلين"""
    serializer_class = ShopSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        from django.db.models import Count, Exists, OuterRef
        qs = Shop.objects.filter(status=1).annotate(n_followers=Count('followers'))
        user = self.request.user if self.request else None
        if user and user.is_authenticated:
            qs = qs.annotate(user_following=Exists(
                Follow.objects.filter(shop=OuterRef('pk'), customer__user=user)
            ))
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def follow(self, request, pk=None):
        """متابعة/إلغاء متابعة — زر المتابعة في رأس صفحة المتجر (تبديل بنقرة واحدة)"""
        shop = self.get_object()
        customer, _ = Customer.objects.get_or_create(user=request.user)
        existing = Follow.objects.filter(customer=customer, shop=shop).first()
        if existing:
            existing.delete()
            following = False
        else:
            Follow.objects.create(customer=customer, shop=shop)
            following = True
        return Response({'following': following, 'followers_count': shop.followers.count()})


# ==================== Advertisement ====================

class AdvertisementViewSet(viewsets.ReadOnlyModelViewSet):
    """الإعلانات النشطة لسلايدر الواجهة — قراءة عامة، بدون ترقيم صفحات"""
    serializer_class = AdvertisementSerializer
    permission_classes = [AllowAny]
    pagination_class = None
    http_method_names = ['get', 'head', 'options']

    def get_queryset(self):
        return Advertisement.active_ads()


class VendorShopView(APIView):
    """إعدادات متجر البائع الحالي — GET/PATCH /api/vendor/shop/

    المتجر يُسترجع عبر ربط البائع (SupplierShop)، ويُنشأ متجر خاص
    بالبائع تلقائياً عند أول دخول إذا لم يكن له متجر.
    البريد الإلكتروني يُخزن في حساب المستخدم والهاتف في ملف البائع.
    """
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def _get_supplier(self, request):
        try:
            return request.user.supplier, None
        except Supplier.DoesNotExist:
            return None, Response(
                {'error': 'هذا الحساب ليس حساب بائع'},
                status=status.HTTP_403_FORBIDDEN,
            )

    def _get_or_create_shop(self, supplier):
        link = (supplier.supplier_shops.select_related('shop')
                .order_by('-is_approved', '-created_on').first())
        if link:
            return link.shop
        shop = Shop.objects.create(
            name=supplier.name,
            public_name=supplier.name,
            status=ShopStatus.ENABLED,
        )
        SupplierShop.objects.create(
            supplier=supplier, shop=shop, is_approved=supplier.is_approved,
        )
        return shop

    def _serialize(self, supplier, shop):
        return {
            'id': shop.id,
            'name': shop.name,
            'public_name': shop.public_name,
            'description': supplier.description or shop.description,
            'short_description': shop.short_description,
            'currency': shop.currency,
            'email': supplier.user.email if supplier.user else '',
            'phone': supplier.phone,
            'supplier_name': supplier.name,
            # الهوية البصرية — الشعار والغلاف مع روابط مطلقة
            'logo_url': self.request.build_absolute_uri(shop.logo.url) if shop.logo else None,
            'cover_image_url': self.request.build_absolute_uri(shop.cover_image.url) if shop.cover_image else None,
            # التكاملات — بكسل فيسبوك وجوجل شيت (المفتاح يُعرض للبائع ليدخله في كود الشيت)
            'facebook_pixel_id': shop.facebook_pixel_id,
            'facebook_pixel_enabled': shop.facebook_pixel_enabled,
            'google_sheet_webhook_url': shop.google_sheet_webhook_url,
            'google_sheet_enabled': shop.google_sheet_enabled,
            'google_sheet_secret': shop.google_sheet_secret,
        }

    def get(self, request):
        supplier, error = self._get_supplier(request)
        if error:
            return error
        shop = self._get_or_create_shop(supplier)
        return Response(self._serialize(supplier, shop))

    def patch(self, request):
        supplier, error = self._get_supplier(request)
        if error:
            return error
        shop = self._get_or_create_shop(supplier)

        data = request.data
        if 'description' in data:
            supplier.description = data['description']
            supplier.save(update_fields=['description'])
        shop_fields = ['name', 'public_name', 'short_description']
        for field in shop_fields:
            if field in data:
                setattr(shop, field, data[field])

        # ==================== التكاملات (بكسل + جوجل شيت) ====================
        if 'facebook_pixel_id' in data:
            shop.facebook_pixel_id = (data['facebook_pixel_id'] or '').strip()
        if 'facebook_pixel_enabled' in data:
            shop.facebook_pixel_enabled = bool(data['facebook_pixel_enabled'])
        if 'google_sheet_webhook_url' in data:
            sheet_url = (data['google_sheet_webhook_url'] or '').strip()
            if sheet_url and not sheet_url.startswith('https://script.google.com/'):
                return Response(
                    {'error': 'الرابط يجب أن يكون رابط تطبيق ويب من Apps Script (script.google.com)'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            shop.google_sheet_webhook_url = sheet_url
            if sheet_url and not shop.google_sheet_secret:
                import secrets as _secrets
                shop.google_sheet_secret = _secrets.token_hex(16)
        if 'google_sheet_enabled' in data:
            shop.google_sheet_enabled = bool(data['google_sheet_enabled'])
        # الهوية البصرية — رفع الشعار والغلاف (multipart)
        if 'logo' in request.FILES:
            shop.logo = request.FILES['logo']
        if 'cover_image' in request.FILES:
            shop.cover_image = request.FILES['cover_image']
        shop.save()

        if 'phone' in data:
            supplier.phone = data['phone']
            supplier.save(update_fields=['phone'])
            # نفس الرقم لملف العميل — الحساب واحد
            customer, _ = Customer.objects.get_or_create(user=supplier.user)
            customer.phone = data['phone']
            customer.save(update_fields=['phone'])
        if 'email' in data and supplier.user and data['email']:
            supplier.user.email = data['email']
            supplier.user.save(update_fields=['email'])
        if 'supplier_name' in data:
            new_name = str(data['supplier_name']).strip()
            if not new_name:
                return Response({'error': 'اسم البائع لا يمكن أن يكون فارغاً'}, status=status.HTTP_400_BAD_REQUEST)
            supplier.name = new_name
            supplier.save(update_fields=['name'])
            supplier.user.first_name = new_name
            supplier.user.save(update_fields=['first_name'])
            # اسم المتجر الداخلي يتبع اسم البائع (الاسم العلني منفصل للعملاء)
            for link in supplier.supplier_shops.select_related('shop'):
                link.shop.name = new_name
                link.shop.save(update_fields=['name'])
        return Response(self._serialize(supplier, shop))


# ==================== Category ====================

class ProductCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ProductCategory.objects.all()
    serializer_class = ProductCategorySerializer
    permission_classes = [AllowAny]


# ==================== Product ====================

class ProductViewSet(viewsets.ModelViewSet):
    """المنتجات"""
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category', 'mode', 'shipping_mode']
    search_fields = ['name', 'description', 'sku']
    ordering_fields = ['name', 'created_on']

    def get_queryset(self):
        qs = Product.objects.select_related('category').prefetch_related('images', 'supplied_products').all()
        # منتجات متجر معين: ?shop=<shop_id> — عبر بائعي المتجر
        shop_id = self.request.query_params.get('shop')
        if shop_id:
            qs = qs.filter(
                supplied_products__supplier__supplier_shops__shop_id=shop_id,
                supplied_products__is_active=True,
                supplied_products__supplier__is_approved=True,
                supplied_products__logical_count__gt=0,
            ).distinct()
        return qs

    def get_object(self):
        """الجلب بالمعرّف أو بالـ slug — روابط /products/saaa-aniqa"""
        lookup = self.kwargs.get('pk')
        qs = self.filter_queryset(self.get_queryset())
        obj = None
        if str(lookup).isdigit():
            obj = qs.filter(pk=int(lookup)).first()
        if obj is None:
            obj = qs.filter(slug=lookup).first()
        if obj is None:
            from django.http import Http404
            raise Http404
        self.check_object_permissions(self.request, obj)
        return obj

    def _sync_type_from_category(self, product):
        """امتلاء نوع المنتج تلقائياً باسم تصنيف البائع — إزالة التكرار بين
        التصنيف (اختيار البائع) ونوع المنتج (ما تظهره الإدارة)."""
        if product.category:

            if product.type_id != ptype.id:
                product.type = ptype
                product.save(update_fields=['type'])

    def perform_create(self, serializer):
        product = serializer.save()
        self._sync_type_from_category(product)

    def perform_update(self, serializer):
        product = serializer.save()
        self._sync_type_from_category(product)

    def get_serializer_class(self):
        if self.action == 'list':
            return ProductListSerializer
        if self.action in ['create', 'update', 'partial_update']:
            return ProductWriteSerializer
        return ProductDetailSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAuthenticated()]

    MAX_IMAGES_PER_PRODUCT = 6

    @action(detail=True, methods=['post'], url_path='images')
    def upload_image(self, request, pk=None):
        """رفع صورة أو عدة صور للمنتج (حد أقصى 6 لكل منتج)"""
        product = self.get_object()
        files = request.FILES.getlist('images')
        if not files and 'image' in request.FILES:
            files = [request.FILES['image']]
        if not files:
            return Response({'error': 'لم يتم تحديد صور'}, status=status.HTTP_400_BAD_REQUEST)

        existing = product.images.count()
        if existing + len(files) > self.MAX_IMAGES_PER_PRODUCT:
            return Response(
                {'error': f'الحد الأقصى {self.MAX_IMAGES_PER_PRODUCT} صور للمنتج (الحالي {existing})'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        make_primary = str(request.data.get('is_primary', False)).lower() in ('true', '1')
        created = []
        for i, image_file in enumerate(files):
            img = ProductImage.objects.create(
                product=product,
                image=image_file,
                alt_text=request.data.get('alt_text', product.name),
                # الصورة الأولى فقط تُعلَّم رئيسية عند الطلب
                is_primary=make_primary and i == 0,
            )
            created.append(img)
        serializer = ProductImageSerializer(created, many=True, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# ==================== SuppliedProduct ====================

class SuppliedProductViewSet(viewsets.ModelViewSet):
    """منتجات البائعين — مخزون وأسعار"""
    serializer_class = SuppliedProductSerializer

    def get_queryset(self):
        # خصوصية: البائع يرى مخزونه فقط، والمجهول لا يرى شيئاً، والإدارة الكل
        user = self.request.user
        base = SuppliedProduct.objects.select_related('supplier', 'product')
        if user.is_staff:
            qs = base.all()
        elif hasattr(user, 'supplier'):
            qs = base.filter(supplier=user.supplier)
        elif getattr(user, 'staff_of', None) and user.staff_of.is_active \
                and user.staff_of.role == 'full':
            # المساعد بصلاحية التحكم الكامل: منتجات بائعه
            qs = base.filter(supplier=user.staff_of.supplier)
        else:
            return base.none()
        if self.request.query_params.get('supplier'):
            qs = qs.filter(supplier_id=self.request.query_params['supplier'])
        if self.request.query_params.get('product'):
            qs = qs.filter(product_id=self.request.query_params['product'])
        return qs

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        # ربط البائع الحالي تلقائياً — يُسمح للبائع المعلق ببناء كتالوغه
        # (منتجاته لن تظهر للعملاء قبل الموافقة لأن كل الاستعلامات تفلتر المعتمدين)
        if hasattr(self.request.user, 'supplier'):
            serializer.save(supplier=self.request.user.supplier)
        else:
            serializer.save()

    @action(detail=True, methods=['post'], url_path='adjust-stock')
    def adjust_stock(self, request, pk=None):
        """تعديل مخزون منتج"""
        sp = self.get_object()
        serializer = StockAdjustSerializer(data=request.data)
        if serializer.is_valid():
            delta = serializer.validated_data['delta']
            sp.adjust_stock(delta)
            return Response({
                'message': f'تم تعديل المخزون بـ {delta}',
                'physical_count': sp.physical_count,
                'logical_count': sp.logical_count,
                'stock_status': sp.stock_status,
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ==================== Order ====================

def _quote_delivery_fee(supplier_ids, wilaya_code, delivery_type):
    """
    تعريفة التوصيل الحقيقية لكل بائع مشارك في السلة — أولوية لأسعار البائع ثم الشركة.
    """
    if not wilaya_code or not supplier_ids:
        return 0
    from dzmart_app.delivery import instantiate_provider
    from dzmart_app.models import VendorDeliverySetting
    from dzmart_app.api.delivery_views import _vendor_shipping_fee, _vendor_rule_enabled

    total = 0.0
    for sid in set(supplier_ids):
        # 1) أولوية لسعر البائع اليدوي
        try:
            from dzmart_app.models import Supplier
            supplier_obj = Supplier.objects.get(pk=int(sid))
            fee = _vendor_shipping_fee(supplier_obj, int(wilaya_code), delivery_type)
            if fee is not None:
                # الولاية معطلة = غير مدعومة -> 0 لهذا البائع (لا نلجأ للشركة)
                total += float(fee) if _vendor_rule_enabled(supplier_obj, int(wilaya_code), delivery_type) else 0.0
                continue
        except Exception:
            pass
        # 2) الاحتياط: API الشركة
        qs = VendorDeliverySetting.objects.filter(is_enabled=True, provider__is_active=True)
        settings_list = list(qs.filter(supplier_id=sid)) or list(qs.filter(supplier__isnull=True))
        for setting in settings_list:
            obj = instantiate_provider(setting.provider.provider_id, setting.credentials)
            if not obj:
                continue
            try:
                fee = obj.get_shipping_cost(int(wilaya_code), delivery_type)
            except Exception:
                fee = None
            if fee:
                total += float(fee)
                break
    from decimal import Decimal
    return Decimal(str(round(total, 2)))


class OrderViewSet(viewsets.ModelViewSet):
    """الطلبات"""
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return Order.objects.prefetch_related('lines').all()
        # العميل يرى طلباته، والبائع يرى الطلبات التي تحتوي منتجاته،
        # والمساعد يرى طلباته المسندة إليه فقط
        qs = Order.objects.none()
        try:
            qs |= Order.objects.filter(customer=user.customer)
        except Customer.DoesNotExist:
            pass
        try:
            qs |= Order.objects.filter(lines__supplier=user.supplier)
        except Supplier.DoesNotExist:
            pass
        supplier, staff_role = effective_supplier(self.request)
        if supplier and staff_role == 'orders':
            # مساعد الطلبات: طلبات بائعه المسندة إليه فقط
            qs |= Order.objects.filter(
                lines__supplier=supplier, assigned_to=user)
        elif supplier and staff_role == 'full':
            # المساعد الكامل: كل طلبات البائع
            qs |= Order.objects.filter(lines__supplier=supplier)
        return qs.prefetch_related('lines')

    def _can_manage_order(self, request, order) -> bool:
        """تعديل/حذف الطلب للمسؤول أو للبائع الذي يملك سطراً فيه،
        أو للمساعد المكلَّف بالطلب (العميل لا يغيّر حالته)"""
        if request.user.is_staff:
            return True
        supplier, staff_role = effective_supplier(request)
        if supplier and staff_role:
            if staff_role == 'orders':
                return order.assigned_to_id == request.user.pk
            return True  # المساعد الكامل يدير كل طلبات بائعه
        try:
            supplier = request.user.supplier
        except Supplier.DoesNotExist:
            return False
        return order.lines.filter(supplier=supplier).exists()

    def update(self, request, *args, **kwargs):
        if not self._can_manage_order(request, self.get_object()):
            return Response({'error': 'غير مسموح بتعديل هذا الطلب'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        # PATCH جزئي فعلاً: بدونها يعامله DRF كتحديث كامل ويطلب كل الحقول.
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not self._can_manage_order(request, self.get_object()):
            return Response({'error': 'غير مسموح بحذف هذا الطلب'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        """إنشاء طلب جديد"""
        # أي مستخدم مسجل يمكنه الشراء — ملف العميل يُنشأ تلقائياً عند أول طلب
        customer, _ = Customer.objects.get_or_create(user=request.user)

        serializer = OrderCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        # متجر مالك العرض المُباع (سطر الطلب الأول) — لا أول متجر عالمي:
        # الطلب كان يُربط بأي متجر مفعّل مهما كان بائعه
        first_supplier_id = None
        if serializer.initial_data.get('lines'):
            first_line = serializer.initial_data['lines'][0]
            first_supplier_id = first_line.get('supplier_id')
        link = None
        if first_supplier_id:
            link = (SupplierShop.objects
                    .filter(supplier_id=first_supplier_id, shop__status=1, is_approved=True)
                    .select_related('shop')
                    .order_by('-is_approved', 'pk')
                    .first())
        shop = link.shop if link else Shop.objects.filter(status=1).first()
        if not shop:
            return Response({'error': 'لا يوجد متجر مفعل'}, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        # سعر التوصيل يحسبه الخادم من شركة البائع المفعّلة — لا يُقبل سعر من المتصفح
        delivery_type = data.get('delivery_type', 'home')
        supplier_ids = {ld['supplier_id'] for ld in data['lines']}
        from dzmart_app.api.delivery_views import _wilaya_code_from_name
        wilaya_code = _wilaya_code_from_name(data['shipping_wilaya'])
        delivery_price = _quote_delivery_fee(supplier_ids, wilaya_code, delivery_type)

        order = Order.objects.create(
            shop=shop,
            customer=customer,
            shipping_address=data['shipping_address'],
            shipping_city=data['shipping_city'],
            shipping_wilaya=data['shipping_wilaya'],
            shipping_phone=data['shipping_phone'],
            delivery_type=delivery_type,
            delivery_price=delivery_price,
            customer_notes=data.get('customer_notes', ''),
        )

        from decimal import Decimal
        total = Decimal('0.00')
        for line_data in data['lines']:
            sp = SuppliedProduct.objects.get(
                product_id=line_data['product_id'],
                supplier_id=line_data['supplier_id'],
            )
            qty = line_data['quantity']
            # التفكيك الذكي (باك العروض): أكبر باك يغطي الكمية أولاً ثم يكمل بأسعار
            # أصغر — لا يظهر في الإجمالي إلا أسعار البائع نفسه، ولا تُعاقَب الكمية
            # الأكبر (4 قطط لا تدفع أكثر من 3 + قطعة).
            from dzmart_app.models import QuantityTier
            tiers = list(QuantityTier.objects.filter(
                offer=sp, is_active=True, quantity__lte=qty,
            ).order_by('-quantity'))
            remaining = qty
            line_total = Decimal('0.00')
            for t in tiers:
                if remaining >= t.quantity:
                    count = remaining // t.quantity
                    line_total += t.price * count
                    remaining -= count * t.quantity
            line_total += sp.selling_price * remaining
            unit_price = round(line_total / qty, 2) if qty else sp.selling_price
            total += line_total
            OrderLine.objects.create(
                order=order,
                product=sp.product,
                supplier=sp.supplier,
                quantity=qty,
                unit_price=unit_price,
            )
            # خصم من المخزون
            sp.adjust_stock(-qty)

        # الإجمالي = المنتجات + التوصيل (وهو المبلغ الذي تحصّله الشركة عند الاستلام)
        order.total_price = total + order.delivery_price
        order.save(update_fields=['total_price'])

        # مزامنة الطلب الجديد لشيت البائع إن كان الربط مفعلاً — خيط منفصل
        sync_order_to_sheet(order, action='append')

        out_serializer = OrderSerializer(order, context={'request': request})
        return Response(out_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='update-shipping')
    def update_shipping(self, request, pk=None):
        """تعديل بيانات توصيل الطلب (هاتف، عنوان، ولاية، سعر/نوع التوصيل، ملاحظات) — للبائع المالك أو المسؤول"""
        order = self.get_object()
        if not self._can_manage_order(request, order):
            return Response({'error': 'غير مسموح بتعديل هذا الطلب'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data or {}
        text_fields = ['shipping_phone', 'shipping_address', 'shipping_city', 'shipping_wilaya', 'customer_notes']
        changed = False

        for field in text_fields:
            if field in data:
                value = str(data[field]).strip()
                if field == 'shipping_phone':
                    from dzmart_app.api.delivery_views import _normalize_dz_phone
                    value = _normalize_dz_phone(value)
                    if not value:
                        return Response({'error': 'رقم هاتف غير صالح'}, status=status.HTTP_400_BAD_REQUEST)
                setattr(order, field, value)
                changed = True

        if 'delivery_type' in data:
            if data['delivery_type'] not in ('home', 'desk'):
                return Response({'error': 'نوع توصيل غير صالح'}, status=status.HTTP_400_BAD_REQUEST)
            order.delivery_type = data['delivery_type']
            changed = True

        old_delivery = order.delivery_price
        if 'delivery_price' in data:
            try:
                from decimal import Decimal
                price = Decimal(str(data['delivery_price']))
                if price < 0:
                    raise ValueError
                order.delivery_price = price
                changed = True
            except Exception:
                return Response({'error': 'سعر توصيل غير صالح'}, status=status.HTTP_400_BAD_REQUEST)

        if not changed:
            return Response({'error': 'لا توجد حقول لتعديلها'}, status=status.HTTP_400_BAD_REQUEST)

        # الإجمالي = المنتجات + التوصيل الجديد
        order.total_price = order.total_price - old_delivery + order.delivery_price
        order.save()

        serializer = OrderSerializer(order, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='change-status')
    def change_status(self, request, pk=None):
        """تغيير حالة الطلب (مسؤول أو بائع يملك سطراً فيه)"""
        order = self.get_object()
        if not self._can_manage_order(request, order):
            return Response({'error': 'غير مسموح بتغيير حالة هذا الطلب'}, status=status.HTTP_403_FORBIDDEN)
        new_status = request.data.get('status')
        valid = [s[0] for s in Order.STATUS_CHOICES]
        if new_status not in valid:
            return Response(
                {'error': f'حالة غير صالحة. الحالات المتاحة: {valid}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        # انتقالات منطقية متسلسلة — المسؤول وحده يستثنى منها
        if not request.user.is_staff:
            allowed = {
                'pending': ['confirmed', 'cancelled'],
                # «تم الشحن» تأتي حصراً من زر الشحن الذي ينشئ شحنة برقم تتبع لدى الشركة
                'confirmed': ['cancelled'],
                'shipped': ['delivered', 'returned'],
                'delivered': [],
                # العميل قد يلغي ثم يتراجع — البائع يعيد التأكيد بعد الاتصال به
                'cancelled': ['confirmed'],
                'returned': [],
            }.get(order.status, [])
            if new_status not in allowed:
                return Response(
                    {'error': f'لا يمكن الانتقال من «{order.status}» إلى «{new_status}»'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        order.status = new_status
        order.save(update_fields=['status', 'modified_on'])
        # الشيت الحي: صف الطلب في شيت البائع يتحول تلقائياً إلى الحالة الجديدة
        sync_order_to_sheet(order)
        serializer = self.get_serializer(order)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='set-deduction')
    def set_deduction(self, request, pk=None):
        """الخصم الوحيد من الشركة — يظهر للتوصيل المجاني بعد الشحن وللمرتجعات.
        رقم واحد: أجرة الشركة كما خصمتها التسوية. يستبدل قيمة التوصيل في معادلة الربح (لا يُجمع عليها)."""
        order = self.get_object()
        if not self._can_manage_order(request, order):
            return Response({'error': 'غير مسموح'}, status=status.HTTP_403_FORBIDDEN)
        raw = request.data.get('deduction')
        try:
            deduction = round(float(raw), 2) if raw not in (None, '') else None
        except (TypeError, ValueError):
            return Response({'error': 'قيمة غير صالحة'}, status=status.HTTP_400_BAD_REQUEST)
        if deduction is not None and deduction < 0:
            return Response({'error': 'الخصم لا يكون سالباً'}, status=status.HTTP_400_BAD_REQUEST)
        order.carrier_deduction = deduction
        order.save(update_fields=['carrier_deduction'])
        # الشيت الحي: عمود الربح في صف الطلب يصحح نفسه فوراً
        sync_order_to_sheet(order)
        return Response({'carrier_deduction': order.carrier_deduction})


# ==================== فريق البائع (المساعدون) ====================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def vendor_team_list(request):
    """قائمة مساعدي البائع الحالي"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    data = [{
        'id': s.pk,
        'user_id': s.user_id,
        'username': s.user.username,
        'name': s.name,
        'role': s.role,
        'is_active': s.is_active,
        'created_on': s.created_on,
    } for s in supplier.staff_members.all()]
    return Response(data)


@api_view(['GET'])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def vendor_subscription(request):
    """حالة اشتراك البائع لصفحة «اشتراكي» — تنبيه فقط لا حجب، الحجب يدوي من الإدارة"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    return Response({
        'supplier_name': supplier.name,
        'start': supplier.subscription_start,
        'ends_at': supplier.subscription_ends_at,
        'days_left': supplier.subscription_days_left,
        'state': supplier.subscription_state,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def geo_reference(request):
    """مرجع الجغرافيا للواجهة — الولايات والبلديات بالعربية والفرنسية من جداول المرجع (جسر الشركات).
    القيم المرسلة من الواجهة تبقى بالعربية — الفرنسية للعرض فقط."""
    data = []
    for w in Wilaya.objects.prefetch_related('communes').order_by('code'):
        data.append({
            'code': w.code,
            'name_ar': w.name_ar,
            'name_fr': w.name_fr,
            'communes': [{'name_ar': c.name_ar, 'name_fr': c.name_fr} for c in w.communes.all()],
        })
    return Response(data)


@api_view(['GET'])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def customer_follows(request):
    """المتاجر التي يتابعها العميل — صفحة «المتاجر التي أتابعها» في ملف العميل"""
    follows = (Follow.objects.filter(customer__user=request.user)
               .select_related('shop').order_by('-created_on'))
    data = [{
        'id': f.shop.pk,
        'public_name': f.shop.public_name,
        'logo_url': request.build_absolute_uri(f.shop.logo.url) if f.shop.logo else None,
        'cover_image_url': request.build_absolute_uri(f.shop.cover_image.url) if f.shop.cover_image else None,
        'followers_count': f.shop.followers.count(),
        'followed_on': f.created_on,
    } for f in follows]
    return Response(data)


@api_view(['GET'])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def vendor_reports(request):
    """تقارير البائع — KPIs + أفضل المنتجات + أداء الولايات + تدرج 30 يوماً.
    كل القيم مثبتة تاريخياً من الطلبات (التسعير الحالي لا يعدّل الماضي)؛
    الربح = (سعر البيع − ثمن الشراء) × الكمية، ويُحسب فقط لمن أدخل ثمن الشراء."""
    from datetime import timedelta, date

    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)

    period = request.query_params.get('period', 'month')
    today = timezone.localdate()
    if period == '30d':
        start = today - timedelta(days=29)
    elif period == 'year':
        start = date(today.year, 1, 1)
    elif period == 'all':
        start = None
    else:  # month (افتراضي)
        start = date(today.year, today.month, 1)

    lines = OrderLine.objects.filter(supplier=supplier).select_related('order', 'product')
    lines = lines.exclude(order__status='cancelled')   # الملغاة خارج الإحصاءات المالية
    if start:
        lines = lines.filter(order__created_on__date__gte=start)

    # خريطة ثمن الشراء لكل منتج — غيابه يعني ربحاً مجهولاً لا يُحتسب (صدق الأرقام)
    cost_map = {sp.product_id: float(sp.cost_price) for sp in SuppliedProduct.objects.filter(supplier=supplier)}

    orders_map, total_sales = {}, 0.0
    net_profit = expected_profit = 0.0
    profit_known = True
    products_agg = {}
    for line in lines:
        order = line.order
        orders_map.setdefault(order.pk, order)
        qty, sale = line.quantity, float(line.line_total)
        total_sales += sale
        cost = cost_map.get(line.product_id)
        line_profit = (float(line.unit_price) - cost) * qty if cost > 0 else None
        if line_profit is None:
            profit_known = False
        st = order.status
        prod = products_agg.setdefault(line.product_id, {
            'name': line.product.name, 'qty': 0, 'sales': 0.0, 'profit': 0.0, 'profit_known': True,
        })
        prod['qty'] += qty
        prod['sales'] += sale
        if line_profit is not None:
            prod['profit'] += line_profit
        else:
            prod['profit_known'] = False
        if st in ('confirmed', 'shipped') and line_profit is not None:
            expected_profit += line_profit
        if st == 'delivered' and line_profit is not None:
            net_profit += line_profit

    orders_list = list(orders_map.values())
    orders_count = len(orders_list)
    by_status = {}
    for o in orders_list:
        by_status[o.status] = by_status.get(o.status, 0) + 1
    confirmed_plus = sum(by_status.get(s, 0) for s in ('confirmed', 'shipped', 'delivered', 'returned'))
    confirmed_rate = round(confirmed_plus / orders_count * 100, 1) if orders_count else 0
    delivered, returned = by_status.get('delivered', 0), by_status.get('returned', 0)
    delivery_rate = round(delivered / (delivered + returned) * 100, 1) if (delivered + returned) else 0
    # خسائر المرتجعات — الخصم الوحيد الذي سجله البائع على الطلبات المرتجعة
    return_losses = sum(float(o.carrier_deduction) for o in orders_list
                        if o.status == 'returned' and o.carrier_deduction is not None)

    # أداء الولايات
    wilayas = {}
    for o in orders_list:
        w = o.shipping_wilaya or '—'
        entry = wilayas.setdefault(w, {'wilaya': w, 'orders': 0, 'confirmed': 0, 'delivered': 0, 'returned': 0})
        entry['orders'] += 1
        if o.status in ('confirmed', 'shipped', 'delivered', 'returned'):
            entry['confirmed'] += 1
        if o.status == 'delivered':
            entry['delivered'] += 1
        if o.status == 'returned':
            entry['returned'] += 1
    wilayas_list = sorted(wilayas.values(), key=lambda x: -x['orders'])
    for w in wilayas_list:
        w['confirmed_rate'] = round(w['confirmed'] / w['orders'] * 100, 1)
        w['delivery_rate'] = round(w['delivered'] / (w['delivered'] + w['returned']) * 100, 1) if (w['delivered'] + w['returned']) else 0

    top_products = sorted(
        products_agg.values(),
        key=lambda p: (-p['profit'] if p['profit_known'] else -1, -p['qty']),
    )[:5]

    # تدرج آخر 30 يوماً — مستقل عن الفترة المختارة دائماً
    timeline = [{'date': (today - timedelta(days=i)).isoformat(), 'orders': 0, 'sales': 0.0} for i in range(29, -1, -1)]
    tl_map = {t['date']: t for t in timeline}
    for o in orders_list:
        key = timezone.localtime(o.created_on).date().isoformat()
        if key in tl_map:
            tl_map[key]['orders'] += 1
            tl_map[key]['sales'] += float(o.total_price)

    return Response({
        'period': period,
        'kpi': {
            'sales': round(total_sales, 2),
            'orders_count': orders_count,
            'confirmed_rate': confirmed_rate,
            'delivery_rate': delivery_rate,
            'delivered': delivered,
            'returned': returned,
            'net_profit': round(net_profit, 2),
            'expected_profit': round(expected_profit, 2),
            'return_losses': round(return_losses, 2),
            'net_after_losses': round(net_profit - return_losses, 2),
            'profit_data_complete': profit_known,
        },
        'top_products': top_products,
        'wilayas': wilayas_list,
        'timeline': timeline,
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def site_config(request):
    """إعدادات الفوتر العامة — تقرأها واجهة المتجر (زوار وبدون دخول)"""
    from dzmart_app.models import SiteConfig
    cfg = SiteConfig.load()
    return Response({
        'facebook_url': cfg.facebook_url,
        'instagram_url': cfg.instagram_url,
        'tiktok_url': cfg.tiktok_url,
        'whatsapp_number': cfg.whatsapp_number,
        'phone': cfg.phone,
        'email': cfg.email,
        'address': cfg.address,
    })


@api_view(['GET'])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def customer_following_feed(request):
    """رئيسية العميل — بائعوه المتبعون + منتجاتهم الجديدة (آخر 14 يوماً)"""
    from datetime import timedelta

    follows = (Follow.objects.filter(customer__user=request.user)
               .select_related('shop').order_by('-created_on'))
    shops, shop_ids = [], []
    for f in follows:
        shop = f.shop
        shop_ids.append(shop.pk)
        shops.append({
            'id': shop.pk,
            'public_name': shop.public_name,
            'logo_url': request.build_absolute_uri(shop.logo.url) if shop.logo else None,
            'cover_image_url': request.build_absolute_uri(shop.cover_image.url) if shop.cover_image else None,
            'followers_count': shop.followers.count(),
        })

    new_products = []
    if shop_ids:
        since = timezone.now() - timedelta(days=14)
        products = (Product.objects
                    .filter(supplied_products__supplier__supplier_shops__shop_id__in=shop_ids,
                            supplied_products__is_active=True)
                    .distinct().order_by('-created_on')[:12])
        for p in products:
            offer = (p.supplied_products
                     .filter(supplier__supplier_shops__shop_id__in=shop_ids, is_active=True)
                     .order_by('selling_price').first())
            if not offer:
                continue
            image = p.images.first()
            new_products.append({
                'id': p.pk,
                'slug': p.slug,
                'name': p.name,
                'image': request.build_absolute_uri(image.image.url) if image else None,
                'price': float(offer.selling_price),
                'shop_name': offer.supplier.name,
                'supplier_id': offer.supplier_id,
            })

    return Response({'shops': shops, 'new_products': new_products})


@api_view(['POST'])
@authentication_classes([JWTAuthentication])
@permission_classes([IsAuthenticated])
def vendor_sheet_test(request):
    """اختبار رابط تطبيق الشيت — يرسل صف تجريبي ويعيد نتيجة رد الشيت"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    link = (SupplierShop.objects.filter(supplier=supplier)
            .select_related('shop').order_by('-is_approved', '-created_on').first())
    shop = link.shop if link else None
    if not shop or not shop.google_sheet_webhook_url:
        return Response({'error': 'احفظ رابط تطبيق الويب أولاً'}, status=400)
    try:
        import requests
        resp = requests.post(
            shop.google_sheet_webhook_url,
            json={'secret': shop.google_sheet_secret, 'test': True},
            timeout=20,
        )
        try:
            body = resp.json()
        except Exception:
            body = {}
        if resp.ok and body.get('ok'):
            return Response({'ok': True, 'message': 'الاتصال ناجح — تحقق من ورقة الطلبات في شيتك'})
        return Response({'error': body.get('error') or f'رد غير متوقع من الرابط ({resp.status_code})'}, status=400)
    except Exception as e:
        return Response({'error': f'تعذر الوصول إلى الرابط: {e}'}, status=400)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_team_create(request):
    """إنشاء حساب مساعد جديد — بيانات دخله من نفس صفحة دخول البائع"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)

    from django.contrib.auth.models import User
    from django.db import transaction

    username = str(request.data.get('username') or '').strip()
    password = str(request.data.get('password') or '')
    name = str(request.data.get('name') or '').strip()[:64]
    role = request.data.get('role') if request.data.get('role') in ('orders', 'full') else 'orders'

    if len(username) < 3 or not username.replace('_', '').replace('.', '').isalnum():
        return Response({'error': 'اسم المستخدم: 3 أحرف على الأقل (حروف/أرقام/_ فقط)'}, status=400)
    if len(password) < 6:
        return Response({'error': 'كلمة المرور: 6 أحرف على الأقل'}, status=400)
    if not name:
        return Response({'error': 'اسم المساعد مطلوب'}, status=400)
    if User.objects.filter(username=username).exists():
        return Response({'error': 'اسم المستخدم محجوز — اختر غيره'}, status=400)

    with transaction.atomic():
        user = User.objects.create_user(username=username, password=password, first_name=name)
        staff = SupplierStaff.objects.create(
            supplier=supplier, user=user, name=name, role=role)
    return Response({'id': staff.pk, 'user_id': user.pk, 'username': username,
                     'name': name, 'role': role, 'is_active': True}, status=201)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_team_toggle(request, staff_id):
    """تفعيل/تعطيل مساعد"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    staff = supplier.staff_members.filter(pk=staff_id).first()
    if not staff:
        return Response({'error': 'غير موجود'}, status=404)
    staff.is_active = not staff.is_active
    staff.save(update_fields=['is_active'])
    return Response({'id': staff.pk, 'is_active': staff.is_active})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_team_assign(request):
    """
    تعيين طلبات لمساعد أو تقسيمها تلقائياً.
    Body: {"order_ids": [..], "staff_user_id": 5} أو {"auto": true} — تقسيم
    كل طلبات «في الانتظار» غير المسندة بالتساوي على المساعدين المفعلين.
    staff_user_id = null يعني إرجاع الطلبات للقائمة العامة (إلغاء التعيين).
    """
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)

    from django.db import transaction
    order_ids = request.data.get('order_ids') or []
    if not isinstance(order_ids, list):
        return Response({'error': 'order_ids غير صالح'}, status=400)

    my_orders = Order.objects.filter(lines__supplier=supplier).distinct()

    if request.data.get('auto'):
        staff_users = [s.user for s in supplier.staff_members.filter(is_active=True)]
        if not staff_users:
            return Response({'error': 'لا يوجد مساعدون مفعّلون'}, status=400)
        pool = my_orders.filter(status='pending', assigned_to=None)
        ids = list(pool.values_list('pk', flat=True))
        with transaction.atomic():
            for i, oid in enumerate(ids):
                Order.objects.filter(pk=oid).update(
                    assigned_to=staff_users[i % len(staff_users)])
        return Response({'assigned': len(ids), 'staff_count': len(staff_users)})

    staff_user_id = request.data.get('staff_user_id')
    if not order_ids:
        return Response({'error': 'حدد طلبات أولاً'}, status=400)
    if staff_user_id:
        staff = supplier.staff_members.filter(user_id=staff_user_id, is_active=True).first()
        if not staff:
            return Response({'error': 'المساعد غير موجود أو معطل'}, status=400)
    target = staff_user_id or None
    updated = my_orders.filter(pk__in=order_ids).update(assigned_to=target)
    return Response({'assigned': updated, 'to': staff_user_id})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def vendor_team_delete(request, staff_id):
    """
    حذف مساعد بالكامل مع حسابه.
    إن كان الحساب مرتبطاً ببيانات لا تُحذف (مشتريات سابقة كمستخدم) → يُرفض
    بوضوح ويبقى التعطيل هو البديل.
    """
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    staff = supplier.staff_members.filter(pk=staff_id).first()
    if not staff:
        return Response({'error': 'غير موجود'}, status=404)
    if staff.user_id == request.user.pk:
        return Response({'error': 'لا يمكنك حذف حسابك'}, status=400)
    try:
        staff.user.delete()  # يحذف صف المساعد معه (CASCADE)
        return Response({'deleted': True})
    except Exception:
        staff.is_active = False
        staff.save(update_fields=['is_active'])
        return Response({'error': 'تعذر الحذف — الحساب مرتبط ببيانات قائمة. عُطّل بدلاً من الحذف'}, status=400)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def vendor_team_set_role(request, staff_id):
    """تعديل صلاحية مساعد قائم (orders / full)"""
    supplier, staff_role = effective_supplier(request)
    if not supplier or staff_role:
        return Response({'error': 'لستَ بائعاً'}, status=403)
    staff = supplier.staff_members.filter(pk=staff_id).first()
    if not staff:
        return Response({'error': 'غير موجود'}, status=404)
    role = request.data.get('role')
    if role not in ('orders', 'full'):
        return Response({'error': 'صلاحية غير صالحة'}, status=400)
    staff.role = role
    staff.save(update_fields=['role'])
    return Response({'id': staff.pk, 'role': role})
