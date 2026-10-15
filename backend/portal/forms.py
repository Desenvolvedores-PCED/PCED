from django import forms

from .models import RVAccessRegistration


class RVAccessRegistrationForm(forms.ModelForm):
    class Meta:
        model = RVAccessRegistration
        fields = ["nome", "email", "instituicao", "perfil", "origem"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # O formulário da página do simulador não tem seletor de perfil
        self.fields["perfil"].required = False

    def clean_perfil(self):
        return self.cleaned_data.get("perfil") or RVAccessRegistration.Perfil.ESTUDANTE
