# -*- coding: utf-8 -*-
"""
API Serializers لمتجر DZ MART
"""

from rest_framework import serializers
from django.db import transaction
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from dzmart_app.models import (
    Customer, Supplier, Shop, SupplierShop, Follow,
    ProductCategory, Product, ProductImage,
    SuppliedProduct,
    Order, OrderLine,
    ShippingProfile, ShippingRule,
    Advertisement,
    Wilaya, Commune,
)


# ==================== Auth Serializers ====================

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']
        read_only_fields = ['id']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password2 = serializers.CharField(write_only=True, label='تأكيد كلمة المرور')

    class Meta:
        model = User
        fields = ['username', 'email', 'first_name', 'last_name', 'password', 'password2']

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password2'):
            raise serializers.ValidationError({'password': 'كلمتا المرور غير متطابقتين'})

        # سياسة كلمات المرور في settings كانت معرّفة لكن غير مطبقة على التسجيل.
        candidate = User(
            username=attrs.get('username', ''),
            email=attrs.get('email', ''),
            first_name=attrs.get('first_name', ''),
            last_name=attrs.get('last_name', ''),
        )
        try:
            validate_password(attrs['password'], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        Customer.objects.create(user=user)
        return user


class CustomerSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Customer
        fields = ['id', 'user', 'phone', 'address', 'city', 'wilaya', 'created_on']
        read_only_fields = ['id', 'created_on']


class CustomerUpdateSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', required=False)
    last_name = serializers.CharField(source='user.last_name', required=False)
    email = serializers.EmailField(source='user.email', required=False)

    class Meta:
        model = Customer
        fields = ['first_name', 'last_name', 'email', 'phone', 'address', 'city', 'wilaya']

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        for attr, value in user_data.items():
            setattr(instance.user, attr, value)
        instance.user.save()
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


# ==================== Supplier ====================

class SupplierSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    active_products_count = serializers.ReadOnlyField()

    class Meta:
        model = Supplier
        fields = [
            'id', 'name', 'description', 'phone', 'address',
            'enabled', 'is_approved', 'logo_url',
            'active_products_count', 'created_on',
        ]
        read_only_fields = ['id', 'is_approved', 'created_on']

    def get_logo_url(self, obj):
        request = self.context.get('request')
        if obj.logo and request:
            return request.build_absolute_uri(obj.logo.url)
        return None


class VendorRegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    shop_name = serializers.CharField(max_length=64)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('اسم المستخدم مستخدم بالفعل')
        return value

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('البريد الإلكتروني مستخدم بالفعل')
        return value

    def validate(self, attrs):
        candidate = User(
            username=attrs.get('username', ''),
            email=attrs.get('email', ''),
        )
        try:
            validate_password(attrs.get('password', ''), user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
        )
        # اسم البائع = اسم الدخول، واسم المتجر (العلني) يبقى منفصلاً له
        supplier = Supplier.objects.create(
            user=user,
            name=validated_data['username'],
            phone=validated_data.get('phone', ''),
            description=validated_data.get('description', ''),
            is_approved=False,
        )
        # إنشاء المتجر وربطه بالبائع فوراً عند التسجيل —
        # حتى يجده المسؤول في الإدارة (بائعو المتاجر) مباشرة دون أن
        # يضطر البائع لفتح صفحة إعدادات المتجر أولاً
        shop = Shop.objects.create(
            name=validated_data['username'],
            public_name=validated_data['shop_name'],
            description=validated_data.get('description', ''),
        )
        SupplierShop.objects.create(
            supplier=supplier, shop=shop, is_approved=supplier.is_approved,
        )
        return supplier


# ==================== Shop ====================

class ShopSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    cover_image_url = serializers.SerializerMethodField()
    is_enabled = serializers.ReadOnlyField()
    followers_count = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    approved = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = [
            'id', 'name', 'public_name', 'currency',
            'description', 'short_description',
            'logo_url', 'cover_image_url', 'is_enabled', 'created_on',
            'followers_count', 'is_following', 'approved',
        ]
        read_only_fields = ['id', 'created_on']

    def get_logo_url(self, obj):
        request = self.context.get('request')
        if obj.logo and request:
            return request.build_absolute_uri(obj.logo.url)
        return None

    def get_cover_image_url(self, obj):
        request = self.context.get('request')
        if obj.cover_image and request:
            return request.build_absolute_uri(obj.cover_image.url)
        return None

    def get_followers_count(self, obj):
        annotated = getattr(obj, 'n_followers', None)
        return annotated if annotated is not None else obj.followers.count()

    def get_is_following(self, obj):
        annotated = getattr(obj, 'user_following', None)
        if annotated is not None:
            return annotated
        request = self.context.get('request')
        user = request.user if request else None
        if not user or not user.is_authenticated:
            return False
        return Follow.objects.filter(customer__user=user, shop=obj).exists()

    def get_approved(self, obj):
        return obj.supplier_shops.filter(is_approved=True).exists()


# ==================== Product ====================

class ProductCategorySerializer(serializers.ModelSerializer):
    # رابط نسبي يعمل عبر بروكسي Vite في التطوير وعلى نفس الأصل في الإنتاج
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductCategory
        fields = ['id', 'name', 'slug', 'description', 'parent', 'image_url']

    def get_image_url(self, obj):
        return obj.image.url if obj.image else None


class ProductImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ['id', 'image_url', 'alt_text', 'is_primary', 'sort_order']

    def get_image_url(self, obj):
        request = self.context.get('request')
        if obj.image and request:
            return request.build_absolute_uri(obj.image.url)
        return None


def _suppliers_payload(obj):
    """البائعون المتاحون للمنتج مرتبين من الأرخص — يستهلكه عرض القائمة والتفاصيل"""
    supplied = obj.supplied_products.filter(
        is_active=True, logical_count__gt=0,
        supplier__enabled=True, supplier__is_approved=True
    ).select_related('supplier').prefetch_related('quantity_tiers').order_by('selling_price')
    return [
        {
            'supplier_id': sp.supplier.id,
            'supplier_name': sp.supplier.name,
            'shop_id': sp.supplier.supplier_shops.select_related('shop').first().shop_id if sp.supplier.supplier_shops.exists() else None,
            'price': str(sp.selling_price),
            'stock': sp.logical_count,
            'stock_status': sp.stock_status,
            # درجات عروض الكمية المفعلة — بطاقات «باك العروض» عند الزبون
            'quantity_tiers': [
                {
                    'quantity': t.quantity,
                    'price': str(t.price),
                    'is_most_popular': t.is_most_popular,
                    'savings': str(t.savings),
                }
                for t in sp.quantity_tiers.filter(is_active=True).order_by('quantity')
            ],
        }
        for sp in supplied
    ]


class ProductListSerializer(serializers.ModelSerializer):
    """مختصر للقوائم"""
    category_name = serializers.CharField(source='category.name', read_only=True)
    primary_image = ProductImageSerializer(read_only=True)
    # أول 4 صور — بطاقة المنتج بأسهم تمرير (نمط Ozon)
    images_preview = serializers.SerializerMethodField()
    min_price = serializers.ReadOnlyField()
    suppliers_available = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'sku', 'slug',
            'short_description', 'category_name',
            'category', 'mode', 'attributes',
            'primary_image', 'images_preview', 'min_price', 'suppliers_available',
            'created_on',
        ]

    def get_images_preview(self, obj):
        imgs = list(obj.images.all()[:4])
        return ProductImageSerializer(imgs, many=True, context=self.context).data

    def get_suppliers_available(self, obj):
        return _suppliers_payload(obj)


