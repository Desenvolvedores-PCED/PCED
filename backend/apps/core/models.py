"""
Modelos abstratos reaproveitados pelos outros apps.

Modelos abstratos não viram tabela: eles só emprestam campos e comportamento para quem
herda deles (herança em POO aplicada aos modelos do Django).
"""

from django.db import models


class OrderedModel(models.Model):
    """
    Registro com posição definida pela equipe no admin.

    O campo `ordem` controla a sequência em que os itens aparecem no site (ex.: membros
    da equipe, módulos). Empates são desfeitos pelo `id`, para a ordem ser estável.
    """

    ordem = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        abstract = True
        ordering = ["ordem", "id"]
