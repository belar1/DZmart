# -*- coding: utf-8 -*-
"""
أمثلة على استخدام النماذج المستخرجة
"""

from ebaz_app.models import (
    Supplier, SupplierShop, SupplierType,
    Shop, ShopStatus, ShopStaff, 
    Product, ProductType, ProductMode, ShippingMode,
    SuppliedProduct, ShopProduct, ShopProductVisibility
)
from django.contrib.auth.models import User


def create_sample_data():
    """إنشاء بيانات تجريبية للاختبار"""
    
    print("إنشاء بيانات تجريبية...")
    
    # إنشاء مستخدمين
    admin_user, _ = User.objects.get_or_create(
        username='admin',
        defaults={
            'email': 'admin@example.com',
            'is_staff': True,
            'is_superuser': True
        }
    )
    if not admin_user.has_usable_password():
        admin_user.set_password('admin123')
        admin_user.save()
    
    supplier_user, _ = User.objects.get_or_create(
        username='supplier1',
        defaults={'email': 'supplier1@example.com'}
    )
    if not supplier_user.has_usable_password():
        supplier_user.set_password('supplier123')
        supplier_user.save()
    
    customer_user, _ = User.objects.get_or_create(
        username='customer1',
        defaults={'email': 'customer1@example.com'}
    )
    if not customer_user.has_usable_password():
        customer_user.set_password('customer123')
        customer_user.save()
    
    # إنشاء متجر
    shop = Shop.objects.create(
        name="متجري الإلكتروني",
        public_name="متجري - أفضل المتاجر",
        status=ShopStatus.ENABLED,
        currency="DZD",
        description="متجر إلكتروني رائع لبيع المنتجات المختلفة",
        short_description="أفضل المنتجات بأفضل الأسعار"
    )
    
    # إضافة المستخدم كموظف في المتجر
    ShopStaff.objects.create(shop=shop, user=admin_user)
    
    # إنشاء أنواع المنتجات
    electronics_type = ProductType.objects.create(
        name="إلكترونيات",
        description="جميع أنواع الأجهزة الإلكترونية"
    )
    
    clothing_type = ProductType.objects.create(
        name="ملابس",
        description="ملابس رجالية ونسائية وأطفال"
    )
    
    # إنشاء بائعين
    supplier1 = Supplier.objects.create(
        user=supplier_user,
        name="بائع الإلكترونيات",
        type=SupplierType.INTERNAL,
        stock_managed=True,
        enabled=True,
        is_approved=True,
        description="متخصص في بيع الإلكترونيات بأسعار منافسة"
    )
    
    supplier2 = Supplier.objects.create(
        name="بائع الملابس",
        type=SupplierType.EXTERNAL,
        stock_managed=True,
        enabled=True,
        is_approved=True,
        description="أفضل الملابس بأحدث الصيحات"
    )
    
    # ربط البائعين بالمتجر
    SupplierShop.objects.create(supplier=supplier1, shop=shop, is_approved=True)
    SupplierShop.objects.create(supplier=supplier2, shop=shop, is_approved=True)
    
    # إنشاء منتجات
    laptop = Product.objects.create(
        name="لابتوب Dell عالي الأداء",
        sku="DELL-LAPTOP-001",
        type=electronics_type,
        mode=ProductMode.NORMAL,
        shipping_mode=ShippingMode.SHIPPED,
        description="لابتوب Dell مع معالج Intel Core i7 وذاكرة 16GB",
        short_description="لابتوب عالي الأداء للمحترفين",
        width=35.6,
        height=2.5,
        depth=24.2,
        net_weight=2.1,
        gross_weight=2.5
    )
    
    shirt = Product.objects.create(
        name="قميص قطني أنيق",
        sku="SHIRT-001",
        type=clothing_type,
        mode=ProductMode.NORMAL,
        shipping_mode=ShippingMode.SHIPPED,
        description="قميص قطني مريح بألوان متعددة",
        short_description="قميص مثالي للاستخدام اليومي"
    )
    
    # إنشاء منتجات مزودة (مخزون البائعين)
    laptop_supplier1 = SuppliedProduct.objects.create(
        supplier=supplier1,
        product=laptop,
        sku="DELL-LAPTOP-SUP1",
        alert_limit=5,
        physical_count=50,
        logical_count=45,
        cost_price=3500.00,
        selling_price=4200.00,
        is_active=True
    )
    
    shirt_supplier2 = SuppliedProduct.objects.create(
        supplier=supplier2,
        product=shirt,
        sku="SHIRT-SUP2",
        alert_limit=10,
        physical_count=200,
        logical_count=180,
        cost_price=50.00,
        selling_price=85.00,
        is_active=True
    )
    
    # إنشاء منتجات المتجر
    shop_laptop = ShopProduct.objects.create(
        shop=shop,
        product=laptop,
        visibility=ShopProductVisibility.ALWAYS_VISIBLE,
        purchasable=True,
        default_price_value=4200.00,
        minimum_price_value=3800.00,
        minimum_purchase_quantity=1
    )
    
    shop_shirt = ShopProduct.objects.create(
        shop=shop,
        product=shirt,
        visibility=ShopProductVisibility.ALWAYS_VISIBLE,
        purchasable=True,
        default_price_value=85.00,
        minimum_price_value=75.00,
        minimum_purchase_quantity=1
    )
    
    # ربط البائعين بمنتجات المتجر
    shop_laptop.suppliers.add(supplier1)
    shop_shirt.suppliers.add(supplier2)
    
    print("✅ تم إنشاء البيانات التجريبية بنجاح!")
    print(f"📦 المتجر: {shop.name}")
    print(f"👥 البائعون: {supplier1.name}, {supplier2.name}")
    print(f"🛍️ المنتجات: {laptop.name}, {shirt.name}")
    print(f"📊 المخزون: {laptop_supplier1.physical_count} وحدة لابتوب, {shirt_supplier2.physical_count} وحدة قميص")
    
    return {
        'shop': shop,
        'suppliers': [supplier1, supplier2],
        'products': [laptop, shirt],
        'supplied_products': [laptop_supplier1, shirt_supplier2],
        'shop_products': [shop_laptop, shop_shirt],
        'users': {
            'admin': admin_user,
            'supplier': supplier_user,
            'customer': customer_user
        }
    }


