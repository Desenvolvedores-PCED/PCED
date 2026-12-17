"""
Contas da plataforma com senha (login do site).

Separadas das contas da equipe: quem se cadastra pelo site nunca é "membro da equipe"
(is_staff=False), então não entra no admin. O login usa a sessão do Django (cookie
HttpOnly) e passa pelo django-axes, que bloqueia tentativas repetidas de senha.
"""

from axes.exceptions import AxesBackendPermissionDenied
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db import transaction
from django.http import HttpRequest
from django.utils import timezone

from apps.conteudo.selectors import active_legal_instrument
from apps.core.http import ApiError
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .forms import AccountPasswordForm, AccountProfileForm, AccountRegistrationForm
from .models import LearningProgress, RVAccessRegistration
from .progress import clean_progress

LOGIN_ERROR = "E-mail ou senha incorretos."


def account_payload(user) -> dict | None:
    """Dados públicos da conta logada (o que a interface mostra)."""
    if not user.is_authenticated:
        return None
    registration = getattr(user, "cadastro_plataforma", None)
    return {
        "nome": registration.nome if registration else user.get_full_name() or user.username,
        "email": user.email,
        "perfil": registration.perfil_exibicao if registration else "",
        "categoria": registration.categoria_efetiva if registration else "",
        "tipoConta": registration.tipo_conta if registration else "",
        "instituicao": registration.instituicao if registration else "",
        "cargo": registration.cargo if registration else "",
        "areaAtuacao": registration.area_atuacao if registration else "",
        "curso": registration.curso if registration else "",
        "nivelFormacao": registration.nivel_formacao if registration else "",
        "pais": registration.pais if registration else "",
        "estado": registration.estado if registration else "",
    }


class AccountService:
    """Cadastro, login, saída e progresso das contas do site."""

    def __init__(self):
        self.limiter = RateLimiter(
            "account_register",
            RateLimit.parse(settings.RATE_LIMITS["account_register"]),
            message="Muitas contas criadas a partir desta conexão. Tente novamente mais tarde.",
        )
        self.profile_limiter = RateLimiter(
            "account_profile",
            RateLimit.parse(settings.RATE_LIMITS["account_profile"]),
            message="Muitas alterações de perfil nesta conta. Tente novamente mais tarde.",
        )
        self.password_limiter = RateLimiter(
            "account_password",
            RateLimit.parse(settings.RATE_LIMITS["account_password"]),
            message="Muitas tentativas de troca de senha. Aguarde antes de tentar novamente.",
        )

    @transaction.atomic
    def register(self, request: HttpRequest, payload: dict, client_key: str) -> RVAccessRegistration:
        form = AccountRegistrationForm(payload)
        if not form.is_valid():
            first_error = next(iter(form.errors.values()))[0]
            raise ApiError(first_error, status=400, errors=form.errors)
        # Só conta tentativas válidas: corrigir um campo e reenviar não gasta o limite
        self.limiter.hit(client_key)

        data = form.cleaned_data
        user = get_user_model().objects.create_user(
            username=data["email"], email=data["email"], password=data["senha"], first_name=data["nome"][:150]
        )
        registration = form.save(commit=False)
        registration.usuario = user
        instrument = active_legal_instrument()
        registration.termo_versao = instrument.versao if instrument else ""
        registration.termo_aceito_em = timezone.now()
        registration.save()

        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return registration

    def sign_in(self, request: HttpRequest, payload: dict):
        email = str(payload.get("email") or "").strip().lower()[:254]
        senha = str(payload.get("senha") or "")[:128]
        if not email or not senha:
            raise ApiError("Informe e-mail e senha.")
        # O axes conta as falhas e bloqueia após várias tentativas
        try:
            user = authenticate(request, username=email, password=senha)
        except AxesBackendPermissionDenied as exc:
            raise ApiError(
                "Muitas tentativas de login. Aguarde um pouco antes de tentar novamente.", status=429
            ) from exc
        if getattr(request, "axes_locked_out", False):
            raise ApiError(
                "Muitas tentativas de login. Aguarde um pouco antes de tentar novamente.", status=429
            )
        if user is None or user.is_staff:
            # Contas da equipe entram pelo admin (com 2FA), não pelo site
            raise ApiError(LOGIN_ERROR, status=400)
        login(request, user)
        return user

    def sign_out(self, request: HttpRequest) -> None:
        logout(request)

    def get_progress(self, user) -> dict:
        record = LearningProgress.objects.filter(usuario=user).first()
        return clean_progress(record.dados if record else {})

    def save_progress(self, user, payload: dict) -> dict:
        data = clean_progress(payload)
        LearningProgress.objects.update_or_create(usuario=user, defaults={"dados": data})
        return data

    @transaction.atomic
    def update_profile(self, user, payload: dict) -> dict:
        """Edita os dados cadastrais da própria conta e devolve o payload atualizado."""
        registration = getattr(user, "cadastro_plataforma", None)
        if registration is None:
            raise ApiError("Cadastro não encontrado para esta conta.", status=400)
        form = AccountProfileForm(payload, instance=registration)
        if not form.is_valid():
            first_error = next(iter(form.errors.values()))[0]
            raise ApiError(first_error, status=400, errors=form.errors)
        # Só alterações válidas gastam o limite (corrigir um campo e reenviar não penaliza)
        self.profile_limiter.hit(f"user:{user.pk}")

        registration = form.save()
        nome = registration.nome[:150]
        if user.first_name != nome:
            user.first_name = nome
            user.save(update_fields=["first_name"])
        return account_payload(user)

    def change_password(self, request: HttpRequest, user, payload: dict) -> None:
        """Troca a senha após conferir a atual e encerra a sessão (é preciso entrar de novo)."""
        # Toda tentativa conta: senha atual errada repetida é força bruta
        self.password_limiter.hit(f"user:{user.pk}")
        form = AccountPasswordForm(payload, user=user)
        if not form.is_valid():
            first_error = next(iter(form.errors.values()))[0]
            raise ApiError(first_error, status=400, errors=form.errors)

        user.set_password(form.cleaned_data["nova_senha"])
        user.save(update_fields=["password"])
        # A sessão atual é encerrada: a próxima entrada exige a senha nova
        logout(request)
