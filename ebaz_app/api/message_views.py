# -*- coding: utf-8 -*-
"""
API المراسلة بين الإدارة والبائعين — استقصاء بسيط بدون WebSocket:
- GET  /api/messages/?peer=<user_id>  محادثة مع مستخدم + تعليم الوارد كمقروء
- GET  /api/messages/conversations/   قائمة المحادثات (للإدارة: البائعون، للبائع: الإدارة)
- GET  /api/messages/unread-count/    عدد غير المقروء لشارة القائمة
- POST /api/messages/                 إرسال رسالة — الإدارة فقط: broadcast=true للجميع
"""
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from ebaz_app.models import Message


def _is_staff(user) -> bool:
    return user.is_staff or user.is_superuser


def _vendor_users():
    """مستخدمو البائعون المفعّلون"""
    return User.objects.filter(
        supplier__isnull=False,
        supplier__is_approved=True,
        supplier__enabled=True,
    ).distinct()


def _message_dict(m: Message, me=None) -> dict:
    return {
        'mine': m.sender_id == getattr(me, 'id', None),
        'id': m.id,
        'sender_id': m.sender_id,
        'sender_name': m.sender.get_full_name() or m.sender.username,
        'recipient_id': m.recipient_id,
        'recipient_name': m.recipient.get_full_name() or m.recipient.username,
        'body': m.body,
        'read_at': m.read_at,
        'created_on': m.created_on,
    }


def models_q(**kwargs):
    from django.db.models import Q
    return Q(**kwargs)


@api_view(['GET'])
@authentication_classes([SessionAuthentication, JWTAuthentication])
@permission_classes([IsAuthenticated])
def message_thread(request):
    """محادثة مع مستخدم محدد + تعليم ما وصلني كمقروء.
    للبائع بدون peer: كل رسائله مع الإدارة."""
    me = request.user

    peer_id = request.query_params.get('peer')
    if peer_id:
        try:
            peer = User.objects.get(pk=peer_id)
        except User.DoesNotExist:
            return Response({'error': 'المستخدم غير موجود'}, status=status.HTTP_404_NOT_FOUND)
        if not _is_staff(me) and not _is_staff(peer):
            return Response({'error': 'غير مسموح'}, status=status.HTTP_403_FORBIDDEN)
        thread = Message.objects.filter(
            (models_q(sender=me, recipient=peer)) |
            (models_q(sender=peer, recipient=me))
        ).order_by('created_on')
    else:
        if _is_staff(me):
            return Response({'error': 'peer مطلوب'}, status=status.HTTP_400_BAD_REQUEST)
        staff_ids = User.objects.filter(is_staff=True).values_list('id', flat=True)
        thread = Message.objects.filter(
            (models_q(sender=me, recipient_id__in=staff_ids)) |
            (models_q(recipient=me, sender_id__in=staff_ids))
        ).order_by('created_on')

    # ما وصلني ولم أقرأه بعد → مقروء الآن
    thread.model.objects.filter(
        pk__in=[m.id for m in thread], recipient=me, read_at__isnull=True
    ).update(read_at=timezone.now())

    return Response([_message_dict(m, me) for m in thread])


