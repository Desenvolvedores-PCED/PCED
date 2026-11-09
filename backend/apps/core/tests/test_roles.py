"""Perfis de acesso da equipe (RBAC), registro de ações e indicadores (Etapa 9)."""

from django.conf import settings
from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken

from apps.cadastros.models import RVAccessRegistration
from apps.core.roles import ROLES


def _configure():
    call_command("configurar_perfis", stdout=open("/dev/null", "w"))  # noqa: SIM115


class RolesTests(TestCase):
    def test_creates_all_roles_and_is_idempotent(self):
        _configure()
        _configure()

        self.assertEqual(
            sorted(Group.objects.values_list("name", flat=True)),
            sorted(role.name for role in ROLES),
        )

    def test_extra_permissions_are_removed(self):
        _configure()
        group = Group.objects.get(name="Moderador")
        group.permissions.add(*Group.objects.get(name="Administrador").permissions.all())

        _configure()

        self.assertFalse(group.permissions.filter(codename="delete_field").exists())

    def test_nobody_can_change_or_delete_registrations(self):
        _configure()
        codes = {code for role in ROLES for code in role.permissions}

        self.assertNotIn("cadastros.change_rvaccessregistration", codes)
        self.assertNotIn("cadastros.delete_rvaccessregistration", codes)
        self.assertNotIn("admin.delete_logentry", codes)

    def test_only_admin_and_developer_see_registrations(self):
        roles = {role.name: role.permissions for role in ROLES}
        viewers = {name for name, perms in roles.items() if "cadastros.view_rvaccessregistration" in perms}

        self.assertEqual(viewers, {"Administrador", "Desenvolvedor"})

    def test_role_permissions_are_scoped(self):
        user = get_user_model().objects.create_user("mod", password="x" * 14, is_staff=True)
        _configure()
        user.groups.add(Group.objects.get(name="Moderador"))

        self.assertTrue(user.has_perm("conteudo.change_collaborationdemand"))
        self.assertFalse(user.has_perm("conteudo.change_field"))
        self.assertFalse(user.has_perm("auth.change_user"))


PASSWORD = "senha-forte-de-teste-123"


class IndicatorsTests(TestCase):
    """A página de indicadores fica dentro do admin: exige login com 2FA e permissão."""

    url = reverse("admin-indicadores")

    def _login(self, group: str | None):
        user = get_user_model().objects.create_user("equipe", password=PASSWORD, is_staff=True)
        _configure()
        if group:
            user.groups.add(Group.objects.get(name=group))
        device = StaticDevice.objects.create(user=user, name="Recuperação", confirmed=True)
        StaticToken.objects.create(device=device, token="codigo123")
        self.client.post(
            f"/{settings.ADMIN_URL}login/",
            {
                "username": "equipe",
                "password": PASSWORD,
                "otp_device": device.persistent_id,
                "otp_token": "codigo123",
            },
        )

    def test_requires_staff_login(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 302)

    def test_password_alone_is_not_enough(self):
        user = get_user_model().objects.create_user("semcodigo", password=PASSWORD, is_staff=True)
        _configure()
        user.groups.add(Group.objects.get(name="Administrador"))
        self.client.force_login(user)  # sessão sem o segundo fator

        self.assertEqual(self.client.get(self.url).status_code, 302)

    def test_forbidden_without_permission(self):
        self._login("Moderador")

        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_shows_aggregates_without_personal_data(self):
        RVAccessRegistration.objects.create(
            nome="Pessoa Privada", email="privada@exemplo.com", instituicao="X", categoria="docente"
        )
        self._login("Administrador")

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Docente")
        self.assertNotContains(response, "privada@exemplo.com")
        self.assertNotContains(response, "Pessoa Privada")

    def test_audit_log_is_read_only(self):
        self._login("Administrador")
        LogEntry.objects.log_action(
            user_id=get_user_model().objects.get(username="equipe").pk,
            content_type_id=None,
            object_id=None,
            object_repr="teste",
            action_flag=1,
        )
        entry = LogEntry.objects.get()

        self.assertEqual(
            self.client.get(reverse("admin:admin_logentry_change", args=[entry.pk])).status_code, 200
        )
        self.assertEqual(
            self.client.post(
                reverse("admin:admin_logentry_delete", args=[entry.pk]), {"post": "yes"}
            ).status_code,
            403,
        )
