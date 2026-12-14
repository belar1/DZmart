# -*- coding: utf-8 -*-
"""اختبارات حماية المصادقة: rate limiting، تدوير JWT، وقوة كلمة المرور."""
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from rest_framework.test import APIClient

from dzmart_app.models import AuthAttempt


User = get_user_model()
TEST_SETTINGS = {
    'PASSWORD_HASHERS': ['django.contrib.auth.hashers.MD5PasswordHasher'],
    'TRUST_X_FORWARDED_FOR': False,
}


@override_settings(**TEST_SETTINGS)
class LoginRateLimitTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='rate_user',
            email='rate@example.com',
            password='StrongPass!234',
        )
        AuthAttempt.objects.all().delete()

    def login(self, password, ip='10.0.0.1'):
        return self.client.post(
            '/api/auth/login/',
            {'username': 'rate_user', 'password': password},
            format='json',
            REMOTE_ADDR=ip,
        )

    def test_locks_after_five_failed_attempts(self):
        for _ in range(5):
            response = self.login('wrong-password')
            self.assertEqual(response.status_code, 401)

        response = self.login('StrongPass!234')
        self.assertEqual(response.status_code, 429)
        self.assertIn('محاولات كثيرة', response.data['error'])
        self.assertTrue(response['Retry-After'])

    def test_successful_login_clears_user_and_pair_counters(self):
        for _ in range(4):
            self.assertEqual(self.login('wrong-password').status_code, 401)

        self.assertEqual(self.login('StrongPass!234').status_code, 200)
        self.assertFalse(AuthAttempt.objects.filter(
            scope='api_login', identifier='user:rate_user',
        ).exists())

        # أربع محاولات فاشلة جديدة مسموحة (الحد 5 للزوج).
        for _ in range(4):
            self.assertEqual(self.login('wrong-password').status_code, 401)
        self.assertEqual(self.login('StrongPass!234').status_code, 200)

    def test_other_ip_is_not_locked_by_pair_counter(self):
        for _ in range(5):
            self.assertEqual(self.login('wrong-password', ip='10.0.0.1').status_code, 401)
        self.assertEqual(self.login('StrongPass!234', ip='10.0.0.2').status_code, 200)


@override_settings(**TEST_SETTINGS)
class RegisterRateLimitTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        AuthAttempt.objects.all().delete()

    def test_register_is_limited_per_ip(self):
        for _ in range(10):
            response = self.client.post(
                '/api/auth/register/', {}, format='json',
                REMOTE_ADDR='10.2.0.1',
            )
            self.assertEqual(response.status_code, 400)

        response = self.client.post(
            '/api/auth/register/', {}, format='json',
            REMOTE_ADDR='10.2.0.1',
        )
        self.assertEqual(response.status_code, 429)

    def test_weak_password_is_rejected_by_validators(self):
        response = self.client.post(
            '/api/auth/register/',
            {
                'username': 'weak_user',
                'email': 'weak@example.com',
                'first_name': 'Weak',
                'last_name': 'User',
                'password': '12345678',
                'password2': '12345678',
            },
            format='json',
            REMOTE_ADDR='10.2.0.2',
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)


@override_settings(**TEST_SETTINGS)
class AdminLoginRateLimitTests(TestCase):
    def setUp(self):
        self.client = Client()
        User.objects.create_superuser(
            username='admin_rate',
            email='admin@example.com',
            password='StrongPass!234',
        )
        AuthAttempt.objects.all().delete()

    def test_admin_login_is_locked_after_failures(self):
        for _ in range(5):
            response = self.client.post(
                '/admin/login/',
                {'username': 'admin_rate', 'password': 'wrong-password'},
                REMOTE_ADDR='10.3.0.1',
            )
            self.assertEqual(response.status_code, 200)

        response = self.client.post(
            '/admin/login/',
            {'username': 'admin_rate', 'password': 'StrongPass!234'},
            REMOTE_ADDR='10.3.0.1',
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'تم إيقاف محاولات الدخول')


@override_settings(**TEST_SETTINGS)
class JwtRotationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='jwt_user',
            email='jwt@example.com',
            password='StrongPass!234',
        )
        AuthAttempt.objects.all().delete()

    def _tokens(self):
        response = self.client.post(
            '/api/auth/login/',
            {'username': 'jwt_user', 'password': 'StrongPass!234'},
            format='json',
            REMOTE_ADDR='10.4.0.1',
        )
        self.assertEqual(response.status_code, 200)
        return response.data['tokens']

    def test_refresh_rotation_blacklists_old_token(self):
        tokens = self._tokens()
        old_refresh = tokens['refresh']

        response = self.client.post(
            '/api/auth/refresh/', {'refresh': old_refresh}, format='json',
            REMOTE_ADDR='10.4.0.1',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn('access', response.data)
        self.assertNotEqual(response.data['refresh'], old_refresh)

        reused = self.client.post(
            '/api/auth/refresh/', {'refresh': old_refresh}, format='json',
            REMOTE_ADDR='10.4.0.1',
        )
        self.assertEqual(reused.status_code, 401)

    def test_logout_blacklists_refresh_token(self):
        tokens = self._tokens()
        response = self.client.post(
            '/api/auth/logout/', {'refresh': tokens['refresh']}, format='json',
            REMOTE_ADDR='10.4.0.1',
        )
        self.assertEqual(response.status_code, 204)

        reused = self.client.post(
            '/api/auth/refresh/', {'refresh': tokens['refresh']}, format='json',
            REMOTE_ADDR='10.4.0.1',
        )
        self.assertEqual(reused.status_code, 401)