class ProductDetailSerializer(serializers.ModelSerializer):
    """تفاصيل كاملة"""
    category = ProductCategorySerializer(read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    min_price = serializers.ReadOnlyField()
    suppliers_available = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'sku', 'slug',
            'description', 'description_format', 'short_description',
            'category', 'mode', 'shipping_mode',
            'width', 'height', 'depth', 'net_weight',
            'variation_parent', 'attributes',
            'images', 'min_price', 'suppliers_available',
            'created_on', 'modified_on',
        ]

    def get_suppliers_available(self, obj):
        return _suppliers_payload(obj)


class ProductWriteSerializer(serializers.ModelSerializer):
    """للإنشاء والتعديل — نقطة خنق التطهير: أي وصف html يُطهَّر هنا
    قبل الحفظ، فلا يصل HTML خام لقاعدة البيانات أبداً مهما كان مصدر الطلب."""
    description_format = serializers.ChoiceField(
        choices=Product.DescriptionFormat.choices,
        default=Product.DescriptionFormat.TEXT,
        required=False,
    )

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'sku', 'slug', 'category',
            'description', 'description_format', 'short_description',
            'mode', 'shipping_mode',
            'width', 'height', 'depth', 'net_weight',
            'variation_parent', 'attributes',
        ]

    def validate(self, attrs):
        from dzmart_app.richtext import (
            MAX_DESCRIPTION_HTML_CHARS,
            sanitize_product_description,
        )
        fmt = attrs.get(
            'description_format',
            getattr(self.instance, 'description_format', Product.DescriptionFormat.TEXT)
            if self.instance else Product.DescriptionFormat.TEXT,
        )
        if fmt == Product.DescriptionFormat.HTML and 'description' in attrs:
            raw = attrs['description'] or ''
            if len(raw) > MAX_DESCRIPTION_HTML_CHARS:
                raise serializers.ValidationError({
                    'description': f'الوصف يتجاوز الحد الأقصى ({MAX_DESCRIPTION_HTML_CHARS:,} حرف)',
                })
            attrs['description'] = sanitize_product_description(raw)
            attrs['description_format'] = Product.DescriptionFormat.HTML
        elif 'description' in attrs:
            # نص عادي: يُحفظ كما هو ويُعرض مُهرَّباً — لا يتحول لعناصر أبداً
            attrs['description_format'] = Product.DescriptionFormat.TEXT
        return attrs


