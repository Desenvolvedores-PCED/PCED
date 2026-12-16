"""
Validação dos dados enviados pelos visitantes.

Regra de ouro de segurança: todo dado vindo de fora é suspeito. O formulário limita
tamanhos, remove espaços, aceita só valores conhecidos nas listas de opções e recusa
caracteres de controle (usados em ataques de injeção em logs e planilhas).
"""

import re

from django import forms

from .models import RVAccessRegistration

# Caracteres de controle (exceto quebra de linha), que não têm uso legítimo num nome
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")
# Prefixos que planilhas interpretam como fórmula (injeção de CSV/Excel)
_FORMULA_PREFIXES = ("=", "+", "-", "@")


def _clean_text(value: str, field_label: str) -> str:
    """Normaliza um texto livre e recusa conteúdo perigoso."""
    value = " ".join((value or "").split())  # tira espaços repetidos e nas pontas
    if _CONTROL_CHARS.search(value):
        raise forms.ValidationError(f"{field_label} contém caracteres inválidos.")
    if value.startswith(_FORMULA_PREFIXES):
        raise forms.ValidationError(f"{field_label} não pode começar com {value[0]}.")
    return value


_TEXT_FIELDS = {
    "nome": "O nome",
    "instituicao": "A instituição",
    "cargo": "O cargo",
    "area_atuacao": "A área de atuação",
    "curso": "O curso",
    "pais": "O país",
    "estado": "O estado",
}


class RVAccessRegistrationForm(forms.ModelForm):
    """
    Cadastro unificado da plataforma (perfil individual ou de representante institucional).

    O aceite do termo de uso e da política de privacidade é obrigatório. A versão aceita e a
    data são gravadas pelo serviço a partir do termo ativo no servidor — o cliente não as envia.
    """

    aceite_termos = forms.BooleanField(
        required=True,
        error_messages={"required": "É preciso aceitar o termo de uso e a política de privacidade."},
    )

    class Meta:
        model = RVAccessRegistration
        fields = [
            "nome",
            "email",
            "instituicao",
            "perfil",
            "origem",
            "categoria",
            "cargo",
            "area_atuacao",
            "curso",
            "nivel_formacao",
            "pais",
            "estado",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for name in ("perfil", "origem", "categoria"):
            self.fields[name].required = False
        self.fields["nome"].min_length = 3

    def _clean_field(self, name: str) -> str:
        return _clean_text(self.cleaned_data.get(name, ""), _TEXT_FIELDS[name])

    def clean_nome(self) -> str:
        return self._clean_field("nome")

    def clean_instituicao(self) -> str:
        return self._clean_field("instituicao")

    def clean_cargo(self) -> str:
        return self._clean_field("cargo")

    def clean_area_atuacao(self) -> str:
        return self._clean_field("area_atuacao")

    def clean_curso(self) -> str:
        return self._clean_field("curso")

    def clean_pais(self) -> str:
        return self._clean_field("pais")

    def clean_estado(self) -> str:
        return self._clean_field("estado")

    def clean_email(self) -> str:
        return self.cleaned_data["email"].strip().lower()

    def clean_perfil(self) -> str:
        return self.cleaned_data.get("perfil") or RVAccessRegistration.Perfil.ESTUDANTE

    def clean(self):
        data = super().clean()
        categoria = data.get("categoria") or ""
        # Compatibilidade: clientes antigos enviam só "perfil". O legado só é convertido
        # quando "categoria" nem veio no pedido (vazia explícita continua sendo erro).
        if not categoria and "categoria" not in self.data:
            categoria = RVAccessRegistration.categoria_do_perfil(data.get("perfil") or "")

        if not categoria:
            self.add_error("categoria", "Selecione o tipo de perfil.")
        elif categoria in RVAccessRegistration.CATEGORIAS_INSTITUCIONAIS and not data.get("cargo"):
            self.add_error("cargo", "Informe o cargo do(a) representante.")

        self._categoria_unificada = categoria
        return data

    def save(self, commit: bool = True):
        """Grava sempre a categoria escolhida e o tipo de conta derivado dela."""
        registration = super().save(commit=False)
        categoria = getattr(self, "_categoria_unificada", "") or registration.categoria
        registration.categoria = categoria
        registration.tipo_conta = RVAccessRegistration.tipo_conta_para(categoria)
        if commit:
            registration.save()
        return registration


class AccountRegistrationForm(RVAccessRegistrationForm):
    """
    Cadastro com senha: o mesmo cadastro unificado, mais senha e confirmação.

    A senha passa pelos validadores do Django (mínimo de 12 caracteres, não pode ser comum,
    só numérica ou parecida com os dados da pessoa). O e-mail vira o login e é único.
    """

    senha = forms.CharField(strip=False, max_length=128)
    senha_confirmacao = forms.CharField(strip=False, max_length=128)

    def clean_email(self) -> str:
        from django.contrib.auth import get_user_model

        email = super().clean_email()
        if get_user_model().objects.filter(username__iexact=email).exists():
            raise forms.ValidationError("Já existe uma conta com este e-mail. Use a opção Entrar.")
        return email

    def clean(self):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.password_validation import validate_password

        data = super().clean()
        senha, confirmacao = data.get("senha"), data.get("senha_confirmacao")
        if senha and confirmacao and senha != confirmacao:
            self.add_error("senha_confirmacao", "As senhas não conferem.")
        elif senha:
            probe = get_user_model()(username=data.get("email") or "", email=data.get("email") or "")
            probe.first_name = data.get("nome") or ""
            try:
                validate_password(senha, probe)
            except forms.ValidationError as exc:
                self.add_error("senha", exc)
        return data
