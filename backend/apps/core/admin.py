"""
Registro de ações da equipe no admin (auditoria) — Etapa 9.

O Django já grava cada inclusão, alteração e exclusão feita no admin (LogEntry). Aqui o
registro fica visível, só para leitura: ninguém altera ou apaga o histórico de ações.
"""

from django.contrib import admin
from django.contrib.admin.models import LogEntry


@admin.register(LogEntry)
class LogEntryAdmin(admin.ModelAdmin):
    list_display = ["action_time", "user", "content_type", "object_repr", "action_flag"]
    list_filter = ["action_flag", "content_type", "user"]
    search_fields = ["object_repr", "change_message", "user__username"]
    date_hierarchy = "action_time"

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