def demo_supplier_management():
    """عرض إدارة البائعين"""
    print("\n=== عرض إدارة البائعين ===")
    
    # الحصول على أول بائع
    supplier = Supplier.objects.first()
    if supplier:
        print(f"البائع: {supplier.name}")
        print(f"النوع: {supplier.get_type_display()}")
        print(f"مفعل: {supplier.enabled}")
        print(f"موافق عليه: {supplier.is_approved}")
        print(f"يدير المخزون: {supplier.stock_managed}")
        
        # عرض منتجاته
        supplied_products = SuppliedProduct.objects.filter(supplier=supplier)
        print(f"عدد المنتجات: {supplied_products.count()}")
        
        for sp in supplied_products:
            print(f"  - {sp.product.name}: {sp.physical_count} وحدة (سعر: {sp.selling_price} دينار)")


def demo_stock_management():
    """عرض إدارة المخزون"""
    print("\n=== عرض إدارة المخزون ===")
    
    supplied_product = SuppliedProduct.objects.first()
    if supplied_product:
        print(f"المنتج: {supplied_product.product.name}")
        print(f"البائع: {supplied_product.supplier.name}")
        print(f"المخزون الفعلي: {supplied_product.physical_count}")
        print(f"المخزون المنطقي: {supplied_product.logical_count}")
        print(f"حد التنبيه: {supplied_product.alert_limit}")
        print(f"الحالة: {supplied_product.stock_status}")
        
        # تعديل المخزون
        print("\nتعديل المخزون (+10 وحدات)...")
        supplied_product.adjust_stock(10)
        print(f"المخزون الجديد: {supplied_product.physical_count}")


def demo_shop_products():
    """عرض منتجات المتجر"""
    print("\n=== عرض منتجات المتجر ===")
    
    shop = Shop.objects.first()
    if shop:
        print(f"المتجر: {shop.name}")
        
        shop_products = ShopProduct.objects.filter(shop=shop)
        print(f"عدد المنتجات: {shop_products.count()}")
        
        for sp in shop_products:
            print(f"\nالمنتج: {sp.product.name}")
            print(f"الرؤية: {sp.get_visibility_display()}")
            print(f"قابل للشراء: {sp.purchasable}")
            print(f"السعر: {sp.default_price_value} دينار")
            
            # عرض البائعين
            suppliers = sp.get_available_suppliers()
            print(f"البائعون المتاحون: {suppliers.count()}")
            for supplier in suppliers:
                supplied_product = SuppliedProduct.objects.filter(
                    supplier=supplier, 
                    product=sp.product
                ).first()
                if supplied_product:
                    print(f"  - {supplier.name}: {supplied_product.selling_price} دينار (المخزون: {supplied_product.logical_count})")


if __name__ == "__main__":
    # تشغيل الأمثلة
    try:
        data = create_sample_data()
        demo_supplier_management()
        demo_stock_management()
        demo_shop_products()
        print("\n✅ تم تشغيل جميع الأمثلة بنجاح!")
    except Exception as e:
        print(f"❌ خطأ: {e}")
        print("تأكد من تشغيل Django shell واستيراد النماذج بشكل صحيح")