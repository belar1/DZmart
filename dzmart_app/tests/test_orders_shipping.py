# -*- coding: utf-8 -*-
"""اختبارات أساسية للطلبات: الحساب، المخزون، عزل البائعين، وتسعير الشحن."""
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from dzmart_app.models import (
    Order,
    Product,
    ProductCategory,
    ShippingProfile,
    ShippingRule,
    Shop,
    ShopStatus,
    Supplier,
    SupplierShop,
    SuppliedProduct,
)


User = get_user_model()
TEST_SETTINGS = {
    'PASSWORD_HASHERS': ['django.contrib.auth.hashers.MD5PasswordHasher'],
    'TRUST_X_FORWARDED_FOR': False,
}


def make_user(username):
    return User.objects.create_user(
        username=username,
        email=f'{username}@example.com',
        password='StrongPass!234',
    )


@override_settings(**TEST_SETTINGS)
class OrderApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.customer_user = make_user('order_customer')
        self.vendor_a_user = make_user('vendor_a')
        self.vendor_b_user = make_user('vendor_b')

        self.supplier_a = Supplier.objects.create(
            user=self.vendor_a_user, name='Vendor A', is_approved=True,
        )
        self.supplier_b = Supplier.objects.create(
            user=self.vendor_b_user, name='Vendor B', is_approved=True,
        )

        self.shop = Shop.objects.create(
            name='main-shop',
            public_name='Main Shop',
            status=ShopStatus.ENABLED,
        )
        SupplierShop.objects.create(
            supplier=self.supplier_a, shop=self.shop, is_approved=True,
        )
        SupplierShop.objects.create(
            supplier=self.supplier_b, shop=self.shop, is_approved=True,
        )

        category = ProductCategory.objects.create(name='Cat', slug='cat')
        self.product_a = Product.objects.create(
            name='Product A', sku='SKU-A', category=category,
        )
        self.product_b = Product.objects.create(
            name='Product B', sku='SKU-B', category=category,
        )
        self.offer_a = SuppliedProduct.objects.create(
            supplier=self.supplier_a,
            product=self.product_a,
            selling_price=Decimal('1500.00'),
            physical_count=10,
            logical_count=10,
            is_active=True,
        )
        self.offer_b = SuppliedProduct.objects.create(
            supplier=self.supplier_b,
            product=self.product_b,
            selling_price=Decimal('2000.00'),
            physical_count=10,
            logical_count=10,
            is_active=True,
        )

        profile = ShippingProfile.objects.create(
            supplier=self.supplier_a, name='Default', is_default=True,
        )
        ShippingRule.objects.create(
            profile=profile,
            wilaya_id=16,
            wilaya_name='الجزائر',
            home_price=Decimal('500.00'),
            stop_desk_price=Decimal('300.00'),
            home_enabled=True,
            stop_desk_enabled=True,
        )

    def create_order(self):
        self.client.force_authenticate(self.customer_user)
        response = self.client.post(
            '/api/orders/',
            {
                'shipping_address': 'Rue 1, Alger',
                'shipping_city': 'Alger',
                'shipping_wilaya': '16 - الجزائر',
                'shipping_phone': '0550123456',
                'delivery_type': 'home',
                'lines': [{
                    'product_id': self.product_a.id,
                    'supplier_id': self.supplier_a.id,
                    'quantity': 2,
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return Order.objects.get(pk=response.data['id'])

    def test_create_order_calculates_total_and_decrements_stock(self):
        order = self.create_order()

        self.assertEqual(order.delivery_price, Decimal('500.00'))
        self.assertEqual(order.total_price, Decimal('3500.00'))
        line = order.lines.get()
        self.assertEqual(line.unit_price, Decimal('1500.00'))
        self.assertEqual(line.line_total, Decimal('3000.00'))

        self.offer_a.refresh_from_db()
        self.assertEqual(self.offer_a.logical_count, 8)
        self.assertEqual(self.offer_a.physical_count, 8)

    def test_vendor_only_sees_orders_containing_its_products(self):
        order = self.create_order()

        self.client.force_authenticate(self.vendor_a_user)
        response = self.client.get('/api/orders/')
        self.assertEqual(response.status_code, 200)
        ids = [item['id'] for item in response.data['results']]
        self.assertIn(order.id, ids)

        self.client.force_authenticate(self.vendor_b_user)
        response = self.client.get('/api/orders/')
        self.assertEqual(response.status_code, 200)
        ids = [item['id'] for item in response.data['results']]
        self.assertNotIn(order.id, ids)

    def test_vendor_cannot_modify_other_vendors_order(self):
        order = self.create_order()

        self.client.force_authenticate(self.vendor_b_user)
        response = self.client.patch(
            f'/api/orders/{order.id}/', {'status': 'confirmed'}, format='json',
        )
        self.assertIn(response.status_code, (403, 404))

        response = self.client.post(
            f'/api/orders/{order.id}/update-shipping/',
            {'shipping_city': 'Oran'}, format='json',
        )
        self.assertIn(response.status_code, (403, 404))

        order.refresh_from_db()
        self.assertEqual(order.status, 'pending')
        self.assertEqual(order.shipping_city, 'Alger')

    def test_vendor_can_update_own_order_status(self):
        order = self.create_order()

        self.client.force_authenticate(self.vendor_a_user)
        response = self.client.patch(
            f'/api/orders/{order.id}/', {'status': 'confirmed'}, format='json',
        )
        self.assertEqual(response.status_code, 200, response.data)
        order.refresh_from_db()
        self.assertEqual(order.status, 'confirmed')

    def test_shipping_cost_uses_vendor_profile_and_delivery_type(self):
        response = self.client.get('/api/delivery/shipping-cost/', {
            'wilaya_id': 16,
            'delivery_type': 'home',
            'supplier_id': self.supplier_a.id,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['source'], 'vendor_profile')
        self.assertEqual(response.data[0]['cost'], 500.0)

        profile = ShippingProfile.objects.get(supplier=self.supplier_a)
        profile.rules.update(stop_desk_enabled=False)

        response = self.client.get('/api/delivery/shipping-cost/', {
            'wilaya_id': 16,
            'delivery_type': 'desk',
            'supplier_id': self.supplier_a.id,
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])
