"""
Configura a autenticação em dois fatores (2FA) de um usuário do admin.

    python manage.py configurar_2fa <usuario>
    python manage.py configurar_2fa <usuario> --recriar   # troca o celular / perdeu o acesso

O comando:
1. cria um "dispositivo" TOTP para o usuário e mostra o QR code no terminal — leia com um
   app autenticador (Google Authenticator, Microsoft Authenticator, Authy...);
2. gera 8 códigos de recuperação de uso único, para entrar se perder o celular.

Ele resolve o "primeiro acesso": com o 2FA obrigatório, ninguém entra no admin sem um
dispositivo cadastrado, então o cadastro inicial é feito por quem tem acesso ao servidor.
"""

import base64

import qrcode
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

RECOVERY_CODES = 8


class Command(BaseCommand):
    help = "Cadastra o app autenticador (2FA) de um usuário do admin e gera códigos de recuperação."

    def add_arguments(self, parser):
        parser.add_argument("usuario", help="Nome de usuário (username) do admin")
        parser.add_argument(
            "--recriar",
            action="store_true",
            help="Apaga os dispositivos atuais do usuário e cadastra novos.",
        )

    @transaction.atomic
    def handle(self, *args, usuario: str, recriar: bool = False, **options):
        user_model = get_user_model()
        try:
            user = user_model.objects.get(username=usuario)
        except user_model.DoesNotExist as exc:
            raise CommandError(
                f"Usuário '{usuario}' não encontrado. Crie com: manage.py createsuperuser"
            ) from exc

        if TOTPDevice.objects.filter(user=user).exists() and not recriar:
            raise CommandError(
                f"'{usuario}' já tem 2FA configurado. Use --recriar para trocar o dispositivo."
            )

        TOTPDevice.objects.filter(user=user).delete()
        StaticDevice.objects.filter(user=user).delete()

        device = TOTPDevice.objects.create(user=user, name="App autenticador", confirmed=True)
        recovery = StaticDevice.objects.create(user=user, name="Códigos de recuperação", confirmed=True)
        codes = [StaticToken.random_token() for _ in range(RECOVERY_CODES)]
        StaticToken.objects.bulk_create(StaticToken(device=recovery, token=code) for code in codes)

        self._show_setup(user.get_username(), device, codes)

    def _show_setup(self, username: str, device: TOTPDevice, codes: list[str]) -> None:
        """Mostra o QR code, a chave manual e os códigos de recuperação."""
        secret = base64.b32encode(device.bin_key).decode()
        self.stdout.write(self.style.SUCCESS(f"\n2FA configurado para '{username}'.\n"))
        self.stdout.write("1) Leia este QR code com o app autenticador do celular:\n")
        qr = qrcode.QRCode(border=1)
        qr.add_data(device.config_url)
        try:
            qr.print_ascii(out=self.stdout, invert=True)
        except UnicodeEncodeError:
            self.stdout.write("   (este terminal não consegue desenhar o QR code — use a chave abaixo)\n")
        self.stdout.write(f"\n   Ou digite a chave manualmente no app: {secret}\n")
        self.stdout.write(
            "\n2) Guarde estes códigos de recuperação em local seguro (cada um vale uma vez):\n"
        )
        for code in codes:
            self.stdout.write(f"   {code}")
        self.stdout.write(
            "\nNo login do admin, informe usuário, senha e o código de 6 dígitos do app "
            "(ou um código de recuperação)."
        )