# ==================== SuppliedProduct ====================

class QuantityTierSerializer(serializers.ModelSerializer):
    """درجة عرض كمية — قراءة وكتابة متداخلة داخل عرض البائع"""
    savings = serializers.ReadOnlyField()

    class Meta:
        from dzmart_app.models import QuantityTier
        model = QuantityTier
        fields = ['id', 'quantity', 'price', 'is_most_popular', 'is_active', 'savings']

    def validate(self, attrs):
        from dzmart_app.models import SuppliedProduct
        # السعر لا يجوز أن يزيد عن شراء القطع منفردة — وإلا تصبح الدرجة مشبوهاً
        quantity = attrs.get('quantity')
        price = attrs.get('price')
        offer = None
        if self.instance:
            offer = self.instance.offer
            quantity = attrs.get('quantity', self.instance.quantity)
            price = attrs.get('price', self.instance.price)
        elif 'offer' in self.context:
            offer = self.context['offer']
        if offer and quantity and price is not None:
            if price > offer.selling_price * quantity:
                raise serializers.ValidationError({
                    'price': 'سعر الدرجة أغلى من الشراء المفرد — يجب أن يكون الباك أرخص'
                })
            if quantity < 1 or quantity > 999:
                raise serializers.ValidationError({'quantity': 'الكمية بين 1 و 999'})
        return attrs


class SuppliedProductSerializer(serializers.ModelSerializer):
    product = ProductListSerializer(read_only=True)
    product_id = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(), source='product', write_only=True
    )
    stock_status = serializers.ReadOnlyField()
    quantity_tiers = QuantityTierSerializer(many=True, read_only=True)
    # الكتابة المتداخلة: قائمة الدرجات تُستبدل كاملة عند كل حفظ
    tiers_input = serializers.ListField(
        child=serializers.DictField(), write_only=True, required=False,
        help_text='[{quantity, price, is_most_popular}] — تُستبدل كاملة عند الحفظ'
    )

    class Meta:
        model = SuppliedProduct
        fields = [
            'id', 'product', 'product_id',
            'sku', 'alert_limit',
            'physical_count', 'logical_count',
            'cost_price', 'selling_price',
            'stock_status', 'is_active',
            'quantity_tiers', 'tiers_input',
            'created_on', 'modified_on',
        ]
        read_only_fields = ['id', 'created_on', 'modified_on']

    def _save_tiers(self, offer, tiers_data):
        """استبدال الدرجات كاملة — بسيط وآمن، والتحقق بسيال الكمية المكرر"""
        from dzmart_app.models import QuantityTier
        if tiers_data is None:
            return
        seen_qty = set()
        cleaned = []
        for row in tiers_data:
            try:
                qty = int(row.get('quantity'))
                price = float(row.get('price') or 0)
            except (TypeError, ValueError):
                raise serializers.ValidationError({'tiers_input': 'درجة غير صالحة'})
            if qty < 1 or qty > 999:
                raise serializers.ValidationError({'tiers_input': f'الكمية بين 1 و 999 ({qty})'})
            if qty in seen_qty:
                raise serializers.ValidationError({'tiers_input': f'الكمية {qty} مكررة'})
            if price <= 0:
                raise serializers.ValidationError({'tiers_input': f'سعر الدرجة {qty} غير صالح'})
            if price > float(offer.selling_price) * qty:
                raise serializers.ValidationError({
                    'tiers_input': f'سعر الدرجة {qty} أغلى من الشراء المفرد'
                })
            seen_qty.add(qty)
            cleaned.append({'quantity': qty, 'price': price,
                            'is_most_popular': bool(row.get('is_most_popular'))})

        with transaction.atomic():
            offer.quantity_tiers.all().delete()
            popular = [c for c in cleaned if c['is_most_popular']]
            # شارة واحدة فقط — إن علّم أكثر من درجة نأخذ الأولى
            popular_qty = popular[0]['quantity'] if popular else None
            for c in cleaned:
                QuantityTier.objects.create(
                    offer=offer,
                    quantity=c['quantity'],
                    price=c['price'],
                    is_most_popular=(c['quantity'] == popular_qty),
                )

    def create(self, validated_data):
        tiers_data = validated_data.pop('tiers_input', None)
        offer = super().create(validated_data)
        self._save_tiers(offer, tiers_data)
        return offer

    def update(self, instance, validated_data):
        tiers_data = validated_data.pop('tiers_input', None)
        offer = super().update(instance, validated_data)
        self._save_tiers(offer, tiers_data)
        return offer


