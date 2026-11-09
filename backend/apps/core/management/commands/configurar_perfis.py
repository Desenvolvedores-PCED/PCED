"""
Cria ou atualiza os perfis de acesso da equipe (grupos do Django) — Etapa 9.

    python manage.py configurar_perfis

Idempotente: pode ser rodado a cada deploy. Ajusta cada grupo para ter exatamente as
permissões definidas em apps/core/roles.py (remove o que sobrar). Para dar um perfil a
alguém: admin → Usuários → (pessoa) → Grupos, e marcar "Membro da equipe".
"""

from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.roles import ROLES


class Command(BaseCommand):
    help = "Cria ou atualiza os perfis de acesso da equipe (grupos do Django com permissões por função)."

    @transaction.atomic
    def handle(self, *args, **options):
        for role in ROLES:
            permissions = []
            for code in sorted(role.permissions):
                app_label, codename = code.split(".")
                perm = Permission.objects.filter(content_type__app_label=app_label, codename=codename).first()
                if perm is None:
                    raise CommandError(f"Permissão inexistente: {code}. Rode 'migrate' antes.")
                permissions.append(perm)
            group, created = Group.objects.get_or_create(name=role.name)
            group.permissions.set(permissions)
            status = "criado" if created else "atualizado"
            self.stdout.write(f"{role.name}: {status} ({len(permissions)} permissões)")
        self.stdout.write(self.style.SUCCESS("Perfis de acesso configurados."))
