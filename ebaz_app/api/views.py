# -*- coding: utf-8 -*-
"""
API Views لمتجر ebaz
"""

from rest_framework import viewsets, status, filters
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from rest_framework.views import APIView
from django_filters.rest_framework import DjangoFilterBackend

from ebaz_app.api.permissions import IsSupplierOwner, IsAdminOrReadOnly, IsOrderOwner
from ebaz_app.models import (
    Supplier, Shop, SupplierShop, ShopStatus,
    ProductCategory, Product, ProductImage,
    SuppliedProduct, ShopProduct,
    Order, OrderLine, Customer,
    Advertisement,
)
from ebaz_app.api.serializers import (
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
        if self.action in ['my_products', 'my_orders', 'my_stats', 'adjust_stock']:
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
        """طلبات البائع الحالي"""
        try:
            supplier = request.user.supplier
            if not supplier.is_approved or not supplier.enabled:
                return Response(
                    {'error': 'حسابك في انتظار موافقة الإدارة', 'pending_approval': True},
                    status=status.HTTP_403_FORBIDDEN,
                )
        except Supplier.DoesNotExist:
            return Response({'error': 'لستَ بائعاً'}, status=status.HTTP_403_FORBIDDEN)
        lines = OrderLine.objects.filter(
            supplier=supplier
        ).select_related('order', 'product').order_by('-order__created_on')
        orders_ids = lines.values_list('order_id', flat=True).distinct()
        orders = Order.objects.filter(id__in=orders_ids).prefetch_related('lines')
        serializer = OrderSerializer(orders, many=True, context={'request': request})
        return Response(serializer.data)


# ==================== Shop ====================

class ShopViewSet(viewsets.ReadOnlyModelViewSet):
    """المتاجر — قراءة فقط للعموم"""
    queryset = Shop.objects.filter(status=1)
    serializer_class = ShopSerializer
    permission_classes = [AllowAny]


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
            from ebaz_app.models import ProductType
            ptype, _ = ProductType.objects.get_or_create(name=product.category.name)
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
    from ebaz_app.delivery import instantiate_provider
    from ebaz_app.models import VendorDeliverySetting
    from ebaz_app.api.delivery_views import _vendor_shipping_fee, _vendor_rule_enabled

    total = 0.0
    for sid in set(supplier_ids):
        # 1) أولوية لسعر البائع اليدوي
        try:
            from ebaz_app.models import Supplier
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
        # العميل يرى طلباته، والبائع يرى الطلبات التي تحتوي منتجاته
        qs = Order.objects.none()
        try:
            qs |= Order.objects.filter(customer=user.customer)
        except Customer.DoesNotExist:
            pass
        try:
            qs |= Order.objects.filter(lines__supplier=user.supplier)
        except Supplier.DoesNotExist:
            pass
        return qs.prefetch_related('lines')

    def _can_manage_order(self, request, order) -> bool:
        """تعديل/حذف الطلب للمسؤول أو للبائع الذي يملك سطراً فيه (العميل لا يغيّر حالته)"""
        if request.user.is_staff:
            return True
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
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not self._can_manage_order(request, self.get_object()):
            return Response({'error': 'غير مسموح بحذف هذا الطلب'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        """إنشاء طلب جديد"""
        # أي مستخدم مسجل يمكنه الشراء — ملف العميل يُنشأ تلقائياً عند أول طلب
        customer, _ = Customer.objects.get_or_create(user=request.user)

        # الحصول على المتجر الأول المفعّل
        shop = Shop.objects.filter(status=1).first()
        if not shop:
            return Response({'error': 'لا يوجد متجر مفعل'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = OrderCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        # سعر التوصيل يحسبه الخادم من شركة البائع المفعّلة — لا يُقبل سعر من المتصفح
        delivery_type = data.get('delivery_type', 'home')
        supplier_ids = {ld['supplier_id'] for ld in data['lines']}
        from ebaz_app.api.delivery_views import _wilaya_code_from_name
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

        total = 0
        for line_data in data['lines']:
            sp = SuppliedProduct.objects.get(
                product_id=line_data['product_id'],
                supplier_id=line_data['supplier_id'],
            )
            qty = line_data['quantity']
            line_total = sp.selling_price * qty
            total += line_total
            OrderLine.objects.create(
                order=order,
                product=sp.product,
                supplier=sp.supplier,
                quantity=qty,
                unit_price=sp.selling_price,
            )
            # خصم من المخزون
            sp.adjust_stock(-qty)

        # الإجمالي = المنتجات + التوصيل (وهو المبلغ الذي تحصّله الشركة عند الاستلام)
        order.total_price = total + order.delivery_price
        order.save(update_fields=['total_price'])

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
                    from ebaz_app.api.delivery_views import _normalize_dz_phone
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
        serializer = self.get_serializer(order)
        return Response(serializer.data)