class StockAdjustSerializer(serializers.Serializer):
    delta = serializers.IntegerField()
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def validate_delta(self, value):
        if value == 0:
            raise serializers.ValidationError('يجب أن يكون التغيير غير صفر')
        return value


# ==================== Order ====================

class OrderLineWriteSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    supplier_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)


class OrderCreateSerializer(serializers.Serializer):
    shipping_address = serializers.CharField()
    shipping_city = serializers.CharField(max_length=64)
    shipping_wilaya = serializers.CharField(max_length=64)
    shipping_phone = serializers.CharField(max_length=20)
    delivery_type = serializers.ChoiceField(choices=['home', 'desk'], required=False, default='home')
    customer_notes = serializers.CharField(required=False, allow_blank=True)
    lines = OrderLineWriteSerializer(many=True, min_length=1)

    def validate_lines(self, lines):
        for line in lines:
            try:
                sp = SuppliedProduct.objects.get(
                    product_id=line['product_id'],
                    supplier_id=line['supplier_id'],
                    is_active=True,
                    supplier__is_approved=True,
                )
                if sp.logical_count < line['quantity']:
                    raise serializers.ValidationError(
                        f'المخزون غير كافٍ للمنتج #{line["product_id"]}'
                    )
            except SuppliedProduct.DoesNotExist:
                raise serializers.ValidationError(
                    f'البائع أو المنتج غير متاح: product={line["product_id"]}'
                )
        return lines


class OrderLineSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    supplier_name = serializers.CharField(source='supplier.name', read_only=True)
    line_total = serializers.ReadOnlyField()

    class Meta:
        model = OrderLine
        fields = [
            'id', 'product', 'product_name',
            'supplier', 'supplier_name',
            'quantity', 'unit_price', 'line_total',
        ]


class OrderSerializer(serializers.ModelSerializer):
    lines = OrderLineSerializer(many=True, read_only=True)
    customer_name = serializers.CharField(source='customer.__str__', read_only=True)
    shipment = serializers.SerializerMethodField()
    order_number = serializers.SerializerMethodField()
    assigned_to_name = serializers.CharField(
        source='assigned_to.first_name', read_only=True, default=None)

    def get_order_number(self, obj):
        """رقم عرض قصير بنمط ORD-0042"""
        return f'ORD-{obj.id:04d}'

    class Meta:
        model = Order
        fields = [
            'id', 'order_number', 'status', 'customer_name',
            'shipping_address', 'shipping_city',
            'shipping_wilaya', 'shipping_phone',
            'delivery_type', 'delivery_price', 'total_price', 'customer_notes',
            'carrier_deduction',
            'assigned_to', 'assigned_to_name',
            'lines', 'shipment', 'created_on', 'modified_on',
        ]
        read_only_fields = ['id', 'total_price', 'created_on', 'modified_on']

    def get_shipment(self, obj):
        """بيانات الشحنة إن وُجدت + هل تدعم شركة التوصيل طباعة الملصق"""
        shipment = getattr(obj, 'shipment', None)
        if not shipment:
            return None
        from dzmart_app.delivery import get_provider_class
        cls = get_provider_class(shipment.provider.provider_id)
        return {
            'tracking_id': shipment.tracking_id,
            'provider_id': shipment.provider.provider_id,
            'provider_name': shipment.provider.name,
            'delivery_type': shipment.delivery_type,
            # شركات Ecotrack فقط تملك endpoint للملصق (مثل ZRExpress لا تدعم)
            'has_label': hasattr(cls, 'get_label'),
        }


