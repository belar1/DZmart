# -*- coding: utf-8 -*-
"""
محرك نظام الإضافات (Plugin Engine) لشركات التوصيل
كل شركة توصيل تُنفّذ هذا الـ Interface
"""
from abc import ABC, abstractmethod
from typing import Optional


class BaseDeliveryProvider(ABC):
    """الصنف الأساسي الذي يجب على كل شركة توصيل أن ترثه"""

    # معرف الإضافة (يجب أن يكون فريداً)
    provider_id: str = ""
    # الاسم المعروض للمدير والبائع
    name: str = ""
    # وصف مختصر
    description: str = ""
    # رابط الشعار (يُحفظ في media)
    logo: str = ""
    # الحقول التي يحتاجها البائع لإعداد الحساب
    # مثال: [{"key": "token", "label": "Token API", "type": "password"}, ...]
    required_fields: list = []

    def __init__(self, credentials: dict):
        """
        credentials: dict يحتوي على مفاتيح البائع المحفوظة في قاعدة البيانات
        """
        self.credentials = credentials

    @abstractmethod
    def get_shipping_cost(self, wilaya_id: int, delivery_type: str) -> Optional[float]:
        """
        جلب سعر التوصيل
        :param wilaya_id: رقم الولاية (1-58)
        :param delivery_type: 'home' أو 'desk'
        :return: السعر بالدينار أو None في حال الفشل
        """
        pass

    @abstractmethod
    def create_shipment(self, order_data: dict) -> dict:
        """
        إرسال الطرد لشركة التوصيل
        :param order_data: dict يحتوي على معلومات الطلب
        :return: {'success': bool, 'tracking': str, 'error': str}
        """
        pass

    @abstractmethod
    def track_shipment(self, tracking_id: str) -> dict:
        """
        تتبع حالة الطرد
        :param tracking_id: رقم التتبع من شركة التوصيل
        :return: {'status': str, 'history': list}
        """
        pass


# ==================== Registry ====================
# سجل لجميع الإضافات المتاحة في الكود
_REGISTRY: dict[str, type] = {}


def register_provider(provider_class: type):
    """ديكوراتور لتسجيل شركة توصيل جديدة في النظام"""
    _REGISTRY[provider_class.provider_id] = provider_class
    return provider_class


def get_all_providers() -> list[dict]:
    """إرجاع قائمة بكل الشركات المتاحة في النظام (للمدير)"""
    return [
        {
            "id": cls.provider_id,
            "name": cls.name,
            "description": cls.description,
            "logo": cls.logo,
            "required_fields": cls.required_fields,
        }
        for cls in _REGISTRY.values()
    ]


def get_provider_class(provider_id: str) -> Optional[type]:
    """جلب صنف شركة توصيل بناءً على معرفها"""
    return _REGISTRY.get(provider_id)


def instantiate_provider(provider_id: str, credentials: dict) -> Optional[BaseDeliveryProvider]:
    """إنشاء كائن شركة توصيل جاهز للاستخدام"""
    cls = get_provider_class(provider_id)
    if cls:
        return cls(credentials)
    return None
