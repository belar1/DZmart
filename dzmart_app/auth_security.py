# -*- coding: utf-8 -*-
"""
حماية نقاط المصادقة من التخمين والإساءة.

العدّاد محفوظ في قاعدة البيانات (وليست الذاكرة المحلية) حتى يكون مشتركاً
بين عمال gunicorn ويبقى بعد إعادة تشغيل الخدمة.
"""
from __future__ import annotations

import math
import random
from datetime import timedelta

from django import forms
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from rest_framework.response import Response

from unfold.forms import AuthenticationForm as UnfoldAuthenticationForm

from .models import AuthAttempt


# ==================== الإعدادات ====================

LOGIN_WINDOW = timedelta(minutes=getattr(settings, 'AUTH_LOGIN_WINDOW_MINUTES', 15))
LOGIN_LOCKOUT = LOGIN_WINDOW
LOGIN_PAIR_LIMIT = getattr(settings, 'AUTH_LOGIN_PAIR_LIMIT', 5)
LOGIN_USER_LIMIT = getattr(settings, 'AUTH_LOGIN_USER_LIMIT', 20)
LOGIN_IP_LIMIT = getattr(settings, 'AUTH_LOGIN_IP_LIMIT', 25)

REGISTER_WINDOW = timedelta(hours=1)
REGISTER_IP_LIMIT = getattr(settings, 'AUTH_REGISTER_IP_LIMIT', 10)

REFRESH_WINDOW = timedelta(hours=1)
REFRESH_IP_LIMIT = getattr(settings, 'AUTH_REFRESH_IP_LIMIT', 120)

CLEANUP_AFTER = timedelta(days=7)
SCOPES = {
    'api_login': 'api_login',
    'admin_login': 'admin_login',
    'register': 'register',
    'refresh': 'refresh',
}


# ==================== أدوات مساعدة ====================

def get_client_ip(request) -> str:
    """عنوان العميل خلف بروكسي Railway، مع الرجوع إلى REMOTE_ADDR محلياً."""
    if getattr(settings, 'TRUST_X_FORWARDED_FOR', not settings.DEBUG):
        forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
        if forwarded:
            return forwarded.split(',')[0].strip()[:64] or 'unknown'
    return str(request.META.get('REMOTE_ADDR') or 'unknown')[:64]


def normalize_username(username) -> str:
    return str(username or '').strip().lower()[:150]


def _login_identifiers(request, username):
    ip = get_client_ip(request)
    identifiers = [(f'ip:{ip}', LOGIN_IP_LIMIT)]
    if username:
        identifiers.extend([
            (f'user:{username}', LOGIN_USER_LIMIT),
            (f'pair:{ip}:{username}', LOGIN_PAIR_LIMIT),
        ])
    return identifiers


def _locked_seconds(scope: str, identifiers) -> int:
    now = timezone.now()
    locked = AuthAttempt.objects.filter(
        scope=scope,
        identifier__in=identifiers,
        locked_until__gt=now,
    ).values_list('locked_until', flat=True)
    remaining = [math.ceil((until - now).total_seconds()) for until in locked]
    return max(remaining, default=0)


def _bump(scope: str, identifier: str, limit: int, window: timedelta,
          lockout: timedelta) -> None:
    """تسجيل محاولة واحدة وقلب القفل عند بلوغ الحد."""
    now = timezone.now()
    for _ in range(2):
        try:
            with transaction.atomic():
                row = (
                    AuthAttempt.objects
                    .select_for_update()
                    .filter(scope=scope, identifier=identifier)
                    .first()
                )
                if row is None:
                    AuthAttempt.objects.create(
                        scope=scope,
                        identifier=identifier,
                        attempts=1,
                        window_start=now,
                    )
                    return

                if now - row.window_start >= window:
                    row.attempts = 0
                    row.window_start = now
                    row.locked_until = None

                row.attempts += 1
                if row.attempts >= limit:
                    row.locked_until = now + lockout
                row.save(update_fields=[
                    'attempts', 'window_start', 'locked_until', 'updated_at',
                ])
                return
        except IntegrityError:
            # سباق نادر عند إنشاء أول سجل لنفس المفتاح من طلبين متزامنين.
            continue


def _maybe_cleanup() -> None:
    # تنظيف عرضي للسجلات القديمة كي لا تتراكم مع هجمات بأسماء عشوائية.
    if random.random() < 0.01:
        AuthAttempt.objects.filter(
            updated_at__lt=timezone.now() - CLEANUP_AFTER,
        ).delete()


def login_lock_seconds(scope: str, request, username) -> int:
    username = normalize_username(username)
    return _locked_seconds(scope, [key for key, _ in _login_identifiers(request, username)])


def record_login_failure(scope: str, request, username) -> None:
    username = normalize_username(username)
    for identifier, limit in _login_identifiers(request, username):
        _bump(scope, identifier, limit, LOGIN_WINDOW, LOGIN_LOCKOUT)
    _maybe_cleanup()


def clear_login_failures(scope: str, request, username) -> None:
    """نجاح الدخول يصفّر محاولات هذا المستخدم/الزوج فقط، لا عدّاد الـIP العام."""
    username = normalize_username(username)
    if not username:
        return
    ip = get_client_ip(request)
    AuthAttempt.objects.filter(
        scope=scope,
        identifier__in=[f'user:{username}', f'pair:{ip}:{username}'],
    ).delete()


def scope_lock_seconds(scope: str, request) -> int:
    return _locked_seconds(scope, [f'ip:{get_client_ip(request)}'])


def consume_scope_attempt(scope: str, request, limit: int,
                          window: timedelta) -> None:
    _bump(
        scope,
        f'ip:{get_client_ip(request)}',
        limit,
        window,
        window,
    )
    _maybe_cleanup()


def throttle_response(wait_seconds: int) -> Response:
    minutes = max(1, math.ceil(wait_seconds / 60))
    response = Response({
        'error': f'محاولات كثيرة جداً. حاول مرة أخرى بعد {minutes} دقيقة.',
        'retry_after': wait_seconds,
    }, status=429)
    response['Retry-After'] = str(max(1, wait_seconds))
    return response


# ==================== نموذج دخول الإدارة ====================

class RateLimitedAdminAuthenticationForm(UnfoldAuthenticationForm):
    """نموذج دخول لوحة الإدارة مع حد للمحاولات الفاشلة."""
    scope = SCOPES['admin_login']
    rate_limited_message = (
        'تم إيقاف محاولات الدخول مؤقتاً بسبب كثرة المحاولات. '
        'حاول مرة أخرى بعد %(minutes)s دقيقة.'
    )

    def clean(self):
        username = self.cleaned_data.get('username')
        wait = login_lock_seconds(self.scope, self.request, username)
        if wait:
            raise forms.ValidationError(
                self.rate_limited_message % {
                    'minutes': max(1, math.ceil(wait / 60)),
                },
                code='rate_limited',
            )

        try:
            cleaned = super().clean()
        except forms.ValidationError:
            record_login_failure(self.scope, self.request, username)
            raise

        clear_login_failures(self.scope, self.request, username)
        return cleaned