# ==================== Shipping Profile & Rules ====================

class ShippingRuleSerializer(serializers.ModelSerializer):
    wilaya_name = serializers.CharField(read_only=True)
    wilaya_id = serializers.IntegerField()

    class Meta:
        model = ShippingRule
        fields = [
            'id', 'wilaya_id', 'wilaya_name',
            'home_price', 'stop_desk_price',
            'home_enabled', 'stop_desk_enabled',
        ]
        read_only_fields = ['id', 'wilaya_name']


class ShippingRuleCreateSerializer(serializers.ModelSerializer):
    wilaya_id = serializers.IntegerField()
    home_price = serializers.DecimalField(max_digits=10, decimal_places=2, default=0)
    stop_desk_price = serializers.DecimalField(max_digits=10, decimal_places=2, default=0)
    home_enabled = serializers.BooleanField(default=True)
    stop_desk_enabled = serializers.BooleanField(default=False)

    class Meta:
        model = ShippingRule
        fields = [
            'wilaya_id', 'wilaya_name', 'home_price', 'stop_desk_price',
            'home_enabled', 'stop_desk_enabled',
        ]
        read_only_fields = ['wilaya_name']

    def create(self, validated_data):
        if not validated_data.get('wilaya_name'):
            from dzmart_app.models import Wilaya
            wilaya = Wilaya.objects.filter(code=validated_data['wilaya_id']).first()
            validated_data['wilaya_name'] = wilaya.name_ar if wilaya else str(validated_data['wilaya_id'])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'wilaya_id' in validated_data and not validated_data.get('wilaya_name'):
            from dzmart_app.models import Wilaya
            wilaya = Wilaya.objects.filter(code=validated_data['wilaya_id']).first()
            if wilaya:
                validated_data['wilaya_name'] = wilaya.name_ar
        return super().update(instance, validated_data)


class ShippingProfileSerializer(serializers.ModelSerializer):
    rules = ShippingRuleSerializer(many=True, read_only=True)
    supplier_name = serializers.CharField(source='supplier.name', read_only=True)

    class Meta:
        model = ShippingProfile
        fields = [
            'id', 'name', 'description', 'is_default', 'is_active',
            'rules', 'supplier_name',
            'created_on', 'modified_on',
        ]


class ShippingProfileCreateSerializer(serializers.ModelSerializer):
    rules = serializers.ListField(
        child=serializers.DictField(), write_only=True, required=False
    )

    class Meta:
        model = ShippingProfile
        fields = ['id', 'name', 'description', 'is_default', 'is_active', 'rules']


class WilayaSerializer(serializers.ModelSerializer):
    name_ar = serializers.CharField(read_only=True)
    name_fr = serializers.CharField(read_only=True)

    class Meta:
        model = Wilaya
        fields = ['code', 'name_ar', 'name_fr']


class CommuneSerializer(serializers.ModelSerializer):
    name_ar = serializers.CharField(read_only=True)
    name_fr = serializers.CharField(read_only=True)

    class Meta:
        model = Commune
        fields = ['code_commune', 'name_ar', 'name_fr', 'wilaya_id']

# ==================== Advertisement ====================

class AdvertisementSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    cta_url = serializers.SerializerMethodField()
    bg_image_url = serializers.SerializerMethodField()

    class Meta:
        model = Advertisement
        fields = ['id', 'title', 'image_url', 'link', 'caption',
                  'headline', 'subtitle', 'button_text', 'cta_url', 'ends_at', 'bg_color', 'bg_image_url', 'slide_seconds']

    def get_image_url(self, obj):
        return obj.image.url if obj.image else None

    def get_bg_image_url(self, obj):
        return obj.bg_image.url if obj.bg_image else None

    def get_cta_url(self, obj):
        """وجهة الزر: صفحة المنتج المرتبط أولاً ثم الرابط اليدوي"""
        if obj.product_id:
            return f"/products/{obj.product.slug or obj.product_id}"
        return obj.link or None

# Add these at the end of the file