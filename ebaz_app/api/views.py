# -*- coding: utf-8 -*-
"""
API Views لمتجر ebaz
"""

from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from django_filters.rest_framework import DjangoFilterBackend

from ebaz_app.api.permissions import IsSupplierOwner, IsAdminOrReadOnly, IsOrderOwner
from ebaz_app.models import (
    Supplier, Shop,
    ProductCategory, Product, ProductImage,
    SuppliedProduct, ShopProduct,
    Order, OrderLine, Customer,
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
        if self.action in ['my_products', 'my_orders', 'adjust_stock']:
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

    @action(detail=False, methods=['get'], url_path='me/orders')
    def my_orders(self, request):
        """طلبات البائع الحالي"""
        try:
            supplier = request.user.supplier
            if not supplier.is_approved or not supplier.enabled:
                return Response({'error': 'الحساب غير مفعل'}, status=status.HTTP_403_FORBIDDEN)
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
        return Product.objects.select_related('category').prefetch_related('images', 'supplied_products').all()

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

    @action(detail=True, methods=['post'], url_path='images')
    def upload_image(self, request, pk=None):
        """رفع صورة للمنتج"""
        product = self.get_object()
        image_file = request.FILES.get('image')
        if not image_file:
            return Response({'error': 'لم يتم تحديد صورة'}, status=status.HTTP_400_BAD_REQUEST)
        is_primary = request.data.get('is_primary', False)
        img = ProductImage.objects.create(
            product=product,
            image=image_file,
            alt_text=request.data.get('alt_text', product.name),
            is_primary=bool(is_primary),
        )
        serializer = ProductImageSerializer(img, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


# ==================== SuppliedProduct ====================

class SuppliedProductViewSet(viewsets.ModelViewSet):
    """منتجات البائعين — مخزون وأسعار"""
    serializer_class = SuppliedProductSerializer

    def get_queryset(self):
        qs = SuppliedProduct.objects.select_related('supplier', 'product').all()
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
        # ربط البائع الحالي تلقائياً
        if hasattr(self.request.user, 'supplier'):
            supplier = self.request.user.supplier
            from rest_framework.exceptions import PermissionDenied
            if not supplier.is_approved or not supplier.enabled:
                raise PermissionDenied('حسابك غير مفعل بعد')
            serializer.save(supplier=supplier)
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

class OrderViewSet(viewsets.ModelViewSet):
    """الطلبات"""
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return Order.objects.prefetch_related('lines').all()
        # العميل يرى طلباته فقط
        try:
            customer = user.customer
            return Order.objects.filter(customer=customer).prefetch_related('lines')
        except Customer.DoesNotExist:
            return Order.objects.none()

    def create(self, request, *args, **kwargs):
        """إنشاء طلب جديد"""
        try:
            customer = request.user.customer
        except Customer.DoesNotExist:
            return Response(
                {'error': 'يجب إكمال ملفك الشخصي أولاً'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # الحصول على المتجر الأول المفعّل
        shop = Shop.objects.filter(status=1).first()
        if not shop:
            return Response({'error': 'لا يوجد متجر مفعل'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = OrderCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        order = Order.objects.create(
            shop=shop,
            customer=customer,
            shipping_address=data['shipping_address'],
            shipping_city=data['shipping_city'],
            shipping_wilaya=data['shipping_wilaya'],
            shipping_phone=data['shipping_phone'],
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

        order.total_price = total
        order.save(update_fields=['total_price'])

        out_serializer = OrderSerializer(order, context={'request': request})
        return Response(out_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], url_path='change-status')
    def change_status(self, request, pk=None):
        """تغيير حالة الطلب (مسؤول أو بائع)"""
        order = self.get_object()
        new_status = request.data.get('status')
        valid = [s[0] for s in Order.STATUS_CHOICES]
        if new_status not in valid:
            return Response(
                {'error': f'حالة غير صالحة. الحالات المتاحة: {valid}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.status = new_status
        order.save(update_fields=['status', 'modified_on'])
        serializer = self.get_serializer(order)
        return Response(serializer.data)