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


class RVAccessRegistrationForm(forms.ModelForm):
    """Cadastro de acesso aos ambientes RV (enviado pelas páginas da plataforma e do simulador)."""

    class Meta:
        model = RVAccessRegistration
        fields = ["nome", "email", "instituicao", "perfil", "origem"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # A página do simulador não tem seletor de perfil; a origem é preenchida pelo site
        self.fields["perfil"].required = False
        self.fields["origem"].required = False
        self.fields["nome"].min_length = 3

    def clean_nome(self) -> str:
        return _clean_text(self.cleaned_data["nome"], "O nome")

    def clean_instituicao(self) -> str:
        return _clean_text(self.cleaned_data["instituicao"], "A instituição")

    def clean_email(self) -> str:
        return self.cleaned_data["email"].strip().lower()

    def clean_perfil(self) -> str:
        return self.cleaned_data.get("perfil") or RVAccessRegistration.Perfil.ESTUDANTE
