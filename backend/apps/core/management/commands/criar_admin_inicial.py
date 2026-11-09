"""
Cria o primeiro administrador do admin em produção, sem precisar do Shell do servidor.

    python manage.py criar_admin_inicial

Lê as variáveis de ambiente abaixo e, se estiverem preenchidas e o usuário ainda não
existir, cria o superusuário já com o 2FA (app autenticador + códigos de recuperação):

    PCED_ADMIN_EMAIL          e-mail (também é o nome de usuário)
    PCED_ADMIN_PASSWORD       senha inicial (trocar no primeiro acesso)
    PCED_ADMIN_TOTP_KEY       chave do app autenticador, em hexadecimal (40 caracteres)
    PCED_ADMIN_RECOVERY       códigos de recuperação separados por vírgula (opcional)

Roda em todo deploy, mas só age uma vez: se o usuário já existe, não mexe em nada. Nunca
mostra senha nem chaves no log. Depois do primeiro acesso, esvazie essas variáveis.
"""

import os
import re

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

_HEX_KEY = re.compile(r"^[0-9a-f]{40}$")


class Command(BaseCommand):
    help = "Cria o primeiro superusuário (com 2FA) a partir de variáveis de ambiente, se ainda não existir."

    @transaction.atomic
    def handle(self, *args, **options):
        email = os.environ.get("PCED_ADMIN_EMAIL", "").strip().lower()
        password = os.environ.get("PCED_ADMIN_PASSWORD", "")
        key = os.environ.get("PCED_ADMIN_TOTP_KEY", "").strip().lower()
        recovery = [c.strip() for c in os.environ.get("PCED_ADMIN_RECOVERY", "").split(",") if c.strip()]

        if not (email and password and key):
            self.stdout.write("Admin inicial: variáveis não definidas, nada a fazer.")
            return

        users = get_user_model()
        if users.objects.filter(username__iexact=email).exists():
            self.stdout.write("Admin inicial: usuário já existe, nada a fazer.")
            return

        if not _HEX_KEY.match(key):
            raise CommandError("PCED_ADMIN_TOTP_KEY precisa ter 40 caracteres hexadecimais.")
        user = users(username=email, email=email, is_staff=True, is_superuser=True)
        try:
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError("A senha inicial não passou na validação: " + " ".join(exc.messages)) from exc
        user.set_password(password)
        user.save()

        TOTPDevice.objects.create(user=user, name="App autenticador", key=key, confirmed=True)
        if recovery:
            device = StaticDevice.objects.create(user=user, name="Códigos de recuperação", confirmed=True)
            StaticToken.objects.bulk_create(StaticToken(device=device, token=code) for code in recovery)

        self.stdout.write(
            self.style.SUCCESS("Admin inicial criado (com 2FA). Esvazie as variáveis PCED_ADMIN_*.")
        )
