"""Fórum das empresas: painel, publicação moderada, participação e envio de resolução."""

import datetime
import json

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase
from django.utils import timezone

from apps.cadastros.models import RVAccessRegistration
from apps.desafios.models import Etapa, Participacao, Publicacao
from apps.forum.models import Moderation

SENHA = "trilha-reconcavo-2026"
HOJE = timezone.localdate()


def make_account(email: str, nome: str, *, institucional: bool = False, instituicao: str = "UFBA"):
    user = get_user_model().objects.create_user(email, email, SENHA)
    RVAccessRegistration.objects.create(
        nome=nome,
        email=email,
        instituicao=instituicao,
        tipo_conta="institucional" if institucional else "individual",
        categoria="empresa" if institucional else "estudante",
        usuario=user,
    )
    return user


def make_challenge(titulo="Reduzir falhas de haste", *, dias=30, status=Moderation.PUBLICADO, **extra):
    data = {
        "tipo": Publicacao.Tipo.DESAFIO,
        "titulo": titulo,
        "resumo": "Proposta para reduzir falhas de haste em poços maduros.",
        "descricao": "Descrição completa do desafio proposto pela empresa parceira.",
        "organizacao": "Operadora Exemplo",
        "prazo_entrega": HOJE + datetime.timedelta(days=dias),
        "forma_envio": Publicacao.FormaEnvio.PLATAFORMA,
        "status": status,
        **extra,
    }
    return Publicacao.objects.create(**data)


DESAFIO = {
    "tipo": "desafio",
    "titulo": "Otimização de bombeio mecânico",
    "resumo": "Propor ajustes de SPM e curso que reduzam a carga na haste polida.",
    "descricao": "Queremos propostas de ajuste operacional baseadas na carta dinamométrica de fundo.",
    "formaEnvio": "plataforma",
    "instrucoesEnvio": "Envie o link de um relatório em PDF.",
    "prazoEntrega": (HOJE + datetime.timedelta(days=40)).isoformat(),
    "etapas": [
        {"titulo": "Inscrição", "prazo": (HOJE + datetime.timedelta(days=10)).isoformat()},
        {"titulo": "Entrega final", "prazo": (HOJE + datetime.timedelta(days=40)).isoformat()},
    ],
}


