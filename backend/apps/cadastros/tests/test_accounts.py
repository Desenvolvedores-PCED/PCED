"""Contas com senha: cadastro, login, CSRF, bloqueio de tentativas e progresso."""

import json

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

from apps.cadastros.models import LearningProgress, RVAccessRegistration

SENHA = "trilha-reconcavo-2026"
NOVA = {
    "nome": "Ana Teste",
    "email": "Ana@Exemplo.com",
    "instituicao": "SENAI CIMATEC",
    "categoria": "estudante",
    "aceite_termos": True,
    "senha": SENHA,
    "senha_confirmacao": SENHA,
}


class AccountTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

    def post(self, path, payload=None, token=True):
        headers = {"HTTP_X_CSRFTOKEN": self.token} if token else {}
        return self.client.post(path, json.dumps(payload or {}), content_type="application/json", **headers)

    def test_register_creates_user_signs_in_and_records_terms(self):
        response = self.post("/api/conta/cadastro/", NOVA)

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["conta"]["nome"], "Ana Teste")
        user = get_user_model().objects.get()
        self.assertEqual(user.username, "ana@exemplo.com")
        self.assertFalse(user.is_staff)
        self.assertNotEqual(user.password, SENHA)  # guardada com hash
        registration = RVAccessRegistration.objects.get()
        self.assertEqual(registration.usuario, user)
        self.assertIsNotNone(registration.termo_aceito_em)
        self.assertEqual(self.client.get("/api/conta/").json()["conta"]["email"], "ana@exemplo.com")

    def test_rejects_without_csrf_token(self):
        response = self.post("/api/conta/cadastro/", NOVA, token=False)

        self.assertEqual(response.status_code, 403)
        self.assertIn("error", response.json())
        self.assertFalse(get_user_model().objects.exists())

    def test_company_representative_becomes_institutional(self):
        response = self.post(
            "/api/conta/cadastro/",
            {
                **NOVA,
                "categoria": "empresa",
                "cargo": "Diretora de Reservatórios",
                "instituicao": "Petrobras",
            },
        )

        self.assertEqual(response.status_code, 201)
        conta = response.json()["conta"]
        self.assertEqual(conta["tipoConta"], "institucional")
        self.assertEqual(conta["categoria"], "empresa")
        self.assertEqual(conta["perfil"], "Representante de empresa")

    def test_institutional_registration_requires_representative_role(self):
        response = self.post("/api/conta/cadastro/", {**NOVA, "categoria": "orgao_publico"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("cargo", response.json()["errors"])
        self.assertFalse(get_user_model().objects.exists())

    def test_rejects_weak_or_mismatched_password(self):
        weak = self.post(
            "/api/conta/cadastro/", {**NOVA, "senha": "12345678", "senha_confirmacao": "12345678"}
        )
        mismatch = self.post("/api/conta/cadastro/", {**NOVA, "senha_confirmacao": "outra-senha-longa-123"})

        self.assertEqual(weak.status_code, 400)
        self.assertIn("senha", weak.json()["errors"])
        self.assertEqual(mismatch.status_code, 400)
        self.assertIn("senha_confirmacao", mismatch.json()["errors"])

    def test_duplicate_email_is_rejected(self):
        self.post("/api/conta/cadastro/", NOVA)
        self.post("/api/conta/sair/")
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

        response = self.post("/api/conta/cadastro/", {**NOVA, "email": "ana@exemplo.com"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["errors"])

    def test_login_and_logout(self):
        get_user_model().objects.create_user("bia@exemplo.com", "bia@exemplo.com", SENHA)

        wrong = self.post("/api/conta/entrar/", {"email": "bia@exemplo.com", "senha": "errada-errada-1"})
        self.assertEqual(wrong.status_code, 400)

        ok = self.post("/api/conta/entrar/", {"email": "BIA@exemplo.com", "senha": SENHA})
        self.assertEqual(ok.status_code, 200)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]  # o login renova o token

        self.post("/api/conta/sair/")
        self.assertIsNone(self.client.get("/api/conta/").json()["conta"])

    def test_staff_cannot_sign_in_through_site(self):
        get_user_model().objects.create_user("equipe@exemplo.com", "equipe@exemplo.com", SENHA, is_staff=True)

        response = self.post("/api/conta/entrar/", {"email": "equipe@exemplo.com", "senha": SENHA})

        self.assertEqual(response.status_code, 400)

    def test_repeated_failures_are_blocked(self):
        get_user_model().objects.create_user("cai@exemplo.com", "cai@exemplo.com", SENHA)
        for _ in range(5):
            self.post("/api/conta/entrar/", {"email": "cai@exemplo.com", "senha": "errada-errada-1"})

        response = self.post("/api/conta/entrar/", {"email": "cai@exemplo.com", "senha": SENHA})

        self.assertIn(response.status_code, (403, 429))
        self.assertIsNone(self.client.get("/api/conta/").json()["conta"])

    def test_progress_requires_login(self):
        self.assertEqual(self.client.get("/api/conta/progresso/").status_code, 401)

    def test_progress_is_saved_and_sanitized(self):
        self.post("/api/conta/cadastro/", NOVA)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

        response = self.post(
            "/api/conta/progresso/",
            {
                "completedModules": ["mod-a", "<script>", "mod-a"],
                "accessDays": ["2026-11-07", "2026-11-08", "ontem"],
                "activities": [
                    {"type": "simulador-rv", "day": "2026-11-08"},
                    {"type": "hack", "day": "2026-11-08"},
                ],
                "profile": {"bio": "  Geóloga  ", "interests": "CCUS", "link": "javascript:alert(1)"},
                "extra": "ignorado",
            },
        )

        self.assertEqual(response.status_code, 200)
        saved = self.client.get("/api/conta/progresso/").json()["progresso"]
        self.assertEqual(saved["completedModules"], ["mod-a"])
        self.assertEqual(saved["accessDays"], ["2026-11-08", "2026-11-07"])
        self.assertEqual(saved["activities"], [{"type": "simulador-rv", "day": "2026-11-08"}])
        self.assertEqual(saved["profile"], {"bio": "Geóloga", "interests": "CCUS", "link": ""})
        self.assertNotIn("extra", LearningProgress.objects.get().dados)


class SiteProxyCsrfTests(TestCase):
    """Login vindo do site (proxy do Next) com origem diferente do endereço do Django."""

    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]
        get_user_model().objects.create_user("dan@exemplo.com", "dan@exemplo.com", SENHA)

    def sign_in(self, origin: str, forwarded_host: str | None):
        extra = {"HTTP_X_CSRFTOKEN": self.token, "HTTP_ORIGIN": origin}
        if forwarded_host:
            extra["HTTP_X_FORWARDED_HOST"] = forwarded_host
        return self.client.post(
            "/api/conta/entrar/",
            json.dumps({"email": "dan@exemplo.com", "senha": SENHA}),
            content_type="application/json",
            **extra,
        )

    def test_accepts_origin_of_the_site_that_proxied_the_request(self):
        response = self.sign_in("http://127.0.0.1:3000", "127.0.0.1:3000")

        self.assertEqual(response.status_code, 200)

    def test_rejects_other_origins(self):
        self.assertEqual(self.sign_in("https://site-malicioso.com", "127.0.0.1:3000").status_code, 403)
        self.assertEqual(self.sign_in("https://site-malicioso.com", None).status_code, 403)


class RegistrationLimitTests(TestCase):
    """O limite de criação de contas só conta cadastros válidos."""

    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.token = self.client.get("/api/conta/csrf/").json()["csrfToken"]

    def post(self, payload):
        return self.client.post(
            "/api/conta/cadastro/",
            json.dumps(payload),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token,
        )

    def test_invalid_attempts_do_not_consume_the_limit(self):
        from django.conf import settings
        from django.test import override_settings

        with override_settings(RATE_LIMITS={**settings.RATE_LIMITS, "account_register": "1/h"}):
            for _ in range(5):
                self.assertEqual(
                    self.post({**NOVA, "senha_confirmacao": "diferente-diferente-1"}).status_code, 400
                )

            self.assertEqual(self.post(NOVA).status_code, 201)
