# -*- coding: utf-8 -*-
"""
Auth Views — تسجيل دخول، تسجيل، بيانات المستخدم
"""

from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from dzmart_app.auth_security import (
    REFRESH_IP_LIMIT,
    REFRESH_WINDOW,
    REGISTER_IP_LIMIT,
    REGISTER_WINDOW,
    SCOPES,
    clear_login_failures,
    consume_scope_attempt,
    login_lock_seconds,
    record_login_failure,
    scope_lock_seconds,
    throttle_response,
)
from dzmart_app.api.serializers import (
    RegisterSerializer,
    CustomerSerializer,
    CustomerUpdateSerializer,
    VendorRegisterSerializer,
    SupplierSerializer,
)
from dzmart_app.models import Customer, Supplier


def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    """تسجيل عميل جديد"""
    permission_classes = [AllowAny]

    def post(self, request):
        wait = scope_lock_seconds(SCOPES['register'], request)
        if wait:
            return throttle_response(wait)
        consume_scope_attempt(
            SCOPES['register'], request, REGISTER_IP_LIMIT, REGISTER_WINDOW,
        )

        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            tokens = get_tokens_for_user(user)
            return Response({
                'message': 'تم إنشاء الحساب بنجاح',
                'tokens': tokens,
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'role': 'customer',
                }
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class VendorRegisterView(APIView):
    """تسجيل بائع جديد"""
    permission_classes = [AllowAny]

    def post(self, request):
        wait = scope_lock_seconds(SCOPES['register'], request)
        if wait:
            return throttle_response(wait)
        consume_scope_attempt(
            SCOPES['register'], request, REGISTER_IP_LIMIT, REGISTER_WINDOW,
        )

        serializer = VendorRegisterSerializer(data=request.data)
        if serializer.is_valid():
            supplier = serializer.save()
            tokens = get_tokens_for_user(supplier.user)
            return Response({
                'message': 'تم إنشاء حساب البائع — في انتظار موافقة المسؤول',
                'tokens': tokens,
                'user': {
                    'id': supplier.user.id,
                    'username': supplier.user.username,
                    'role': 'vendor',
                    'is_approved': supplier.is_approved,
                }
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    """تسجيل الدخول"""
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        if not username or not password:
            return Response(
                {'error': 'اسم المستخدم وكلمة المرور مطلوبان'},
                status=status.HTTP_400_BAD_REQUEST
            )

        wait = login_lock_seconds(SCOPES['api_login'], request, username)
        if wait:
            return throttle_response(wait)

        user = authenticate(username=username, password=password)
        if not user:
            record_login_failure(SCOPES['api_login'], request, username)
            return Response(
                {'error': 'بيانات تسجيل الدخول غير صحيحة'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        clear_login_failures(SCOPES['api_login'], request, username)
        tokens = get_tokens_for_user(user)

        # تحديد الدور
        role = 'customer'
        extra = {}
        if user.is_staff or user.is_superuser:
            role = 'admin'
        elif hasattr(user, 'supplier'):
            role = 'vendor'
            extra['is_approved'] = user.supplier.is_approved
            extra['supplier_id'] = user.supplier.id
        elif getattr(user, 'staff_of', None) and user.staff_of.is_active:
            # حساب مساعد تابع لبائع — نفس بوابة الدخول
            role = 'staff'
            staff = user.staff_of
            extra['staff_role'] = staff.role
            extra['supplier_id'] = staff.supplier_id
            extra['supplier_name'] = staff.supplier.name

        return Response({
            'tokens': tokens,
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'role': role,
                **extra,
            }
        })


class RateLimitedTokenRefreshView(TokenRefreshView):
    """تجديد JWT مع حد لمعدل الطلبات لكل عنوان IP."""

    def post(self, request, *args, **kwargs):
        wait = scope_lock_seconds(SCOPES['refresh'], request)
        if wait:
            return throttle_response(wait)
        consume_scope_attempt(
            SCOPES['refresh'], request, REFRESH_IP_LIMIT, REFRESH_WINDOW,
        )
        return super().post(request, *args, **kwargs)


class LogoutView(APIView):
    """إبطال refresh token عند تسجيل الخروج (blacklist)."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        refresh = request.data.get('refresh')
        if refresh:
            try:
                RefreshToken(refresh).blacklist()
            except (TokenError, AttributeError):
                # رمز منتهٍ أو غير صالح: النتيجة المطلوبة (عدم استخدامه) محققة أصلاً.
                pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    """بيانات المستخدم الحالي"""
    # JWT only: a live Django-admin session cookie (localhost-wide) must never
    # override the frontend's identity — session auth here poisoned /auth/me/
    # into returning the admin user for every logged-in vendor.
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        role = 'customer'
        extra = {}

        if user.is_staff or user.is_superuser:
            role = 'admin'
        elif hasattr(user, 'supplier'):
            role = 'vendor'
            extra['supplier_id'] = user.supplier.id
            extra['is_approved'] = user.supplier.is_approved
            extra['supplier_name'] = user.supplier.name
            # معرف متجر البائع — لروابط «زيارة متجري» من لحظة الدخول
            shop_link = user.supplier.supplier_shops.select_related('shop').first()
            if shop_link:
                extra['shop_id'] = shop_link.shop_id
        elif getattr(user, 'staff_of', None) and user.staff_of.is_active:
            # حساب مساعد تابع لبائع — يدخل من نفس صفحة الدخول
            role = 'staff'
            staff = user.staff_of
            extra['staff_role'] = staff.role
            extra['supplier_id'] = staff.supplier_id
            extra['supplier_name'] = staff.supplier.name

        # ملف العميل (هاتف/عنوان) — يُنشأ تلقائياً عند أول طلب أو تعديل
        if hasattr(user, 'customer'):
            extra['phone'] = user.customer.phone or (user.supplier.phone if hasattr(user, 'supplier') else '')
            extra['address'] = user.customer.address
            extra['city'] = user.customer.city
            extra['wilaya'] = user.customer.wilaya

        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'role': role,
            **extra,
        })

    def patch(self, request):
        """تحديث إعدادات المستخدم — للعملاء والبائعين والإدارة معاً.
        الاسم (first_name) لحساب البائع يتزامن مع اسم البائع في السجلات."""
        user = request.user
        data = request.data

        if 'first_name' in data:
            user.first_name = str(data['first_name']).strip()
        if 'last_name' in data:
            user.last_name = str(data['last_name']).strip()
        if 'email' in data:
            user.email = str(data['email']).strip()
        user.save()

        # حساب البائع: الاسم التجاري يتبع الاسم، وينعكس على متاجره
        if 'first_name' in data and hasattr(user, 'supplier'):
            name = user.first_name.strip()
            if name:
                user.supplier.name = name
                user.supplier.save(update_fields=['name'])
                for link in user.supplier.supplier_shops.select_related('shop'):
                    link.shop.name = name
                    link.shop.save(update_fields=['name'])

        # ملف العميل (هاتف/عنوان/ولاية/مدينة) — يُنشأ تلقائياً عند أول تعديل
        customer_fields = ['phone', 'address', 'city', 'wilaya']
        if any(f in data for f in customer_fields):
            customer, _ = Customer.objects.get_or_create(user=user)
            for field in customer_fields:
                if field in data:
                    setattr(customer, field, str(data[field]).strip())
            customer.save()
            # نفس الرقم لملف البائع — الحساب واحد
            if 'phone' in data and hasattr(user, 'supplier'):
                user.supplier.phone = data['phone']
                user.supplier.save(update_fields=['phone'])

        return Response({'message': 'تم التحديث بنجاح'})