class ChallengeTests(TestCase):
    def setUp(self):
        cache.clear()
        self.ana = make_account("ana@exemplo.com", "Ana Souza")
        self.empresa = make_account(
            "rh@operadora.com", "Carla Dias", institucional=True, instituicao="Operadora Exemplo"
        )
        self.client = Client(enforce_csrf_checks=True)

    def login(self, user):
        self.client.force_login(user)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

    def post(self, path, payload=None):
        return self.client.post(
            path, json.dumps(payload or {}), content_type="application/json", HTTP_X_CSRFTOKEN=self.token
        )

    # Painel -----------------------------------------------------------------------------

    def test_panel_lists_newest_published_challenges_with_totals(self):
        older = make_challenge("Desafio antigo encerrado", dias=-5)
        Publicacao.objects.filter(pk=older.pk).update(
            publicado_em=timezone.now() - datetime.timedelta(days=60)
        )
        make_challenge("Desafio novo e aberto")
        make_challenge("Ainda em moderação", status=Moderation.PENDENTE)
        make_challenge("Post", tipo=Publicacao.Tipo.POST)

        data = self.client.get("/api/desafios/painel/").json()

        self.assertEqual(data["total"], 2)
        self.assertEqual(data["abertos"], 1)
        self.assertEqual(
            [(c["titulo"], c["encerrado"]) for c in data["recentes"]],
            [("Desafio novo e aberto", False), ("Desafio antigo encerrado", True)],
        )

    def test_panel_is_empty_without_challenges(self):
        self.assertEqual(
            self.client.get("/api/desafios/painel/").json(), {"total": 0, "abertos": 0, "recentes": []}
        )

    # Publicação -------------------------------------------------------------------------

    def test_only_institutional_accounts_publish(self):
        self.login(self.ana)

        response = self.post("/api/desafios/", DESAFIO)

        self.assertEqual(response.status_code, 403)
        self.assertFalse(self.client.get("/api/desafios/").json()["podePublicar"])

    def test_publishing_requires_login(self):
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

        self.assertEqual(self.post("/api/desafios/", DESAFIO).status_code, 401)

    def test_institutional_challenge_waits_for_moderation(self):
        self.login(self.empresa)
        self.assertTrue(self.client.get("/api/desafios/").json()["podePublicar"])

        response = self.post("/api/desafios/", DESAFIO)

        self.assertEqual(response.status_code, 201)
        pub = Publicacao.objects.get()
        self.assertEqual(pub.status, Moderation.PENDENTE)
        self.assertEqual(pub.organizacao, "Operadora Exemplo")
        self.assertEqual(list(pub.etapas.values_list("titulo", flat=True)), ["Inscrição", "Entrega final"])
        self.assertEqual(self.client.get("/api/desafios/painel/").json()["total"], 0)
        mine = self.client.get("/api/desafios/").json()["minhas"]
        self.assertEqual([p["status"] for p in mine], ["pendente"])

    def test_challenge_validation(self):
        self.login(self.empresa)
        cases = [
            {**DESAFIO, "prazoEntrega": (HOJE - datetime.timedelta(days=1)).isoformat()},
            {**DESAFIO, "formaEnvio": "link", "contatoEnvio": "http://inseguro.com/form"},
            {**DESAFIO, "formaEnvio": "email", "contatoEnvio": "nao-e-email"},
            {
                **DESAFIO,
                "etapas": [{"titulo": "Depois", "prazo": (HOJE + datetime.timedelta(days=90)).isoformat()}],
            },
            {**DESAFIO, "titulo": "=HYPERLINK(1)"},
        ]
        for payload in cases:
            with self.subTest(payload=payload):
                self.assertEqual(self.post("/api/desafios/", payload).status_code, 400)
        self.assertFalse(Publicacao.objects.exists())

    def test_staff_publishing_from_admin_sets_publication_date(self):
        pub = make_challenge(status=Moderation.PENDENTE)
        self.assertIsNone(pub.publicado_em)

        pub.status = Moderation.PUBLICADO
        pub.save()

        self.assertIsNotNone(pub.publicado_em)

    # Participação -----------------------------------------------------------------------

    def test_join_and_submit_resolution(self):
        pub = make_challenge()
        Etapa.objects.create(desafio=pub, titulo="Entrega", prazo=pub.prazo_entrega)
        self.login(self.ana)

        self.assertEqual(
            self.post(f"/api/desafios/{pub.pk}/resolucao/", {"link": "https://x.com/a"}).status_code, 409
        )
        self.assertEqual(self.post(f"/api/desafios/{pub.pk}/participar/").status_code, 200)
        self.assertEqual(self.post(f"/api/desafios/{pub.pk}/participar/").status_code, 200)  # idempotente
        self.assertEqual(Participacao.objects.count(), 1)

        response = self.post(
            f"/api/desafios/{pub.pk}/resolucao/",
            {"link": "https://drive.exemplo.com/relatorio", "comentario": "v1"},
        )
        self.assertEqual(response.status_code, 200)

        detail = self.client.get(f"/api/desafios/{pub.pk}/").json()["publicacao"]
        self.assertTrue(detail["participando"])
        self.assertEqual(detail["minhaResolucao"]["link"], "https://drive.exemplo.com/relatorio")
        self.assertEqual(detail["participantes"], 1)
        self.assertEqual(detail["listaParticipantes"], [])  # só a proponente vê
        self.assertEqual(len(detail["etapas"]), 1)

    def test_join_requires_login(self):
        pub = make_challenge()
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

        self.assertEqual(self.post(f"/api/desafios/{pub.pk}/participar/").status_code, 401)

    def test_closed_challenge_does_not_accept_participants(self):
        pub = make_challenge(dias=-1)
        self.login(self.ana)

        self.assertEqual(self.post(f"/api/desafios/{pub.pk}/participar/").status_code, 409)

    def test_external_submission_is_not_received_by_platform(self):
        pub = make_challenge(forma_envio=Publicacao.FormaEnvio.EMAIL, contato_envio="desafios@operadora.com")
        self.login(self.ana)
        self.post(f"/api/desafios/{pub.pk}/participar/")

        response = self.post(f"/api/desafios/{pub.pk}/resolucao/", {"link": "https://x.com/a"})

        self.assertEqual(response.status_code, 409)

    def test_author_sees_participants_without_emails(self):
        pub = make_challenge(autor=self.empresa)
        Participacao.objects.create(
            desafio=pub,
            usuario=self.ana,
            resolucao_link="https://x.com/r",
            enviada_em=timezone.now(),
        )
        self.login(self.empresa)

        response = self.client.get(f"/api/desafios/{pub.pk}/")

        participants = response.json()["publicacao"]["listaParticipantes"]
        self.assertEqual([(p["nome"], p["instituicao"]) for p in participants], [("Ana Souza", "UFBA")])
        self.assertNotIn("ana@exemplo.com", response.content.decode())

    def test_pending_challenge_is_hidden_from_others(self):
        pub = make_challenge(status=Moderation.PENDENTE, autor=self.empresa)

        self.assertEqual(self.client.get(f"/api/desafios/{pub.pk}/").status_code, 404)
        self.login(self.empresa)
        self.assertEqual(self.client.get(f"/api/desafios/{pub.pk}/").status_code, 200)
