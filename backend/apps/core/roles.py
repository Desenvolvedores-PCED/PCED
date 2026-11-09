"""
Perfis de acesso da equipe (RBAC) — Etapa 9 do documento orientador.

Cada perfil é um grupo do Django com só as permissões que a função exige. Ninguém recebe
permissão ilimitada por estar num grupo: o superusuário continua reservado à manutenção.

| Perfil         | O que faz                                                            |
|----------------|----------------------------------------------------------------------|
| Moderador      | Acompanha demandas e respostas (colaboração) e lê o conteúdo         |
| Pesquisador    | Mantém o conteúdo científico e didático e a base de conhecimento     |
| Desenvolvedor  | Lê tudo (inclui uso do assistente e registro de ações) para suporte  |
| Administrador  | Gestão de conteúdo, cadastros (leitura), contas da equipe e auditoria |

Os cadastros de visitantes têm dados pessoais (LGPD): só leitura, e só para Administrador e
Desenvolvedor. Ninguém altera ou apaga um cadastro pelo admin.

Para aplicar ou atualizar: `python manage.py configurar_perfis` (idempotente).
"""

from dataclasses import dataclass

# Modelos de conteúdo científico e didático mantidos pela equipe de pesquisa
_CONTENT = [
    "conteudo.researchmember",
    "conteudo.sponsor",
    "conteudo.field",
    "conteudo.academicpaper",
    "conteudo.thematicmodule",
    "conteudo.screeningtechnology",
    "conteudo.screeningreference",
    "conteudo.screeningparameter",
    "conteudo.regulatorymilestone",
]
_COLLABORATION = [
    "conteudo.collaborationdemand",
    "conteudo.demandresponse",
    "forum.topic",
    "forum.reply",
    "desafios.publicacao",
    "desafios.etapa",
]
_LEGAL = ["conteudo.legalinstrument", "conteudo.legalarticle"]
_KNOWLEDGE = ["assistente.knowledgedocument", "assistente.knowledgechunk"]
_ASSISTANT_USAGE = ["assistente.assistantusage", "assistente.assistantcachedanswer"]
# Dados pessoais de quem se cadastra ou participa de desafios (LGPD): só leitura
_REGISTRATIONS = ["cadastros.rvaccessregistration", "desafios.participacao"]
_AUDIT = ["admin.logentry"]
_TEAM = ["auth.user", "auth.group"]

ALL_MODELS = _CONTENT + _COLLABORATION + _LEGAL + _KNOWLEDGE + _ASSISTANT_USAGE + _REGISTRATIONS + _AUDIT


def _perms(models: list[str], *actions: str) -> set[str]:
    """Códigos 'app.acao_modelo' para as ações pedidas em cada modelo."""
    result = set()
    for model in models:
        app, name = model.split(".")
        result.update(f"{app}.{action}_{name}" for action in actions)
    return result


@dataclass(frozen=True)
class Role:
    name: str
    description: str
    permissions: frozenset[str]


ROLES: tuple[Role, ...] = (
    Role(
        "Moderador",
        "Acompanha e modera demandas e respostas de colaboração.",
        frozenset(_perms(_COLLABORATION, "view", "change") | _perms(_CONTENT + _LEGAL + _KNOWLEDGE, "view")),
    ),
    Role(
        "Pesquisador",
        "Mantém o conteúdo científico, os módulos e a base de conhecimento do assistente.",
        frozenset(
            _perms(_CONTENT + _KNOWLEDGE, "view", "add", "change")
            | _perms(_COLLABORATION + _LEGAL + _ASSISTANT_USAGE, "view")
        ),
    ),
    Role(
        "Desenvolvedor",
        "Lê todo o conteúdo, o uso do assistente e o registro de ações para dar suporte.",
        frozenset(_perms(ALL_MODELS, "view")),
    ),
    Role(
        "Administrador",
        "Gerencia conteúdo, termos, contas da equipe e acompanha cadastros e auditoria.",
        frozenset(
            _perms(_CONTENT + _COLLABORATION + _LEGAL + _KNOWLEDGE, "view", "add", "change", "delete")
            | _perms(_ASSISTANT_USAGE + _REGISTRATIONS + _AUDIT, "view")
            | _perms(_TEAM, "view", "add", "change")
        ),
    ),
)

#: Quem pode ver a página de indicadores (dados agregados dos cadastros).
INDICATORS_PERMISSION = "cadastros.view_rvaccessregistration"
