import json
from decimal import Decimal
from io import StringIO
from types import SimpleNamespace
from unittest import mock

import anthropic
import httpx2
from django.conf import settings
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse

from portal.admin import KnowledgeDocumentForm
from portal.knowledge import search, split_text
from portal.management.commands.seed_pced import SEED_FILE
from portal.models import (
    AssistantUsage,
    CollaborationDemand,
    KnowledgeChunk,
    KnowledgeDocument,
    RVAccessRegistration,
)


class SeededTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_pced", stdout=StringIO())


class PcedDataApiTests(SeededTestCase):
    def test_returns_same_content_as_seed(self):
        response = self.client.get(reverse("portal:pced-data"))

        self.assertEqual(response.status_code, 200)
        seed = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        self.assertEqual(response.json(), seed)

    def test_seed_is_idempotent_without_force(self):
        call_command("seed_pced", stdout=StringIO())

        self.assertEqual(CollaborationDemand.objects.count(), 3)


class RVAccessApiTests(SeededTestCase):
    url = reverse("portal:rv-access")

    def post(self, payload):
        return self.client.post(self.url, json.dumps(payload), content_type="application/json")

    def test_creates_registration(self):
        response = self.post({
            "nome": "Ana Teste",
            "email": "ana@exemplo.com",
            "instituicao": "UFBA",
            "perfil": "Pesquisador P&D",
            "origem": "pced",
        })

        self.assertEqual(response.status_code, 201)
        registration = RVAccessRegistration.objects.get()
        self.assertEqual(registration.perfil, "Pesquisador P&D")

    def test_perfil_defaults_when_missing(self):
        response = self.post({"nome": "Ana", "email": "ana@exemplo.com", "instituicao": "UFBA"})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(RVAccessRegistration.objects.get().perfil, "Estudante/Docente")

    def test_rejects_invalid_email(self):
        response = self.post({"nome": "Ana", "email": "invalido", "instituicao": "UFBA"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json()["errors"])
        self.assertFalse(RVAccessRegistration.objects.exists())

    def test_rejects_malformed_json(self):
        response = self.client.post(self.url, "{nope", content_type="application/json")

        self.assertEqual(response.status_code, 400)


class DemandInterestApiTests(SeededTestCase):
    def test_increments_interest_count(self):
        demand = CollaborationDemand.objects.get(slug="dem-101")
        before = demand.interessados

        response = self.client.post(reverse("portal:demand-interest", args=["dem-101"]))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["interessados"], before + 1)

    def test_unknown_demand_returns_404(self):
        response = self.client.post(reverse("portal:demand-interest", args=["nao-existe"]))

        self.assertEqual(response.status_code, 404)

    def test_get_not_allowed(self):
        response = self.client.get(reverse("portal:demand-interest", args=["dem-101"]))

        self.assertEqual(response.status_code, 405)


class HomeRedirectTests(TestCase):
    def test_root_redirects_to_frontend(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], settings.FRONTEND_URL)


# ---------------------------------------------------------------------------
# Assistente de IA (RAG) — o cliente da Anthropic é sempre simulado nos testes
# ---------------------------------------------------------------------------

class FakeStream:
    def __init__(self, parts, stop_reason="end_turn", model="claude-opus-5-5", error=None):
        self.parts = parts
        self.final = SimpleNamespace(
            stop_reason=stop_reason,
            model=model,
            usage=SimpleNamespace(
                input_tokens=1000, output_tokens=200,
                cache_creation_input_tokens=0, cache_read_input_tokens=0,
            ),
        )
        self.error = error

    def __enter__(self):
        if self.error:
            raise self.error
        return self

    def __exit__(self, *exc):
        return False

    @property
    def text_stream(self):
        yield from self.parts

    def get_final_message(self):
        return self.final


class FakeClient:
    def __init__(self, stream=None):
        self.stream_obj = stream or FakeStream(["Quiambina tem ", "BSW de 78,4% [1]."])
        self.calls = []
        self.beta = SimpleNamespace(messages=SimpleNamespace(stream=self._stream))

    def _stream(self, **params):
        self.calls.append(params)
        return self.stream_obj


