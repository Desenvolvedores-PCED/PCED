"""Testes das proteções compartilhadas: cabeçalhos, IP via proxy, limites, admin e checagens."""

from io import StringIO

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings
from django_otp.oath import totp as totp_token
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.core.checks import project_security_checks
from apps.core.security.client import client_fingerprint, get_client_ip
from apps.core.security.rate_limit import RateLimit, RateLimiter, RateLimitExceeded

PASSWORD = "senha-forte-de-teste-123"  # noqa: S105


class SecurityHeadersTests(TestCase):
    def test_api_responses_have_strict_headers(self):
        response = self.client.get("/api/health/")

        self.assertEqual(response["Content-Security-Policy"], settings.CSP_API)
        self.assertEqual(response["X-Frame-Options"], "DENY")
        self.assertEqual(response["X-Content-Type-Options"], "nosniff")
        self.assertEqual(response["Referrer-Policy"], "strict-origin-when-cross-origin")
        self.assertIn("camera=()", response["Permissions-Policy"])

    def test_admin_pages_have_html_policy(self):
        response = self.client.get(f"/{settings.ADMIN_URL}login/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Security-Policy"], settings.CSP_HTML)

    def test_root_redirects_to_frontend(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], settings.FRONTEND_URL)


class ClientIpTests(SimpleTestCase):
    factory = RequestFactory()

    def request(self, forwarded=None):
        extra = {"HTTP_X_FORWARDED_FOR": forwarded} if forwarded else {}
        return self.factory.get("/", REMOTE_ADDR="10.0.0.1", **extra)

    @override_settings(TRUSTED_PROXY_COUNT=0)
    def test_without_proxy_ignores_forwarded_header(self):
        self.assertEqual(get_client_ip(self.request("6.6.6.6")), "10.0.0.1")

    @override_settings(TRUSTED_PROXY_COUNT=1)
    def test_with_proxy_reads_address_written_by_proxy(self):
        # O atacante inventa "6.6.6.6"; o nosso proxy acrescenta o IP real no fim
        self.assertEqual(get_client_ip(self.request("6.6.6.6, 200.1.2.3")), "200.1.2.3")

    @override_settings(TRUSTED_PROXY_COUNT=1)
    def test_missing_header_falls_back_to_connection(self):
        self.assertEqual(get_client_ip(self.request()), "10.0.0.1")

    def test_fingerprint_is_stable_and_does_not_contain_ip(self):
        first = client_fingerprint(self.request())

        self.assertEqual(first, client_fingerprint(self.request()))
        self.assertEqual(len(first), 32)
        self.assertNotIn("10.0.0.1", first)


class RateLimiterTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_parse(self):
        self.assertEqual(RateLimit.parse("5/h"), RateLimit(5, 3600))
        self.assertEqual(RateLimit.parse(" 40 / d "), RateLimit(40, 86400))
        with self.assertRaises(ValueError):
            RateLimit.parse("cinco por hora")

    def test_blocks_after_limit_per_key(self):
        limiter = RateLimiter("teste", RateLimit(2, 60))
        limiter.hit("a")
        limiter.hit("a")

        with self.assertRaises(RateLimitExceeded) as ctx:
            limiter.hit("a")
        self.assertGreater(ctx.exception.retry_after, 0)
        limiter.hit("b")  # outro visitante tem a própria contagem

    def test_zero_means_unlimited(self):
        limiter = RateLimiter("teste", RateLimit(0, 60))
        for _ in range(100):
            limiter.hit("a")


