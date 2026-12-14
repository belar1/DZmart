# -*- coding: utf-8 -*-
# هذا الملف يحتوي على صلاحيات API

from rest_framework import permissions


class IsSupplierOwner(permissions.BasePermission):
    """
    صلاحية للتحقق من أن المستخدم هو مالك البائع
    """
    
    def has_object_permission(self, request, view, obj):
        # السماح بالقراءة للجميع
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # التحقق من أن المستخدم هو مالك البائع
        if hasattr(obj, 'supplier'):
            return obj.supplier.user == request.user
        elif hasattr(obj, 'user'):
            return obj.user == request.user
        
        return False


class IsShopOwner(permissions.BasePermission):
    """
    صلاحية للتحقق من أن المستخدم هو مالك المتجر
    """
    
    def has_object_permission(self, request, view, obj):
        # السماح بالقراءة للجميع
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # التحقق من أن المستخدم هو مالك المتجر
        if hasattr(obj, 'shop'):
            return obj.shop.owner == request.user
        elif hasattr(obj, 'owner'):
            return obj.owner == request.user
        
        return False


class IsOrderOwner(permissions.BasePermission):
    """
    صلاحية للتحقق من أن المستخدم هو مالك الطلب
    """
    
    def has_object_permission(self, request, view, obj):
        # السماح بالقراءة للجميع
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # التحقق من أن المستخدم هو مالك الطلب أو البائع
        if hasattr(obj, 'customer'):
            return obj.customer.user == request.user
        elif hasattr(obj, 'supplier'):
            return obj.supplier.user == request.user
        
        return False


class IsAdminOrReadOnly(permissions.BasePermission):
    """
    صلاحية للتحقق من أن المستخدم هو مسؤول أو قراءة فقط
    """
    
    def has_permission(self, request, view):
        # السماح بالقراءة للجميع
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # التحقق من أن المستخدم هو مسؤول
        return request.user and request.user.is_staff


class IsAdminOrOwner(permissions.BasePermission):
    """
    صلاحية للتحقق من أن المستخدم هو مسؤول أو المالك
    """
    
    def has_object_permission(self, request, view, obj):
        # السماح بالقراءة للجميع
        if request.method in permissions.SAFE_METHODS:
            return True
        
        # التحقق من أن المستخدم هو مسؤول أو المالك
        if request.user and request.user.is_staff:
            return True
        
        # التحقق من أن المستخدم هو المالك
        if hasattr(obj, 'user'):
            return obj.user == request.user
        elif hasattr(obj, 'owner'):
            return obj.owner == request.user
        
        return False