def api_error(cls, status, message):
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    response = httpx2.Response(status, request=request, json={"error": {"message": message}})
    return cls(message, response=response, body={"error": {"message": message}})


def sse_events(response):
    body = b"".join(response.streaming_content).decode()
    return [json.loads(chunk[len("data: "):]) for chunk in body.split("\n\n") if chunk.startswith("data: ")]


class KnowledgeBaseTests(SeededTestCase):
    def test_seed_builds_knowledge_base(self):
        self.assertGreater(KnowledgeChunk.objects.count(), 50)

    def test_search_finds_field_production_data(self):
        titles = [c.title for c in search("Qual a produção de gás de Fazenda Mamoeiro?", limit=3)]

        self.assertIn("Campo Fazenda Mamoeiro — dados de produção (BI da ANP)", titles)

    def test_search_ignores_accents(self):
        com_acento = [c.pk for c in search("produção de gás", limit=5)]
        sem_acento = [c.pk for c in search("producao de gas", limit=5)]

        self.assertEqual(com_acento, sem_acento)

    def test_new_document_is_indexed(self):
        with self.captureOnCommitCallbacks(execute=True):
            KnowledgeDocument.objects.create(
                titulo="Relatório de injeção de vapor",
                texto="O piloto de injeção cíclica de vapor elevou a recuperação em óleos pesados.",
            )

        titles = [c.title for c in search("injeção de vapor em óleo pesado", limit=3)]
        self.assertIn("Relatório de injeção de vapor", titles)

    def test_long_documents_are_split(self):
        parts = split_text("Frase de teste sobre reservatórios. " * 200)

        self.assertGreater(len(parts), 1)
        self.assertTrue(all(len(p) <= 1500 for p in parts))

    def test_admin_form_extracts_text_from_upload(self):
        upload = SimpleUploadedFile("nota.txt", "Conteúdo técnico do documento.".encode("utf-8"))
        form = KnowledgeDocumentForm(data={"titulo": "Nota", "ativo": True}, files={"arquivo": upload})

        self.assertTrue(form.is_valid(), form.errors)
        self.assertEqual(form.cleaned_data["texto"], "Conteúdo técnico do documento.")

    def test_admin_form_rejects_other_file_types(self):
        upload = SimpleUploadedFile("planilha.xlsx", b"binario")
        form = KnowledgeDocumentForm(data={"titulo": "Planilha", "ativo": True}, files={"arquivo": upload})

        self.assertFalse(form.is_valid())
        self.assertIn("arquivo", form.errors)


