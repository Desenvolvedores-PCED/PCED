"""Fóruns: leitura pública só do que foi aprovado, publicação com conta e mediação."""

import json

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

from apps.cadastros.models import RVAccessRegistration
from apps.forum.models import Moderation, Reply, Topic

SENHA = "trilha-reconcavo-2026"
TOPICO = {
    "titulo": "Como interpretar a carta dinamométrica?",
    "corpo": "Alguém tem um roteiro para ler a carta de fundo no simulador de Quiambina?",
    "categoria": "simuladores",
}


def make_account(email: str, nome: str):
    user = get_user_model().objects.create_user(email, email, SENHA)
    RVAccessRegistration.objects.create(
        nome=nome, email=email, instituicao="SENAI", categoria="estudante", usuario=user
    )
    return user


class ForumTests(TestCase):
    def setUp(self):
        cache.clear()
        self.ana = make_account("ana@exemplo.com", "Ana Souza")
        self.bia = make_account("bia@exemplo.com", "Bia Lima")
        self.client = Client(enforce_csrf_checks=True)

    def login(self, user):
        self.client.force_login(user)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

    def post(self, path, payload):
        return self.client.post(
            path, json.dumps(payload), content_type="application/json", HTTP_X_CSRFTOKEN=self.token
        )

    def test_posting_requires_account(self):
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

        self.assertEqual(self.post("/api/forum/topicos/", TOPICO).status_code, 401)

    def test_new_topic_waits_for_moderation(self):
        self.login(self.ana)

        response = self.post("/api/forum/topicos/", TOPICO)

        self.assertEqual(response.status_code, 201)
        topic = Topic.objects.get()
        self.assertEqual(topic.status, Moderation.PENDENTE)
        # Outra pessoa não vê; a autora vê em "meus"
        self.assertEqual(Client().get("/api/forum/topicos/").json()["topicos"], [])
        self.assertEqual(self.client.get("/api/forum/topicos/").json()["meus"][0]["status"], "pendente")
        self.assertEqual(Client().get(f"/api/forum/topicos/{topic.pk}/").status_code, 404)

    def test_published_topic_is_public_without_email(self):
        topic = Topic.objects.create(autor=self.ana, status=Moderation.PUBLICADO, **TOPICO)

        data = Client().get("/api/forum/topicos/").json()

        self.assertEqual(data["topicos"][0]["autor"], "Ana Souza")
        self.assertNotIn("ana@exemplo.com", json.dumps(data))
        self.assertEqual(Client().get(f"/api/forum/topicos/{topic.pk}/").status_code, 200)

    def test_replies_are_moderated_and_only_on_published_topics(self):
        pending = Topic.objects.create(autor=self.ana, **TOPICO)
        published = Topic.objects.create(autor=self.ana, status=Moderation.PUBLICADO, **TOPICO)
        self.login(self.bia)

        self.assertEqual(
            self.post(f"/api/forum/topicos/{pending.pk}/respostas/", {"corpo": "Boa pergunta!"}).status_code,
            404,
        )
        response = self.post(f"/api/forum/topicos/{published.pk}/respostas/", {"corpo": "Veja o módulo 1."})

        self.assertEqual(response.status_code, 201)
        reply = Reply.objects.get()
        self.assertEqual(reply.status, Moderation.PENDENTE)
        detail = Client().get(f"/api/forum/topicos/{published.pk}/").json()["topico"]
        self.assertEqual(detail["listaRespostas"], [])
        mine = self.client.get(f"/api/forum/topicos/{published.pk}/").json()["topico"]["listaRespostas"]
        self.assertTrue(mine[0]["minha"])

    def test_validates_text(self):
        self.login(self.ana)

        self.assertEqual(self.post("/api/forum/topicos/", {**TOPICO, "titulo": "Oi"}).status_code, 400)
        self.assertEqual(self.post("/api/forum/topicos/", {**TOPICO, "categoria": "hack"}).status_code, 400)
        self.assertEqual(
            self.post("/api/forum/topicos/", {**TOPICO, "titulo": '=HYPERLINK("x") titulo'}).status_code, 400
        )
        self.assertEqual(
            self.post("/api/forum/topicos/", {**TOPICO, "corpo": "texto\x00" * 5}).status_code, 400
        )

    def test_staff_cannot_post_through_site(self):
        staff = get_user_model().objects.create_user(
            "equipe@exemplo.com", "equipe@exemplo.com", SENHA, is_staff=True
        )
        self.login(staff)

        self.assertEqual(self.post("/api/forum/topicos/", TOPICO).status_code, 401)
