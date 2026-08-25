# -*- coding: utf-8 -*-
"""
Auth Views — تسجيل دخول، تسجيل، بيانات المستخدم
"""

from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from ebaz_app.api.serializers import (
    RegisterSerializer,
    CustomerSerializer,
    CustomerUpdateSerializer,
    VendorRegisterSerializer,
    SupplierSerializer,
)
from ebaz_app.models import Customer, Supplier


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

        user = authenticate(username=username, password=password)
        if not user:
            return Response(
                {'error': 'بيانات تسجيل الدخول غير صحيحة'},
                status=status.HTTP_401_UNAUTHORIZED
            )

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


class MeView(APIView):
    """بيانات المستخدم الحالي"""
    authentication_classes = [SessionAuthentication, JWTAuthentication]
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
        """تحديث بيانات العميل"""
        user = request.user
        try:
            customer = user.customer
            serializer = CustomerUpdateSerializer(
                customer, data=request.data, partial=True,
                context={'request': request}
            )
            if serializer.is_valid():
                serializer.save()
                return Response({'message': 'تم التحديث بنجاح'})
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except Customer.DoesNotExist:
            return Response({'error': 'الملف الشخصي غير موجود'}, status=status.HTTP_404_NOT_FOUND)