class AdminLoginTests(TestCase):
    """Login do admin com 2FA obrigatório e bloqueio de força bruta (django-axes)."""

    login_url = f"/{settings.ADMIN_URL}login/"
    index_url = f"/{settings.ADMIN_URL}"

    @classmethod
    def setUpTestData(cls):
        cls.user = get_user_model().objects.create_superuser("admin", "admin@exemplo.com", PASSWORD)

    def login(self, password=PASSWORD, otp_token="", device=None):
        # O formulário do django-otp pede o dispositivo escolhido (app ou códigos de recuperação)
        return self.client.post(
            self.login_url,
            {
                "username": "admin",
                "password": password,
                "otp_device": device.persistent_id if device else "",
                "otp_token": otp_token,
                "next": self.index_url,
            },
        )

    def add_recovery_device(self, code="codigo123"):
        device = StaticDevice.objects.create(user=self.user, name="Recuperação", confirmed=True)
        StaticToken.objects.create(device=device, token=code)
        return device, code

    def test_password_alone_is_not_enough(self):
        response = self.login()

        self.assertEqual(response.status_code, 200)  # volta ao formulário com erro
        self.assertNotEqual(self.client.get(self.index_url).status_code, 200)

    def test_session_without_second_factor_cannot_open_admin(self):
        self.client.force_login(self.user)

        response = self.client.get(self.index_url)

        self.assertEqual(response.status_code, 302)
        self.assertIn("login", response["Location"])

    def test_password_and_second_factor_enter(self):
        device, code = self.add_recovery_device()

        response = self.login(otp_token=code, device=device)

        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get(self.index_url).status_code, 200)

    def test_recovery_code_without_choosing_device(self):
        # Login em uma etapa: o dispositivo é deduzido pelo formato do código
        self.add_recovery_device()  # também tem um app autenticador, para haver escolha
        TOTPDevice.objects.create(user=self.user, name="App", confirmed=True)

        response = self.login(otp_token="codigo123")

        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get(self.index_url).status_code, 200)

    def test_authenticator_code_without_choosing_device(self):
        self.add_recovery_device()
        totp = TOTPDevice.objects.create(user=self.user, name="App", confirmed=True)
        token = f"{totp_token(totp.bin_key, totp.step, totp.t0, totp.digits, totp.drift):0{totp.digits}d}"

        response = self.login(otp_token=token)

        self.assertEqual(response.status_code, 302)

    def test_wrong_code_shows_portuguese_message(self):
        self.add_recovery_device()

        response = self.login(otp_token="errado99")

        self.assertContains(response, "Código inválido")

    def test_recovery_code_works_only_once(self):
        device, code = self.add_recovery_device()
        self.login(otp_token=code, device=device)
        self.client.logout()

        self.login(otp_token=code, device=device)

        self.assertNotEqual(self.client.get(self.index_url).status_code, 200)

    def test_brute_force_is_locked_out(self):
        device, code = self.add_recovery_device()
        for _ in range(settings.AXES_FAILURE_LIMIT):
            self.login(password="senha-errada")

        response = self.login(
            otp_token=code, device=device
        )  # mesmo a senha certa é recusada durante o bloqueio

        self.assertContains(response, "Acesso temporariamente bloqueado", status_code=429)
        self.assertNotEqual(self.client.get(self.index_url).status_code, 200)


class Configure2FACommandTests(TestCase):
    def test_creates_authenticator_and_recovery_codes(self):
        user = get_user_model().objects.create_superuser("ana", "ana@exemplo.com", PASSWORD)
        out = StringIO()

        call_command("configurar_2fa", "ana", stdout=out)

        self.assertTrue(TOTPDevice.objects.filter(user=user, confirmed=True).exists())
        self.assertEqual(StaticToken.objects.filter(device__user=user).count(), 8)
        self.assertIn("2FA configurado", out.getvalue())

    def test_refuses_to_overwrite_without_flag(self):
        get_user_model().objects.create_superuser("ana", "ana@exemplo.com", PASSWORD)
        call_command("configurar_2fa", "ana", stdout=StringIO())

        with self.assertRaisesMessage(Exception, "--recriar"):
            call_command("configurar_2fa", "ana", stdout=StringIO())


class DeployChecksTests(SimpleTestCase):
    def ids(self):
        return {w.id for w in project_security_checks(None)}

    @override_settings(
        ADMIN_URL="gestao-secreta/", ADMIN_REQUIRE_2FA=True, CORS_ALLOWED_ORIGINS=["https://site.br"]
    )
    def test_safe_configuration_has_no_warnings(self):
        with override_settings(ASSISTANT={**settings.ASSISTANT, "TURNSTILE_SECRET_KEY": "x"}):
            self.assertEqual(self.ids(), set())

    @override_settings(ADMIN_URL="admin/", ADMIN_REQUIRE_2FA=False, CORS_ALLOWED_ORIGINS=["*"])
    def test_risky_configuration_is_reported(self):
        self.assertEqual(self.ids(), {"core.W001", "core.W002", "core.W003", "core.W004"})


class DevSettingsTests(SimpleTestCase):
    """Os limites do ambiente de desenvolvimento precisam estar num formato válido."""

    def test_dev_rate_limits_parse(self):
        import importlib

        dev = importlib.import_module("config.settings.dev")
        for spec in dev.RATE_LIMITS.values():
            RateLimit.parse(spec)