class AssistantApiTests(SeededTestCase):
    url = reverse("portal:assistant-ask")

    def setUp(self):
        cache.clear()

    def ask(self, client, pergunta="Qual o BSW de Quiambina?", **extra):
        with mock.patch("portal.assistant.get_client", return_value=client):
            response = self.client.post(
                self.url, json.dumps({"pergunta": pergunta, **extra}), content_type="application/json"
            )
            events = sse_events(response) if response.status_code == 200 else None
        return response, events

    def test_streams_answer_with_sources(self):
        fake = FakeClient()
        response, events = self.ask(fake)

        self.assertEqual(response["Content-Type"], "text/event-stream; charset=utf-8")
        self.assertEqual([e["type"] for e in events], ["sources", "delta", "delta", "done"])
        self.assertTrue(events[0]["sources"])
        answer = "".join(e["text"] for e in events if e["type"] == "delta")
        self.assertEqual(answer, "Quiambina tem BSW de 78,4% [1].")

        params = fake.calls[0]
        self.assertEqual(params["model"], "claude-opus-5-5")
        self.assertEqual(params["fallbacks"], "default")
        self.assertEqual(params["betas"], ["server-side-fallback-2026-07-01"])
        self.assertIn("<fontes>", params["messages"][-1]["content"])
        self.assertIn("Pergunta: Qual o BSW de Quiambina?", params["messages"][-1]["content"])

        usage = AssistantUsage.objects.get()
        self.assertEqual(usage.status, AssistantUsage.Status.OK)
        self.assertEqual(usage.custo_usd, Decimal("0.008"))

    def test_model_without_server_fallback(self):
        fake = FakeClient()
        with override_settings(ASSISTANT={**settings.ASSISTANT, "MODEL": "claude-haiku-5-5"}):
            self.ask(fake)

        self.assertNotIn("fallbacks", fake.calls[0])
        self.assertNotIn("betas", fake.calls[0])

    def test_repeated_question_uses_cache(self):
        fake = FakeClient()
        self.ask(fake)
        response, events = self.ask(fake, pergunta="qual o bsw de QUIAMBINA")

        self.assertEqual(len(fake.calls), 1)
        self.assertTrue(events[-1]["cached"])
        self.assertEqual(AssistantUsage.objects.filter(status=AssistantUsage.Status.CACHE).count(), 1)

    def test_history_is_sent_and_starts_with_user(self):
        fake = FakeClient()
        historico = [
            {"role": "assistant", "content": "Olá!"},
            {"role": "user", "content": "Fale de Quiambina"},
            {"role": "assistant", "content": "É um campo de óleo."},
        ]
        self.ask(fake, pergunta="E o BSW?", historico=historico)

        messages = fake.calls[0]["messages"]
        self.assertEqual([m["role"] for m in messages], ["user", "assistant", "user"])

    def test_missing_api_key_falls_back_to_sources(self):
        error = TypeError("Could not resolve authentication method. Expected one of api_key, ...")
        response, events = self.ask(FakeClient(FakeStream([], error=error)))

        self.assertEqual([e["type"] for e in events], ["sources", "degraded"])
        self.assertIn("ainda não está ativo", events[1]["message"])
        self.assertEqual(AssistantUsage.objects.get().motivo, "sem_chave")

    def test_exhausted_credits_fall_back_to_sources(self):
        error = api_error(anthropic.BadRequestError, 400, "Your credit balance is too low to access the API.")
        response, events = self.ask(FakeClient(FakeStream([], error=error)))

        self.assertEqual(events[-1]["type"], "degraded")
        self.assertIn("temporariamente indisponível", events[-1]["message"])
        self.assertEqual(AssistantUsage.objects.get().motivo, "creditos_esgotados")

    def test_budget_cap_skips_the_api(self):
        AssistantUsage.objects.create(cliente="x", status=AssistantUsage.Status.OK, custo_usd=Decimal("100"))
        fake = FakeClient()
        response, events = self.ask(fake)

        self.assertEqual(fake.calls, [])
        self.assertEqual(events[-1]["type"], "degraded")
        self.assertIn("limite de uso", events[-1]["message"])

    def test_refusal_is_reported(self):
        response, events = self.ask(FakeClient(FakeStream(["parcial"], stop_reason="refusal")))

        self.assertEqual(events[-1]["type"], "refusal")
        self.assertEqual(AssistantUsage.objects.get().status, AssistantUsage.Status.REFUSED)

    def test_validation_errors(self):
        response, _ = self.ask(FakeClient(), pergunta="   ")
        self.assertEqual(response.status_code, 400)

        response, _ = self.ask(FakeClient(), pergunta="x" * 5000)
        self.assertEqual(response.status_code, 400)

        self.assertEqual(self.client.get(self.url).status_code, 405)

    def test_daily_limit_per_user(self):
        with override_settings(ASSISTANT={**settings.ASSISTANT, "RATE_PER_DAY": 1}):
            first, _ = self.ask(FakeClient())
            second, _ = self.ask(FakeClient(), pergunta="Outra pergunta")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 429)

    def test_per_minute_limit(self):
        with override_settings(ASSISTANT={**settings.ASSISTANT, "RATE_PER_MINUTE": 1}):
            self.ask(FakeClient())
            second, _ = self.ask(FakeClient(), pergunta="Outra pergunta")

        self.assertEqual(second.status_code, 429)

    def test_captcha_required_when_configured(self):
        with override_settings(ASSISTANT={**settings.ASSISTANT, "TURNSTILE_SECRET_KEY": "segredo"}):
            response, _ = self.ask(FakeClient())

        self.assertEqual(response.status_code, 403)

    def test_config_endpoint(self):
        response = self.client.get(reverse("portal:assistant-config"))

        self.assertEqual(response.status_code, 200)
        self.assertIn("iaAtiva", response.json())
        self.assertIn("turnstileSiteKey", response.json())
