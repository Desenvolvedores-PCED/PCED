"""
Login do admin com 2FA em uma única etapa e mensagens em português.

O formulário padrão do django-otp exige escolher o dispositivo numa lista que só
aparece depois da primeira tentativa: a pessoa digita usuário, senha e código, recebe
"Please select a device." e precisa digitar a senha de novo. O django-otp não testa o
código em todos os dispositivos de propósito (registraria falhas nos dispositivos que
não foram usados e poderia bloqueá-los).

Aqui o dispositivo é deduzido pelo formato do código, sem testar vários:
- só números, com a quantidade de dígitos do app autenticador -> app autenticador (TOTP);
- qualquer outro formato -> códigos de recuperação.
A lista de dispositivos continua disponível para quem quiser escolher.
"""

from django_otp import devices_for_user
from django_otp.admin import OTPAdminAuthenticationForm
from django_otp.plugins.otp_static.models import StaticDevice
from django_otp.plugins.otp_totp.models import TOTPDevice

MESSAGES_PT = {
    "token_required": "Digite o código do app autenticador ou um código de recuperação.",
    "invalid_token": "Código inválido. Confira o código no app autenticador e tente de novo.",
    "device_required": "Escolha o dispositivo na lista e digite o código.",
    "verification_not_allowed": "A verificação do código está temporariamente desativada.",
    "n_failed_attempts": "Verificação desativada temporariamente após %(failure_count)d tentativas erradas. "
    "Aguarde um pouco e tente de novo.",
    "not_interactive": "O dispositivo escolhido não gera desafios.",
    "challenge_exception": "Erro ao gerar o desafio: {0}",
    "challenge_message": "Desafio: {0}",
}


class OTPLoginForm(OTPAdminAuthenticationForm):
    """Formulário de login do admin: usuário, senha e código no mesmo envio."""

    otp_error_messages = {**OTPAdminAuthenticationForm.otp_error_messages, **MESSAGES_PT}

    def _chosen_device(self, user):
        device = super()._chosen_device(user)
        if device is None:
            device = self._device_for_token(user, (self.cleaned_data.get("otp_token") or "").strip())
        return device

    @staticmethod
    def _device_for_token(user, token: str):
        """Dispositivo do próprio usuário que corresponde ao formato do código (ou None)."""
        if not token:
            return None
        devices = list(devices_for_user(user, confirmed=True))
        for device in devices:
            looks_like_totp = token.isdigit() and len(token) == getattr(device, "digits", 6)
            if isinstance(device, TOTPDevice) and looks_like_totp:
                return device
            if isinstance(device, StaticDevice) and not looks_like_totp:
                return device
        return devices[0] if len(devices) == 1 else None