@api_view(['GET'])
@authentication_classes([SessionAuthentication, JWTAuthentication])
@permission_classes([IsAuthenticated])
def conversations_list(request):
    """
    للإدارة: قائمة البائعين مع آخر رسالة وعدد غير المقروء
    للبائع: محادثته مع الإدارة (عنصر واحد إن وُجدت رسائل)
    """
    me = request.user

    if _is_staff(me):
        results = []
        for vendor in _vendor_users():
            thread = Message.objects.filter(
                (models_q(sender=me, recipient=vendor)) |
                (models_q(sender=vendor, recipient=me))
            ).order_by('-created_on')
            last = thread.first()
            unread = thread.filter(sender=vendor, read_at__isnull=True).count()
            if not last:
                continue  # لا نعرض بائعاً بلا أي رسالة بعد
            results.append({
                'peer_id': vendor.id,
                'peer_name': (vendor.get_full_name() or vendor.username),
                'last_body': last.body[:80],
                'last_created_on': last.created_on,
                'last_sender_id': last.sender_id,
                'unread': unread,
            })
        # الأحدث أولاً
        results.sort(key=lambda x: x['last_created_on'], reverse=True)
        return Response(results)

    # البائع: محادثته مع الإدارة
    staff_ids = User.objects.filter(is_staff=True).values_list('id', flat=True)
    thread = Message.objects.filter(
        (models_q(sender=me, recipient_id__in=staff_ids)) |
        (models_q(recipient=me, sender_id__in=staff_ids))
    ).order_by('-created_on')
    last = thread.first()
    unread = thread.filter(recipient=me, read_at__isnull=True).count()
    data = []
    if last:
        peer = last.recipient if last.sender_id == me.id else last.sender
        data.append({
            'peer_id': peer.id,
            'peer_name': 'إدارة Ebaz',
            'last_body': last.body[:80],
            'last_created_on': last.created_on,
            'last_sender_id': last.sender_id,
            'unread': unread,
        })
    return Response(data)


@api_view(['GET'])
@authentication_classes([SessionAuthentication, JWTAuthentication])
@permission_classes([IsAuthenticated])
def unread_count(request):
    """عدد الرسائل غير المقروءة الواردة لي — لشارة القائمة الجانبية"""
    me = request.user
    if _is_staff(me):
        count = Message.objects.filter(recipient=me, read_at__isnull=True).count()
    else:
        staff_ids = User.objects.filter(is_staff=True).values_list('id', flat=True)
        count = Message.objects.filter(
            recipient=me, sender_id__in=staff_ids, read_at__isnull=True
        ).count()
    return Response({'unread': count})


@api_view(['POST'])
@authentication_classes([SessionAuthentication, JWTAuthentication])
@permission_classes([IsAuthenticated])
def send_message(request):
    """إرسال رسالة — البائع للإدارة، والإدارة لبائع أو للجميع (broadcast)"""
    me = request.user
    body = str(request.data.get('body') or '').strip()
    if not body:
        return Response({'error': 'نص الرسالة فارغ'}, status=status.HTTP_400_BAD_REQUEST)

    created = []

    if _is_staff(me) and request.data.get('broadcast'):
        # إرسال جماعي: نسخة لكل بائع مفعّل كي يكون تتبع القراءة فردياً
        for vendor in _vendor_users():
            created.append(Message.objects.create(sender=me, recipient=vendor, body=body))
        return Response({'success': True, 'sent': len(created)}, status=status.HTTP_201_CREATED)

    recipient_id = request.data.get('recipient_id')
    if _is_staff(me):
        if not recipient_id:
            return Response({'error': 'recipient_id مطلوب'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            recipient = User.objects.get(pk=recipient_id)
        except User.DoesNotExist:
            return Response({'error': 'المستلم غير موجود'}, status=status.HTTP_404_NOT_FOUND)
        if not hasattr(recipient, 'supplier'):
            return Response({'error': 'المستلم ليس بائعاً'}, status=status.HTTP_400_BAD_REQUEST)
    else:
        # البائع يراسل الإدارة — إن لم يحدد المستلم نختار أول مدير
        if recipient_id:
            try:
                recipient = User.objects.get(pk=recipient_id)
            except User.DoesNotExist:
                return Response({'error': 'المستلم غير موجود'}, status=status.HTTP_404_NOT_FOUND)
            if not _is_staff(recipient):
                return Response({'error': 'البائع يراسل الإدارة فقط'}, status=status.HTTP_403_FORBIDDEN)
        else:
            recipient = User.objects.filter(is_superuser=True).first() or \
                User.objects.filter(is_staff=True).order_by('id').first()
            if not recipient:
                return Response({'error': 'لا توجد إدارة للمراسلة'}, status=status.HTTP_400_BAD_REQUEST)

    msg = Message.objects.create(sender=me, recipient=recipient, body=body)
    return Response(_message_dict(msg, me), status=status.HTTP_201_CREATED)
