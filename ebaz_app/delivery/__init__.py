# -*- coding: utf-8 -*-
"""
نظام إضافات التوصيل (Delivery Plugin System)
الاستيراد هنا يُشغّل الديكوراتور ويُسجّل كل شركة تلقائياً في الـ Registry
"""
from .base import (
    BaseDeliveryProvider,
    get_all_providers,
    get_provider_class,
    instantiate_provider,
    register_provider,
)

# Import every plugin so its decorator registers it in the registry
from . import zrexpress  # noqa: F401
from . import yalidine   # noqa: F401
from . import noest      # noqa: F401
from . import ecotrack   # noqa: F401
from . import maystro    # noqa: F401
from . import zimou      # noqa: F401
from . import elogistia  # noqa: F401
from . import near       # noqa: F401
from . import ecom       # noqa: F401
from . import mdm        # noqa: F401
from . import procolis   # noqa: F401

__all__ = [
    "BaseDeliveryProvider",
    "get_all_providers",
    "get_provider_class",
    "instantiate_provider",
    "register_provider",
]
