"""Criação do primeiro administrador por variáveis de ambiente."""

from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django_otp.plugins.otp_static.models import StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

ENV = {
    "PCED_ADMIN_EMAIL": "Admin@Exemplo.com",
    "PCED_ADMIN_PASSWORD": "senha-inicial-bem-forte-2026",
    "PCED_ADMIN_TOTP_KEY": "a" * 40,
    "PCED_ADMIN_RECOVERY": "codigo1,codigo2",
}


def run(env):
    out = StringIO()
    with mock.patch.dict("os.environ", env, clear=False):
        call_command("criar_admin_inicial", stdout=out)
    return out.getvalue()


class InitialAdminTests(TestCase):
    def test_creates_superuser_with_2fa_once(self):
        output = run(ENV)

        user = get_user_model().objects.get()
        self.assertEqual(user.username, "admin@exemplo.com")
        self.assertTrue(user.is_superuser and user.is_staff)
        self.assertTrue(user.check_password(ENV["PCED_ADMIN_PASSWORD"]))
        self.assertEqual(TOTPDevice.objects.get(user=user).key, "a" * 40)
        self.assertEqual(StaticToken.objects.count(), 2)
        self.assertNotIn(ENV["PCED_ADMIN_PASSWORD"], output)

        user.set_password("trocada-pela-pessoa-2026")
        user.save()
        run(ENV)  # segundo deploy: não mexe em nada
        user.refresh_from_db()
        self.assertTrue(user.check_password("trocada-pela-pessoa-2026"))

    def test_does_nothing_without_variables(self):
        run({"PCED_ADMIN_EMAIL": "", "PCED_ADMIN_PASSWORD": "", "PCED_ADMIN_TOTP_KEY": ""})

        self.assertFalse(get_user_model().objects.exists())
