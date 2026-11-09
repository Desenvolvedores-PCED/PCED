"use client";

/**
 * Nova publicação no fórum das empresas (só contas institucionais). Um desafio pede data de
 * entrega, forma de envio da resolução e, se quiser, etapas com prazos. Tudo passa pela
 * mediação antes de ficar público.
 */

import { type FormEvent, useState } from "react";

import {
  type NewPublication,
  type PublicationType,
  type SubmissionMethod,
  challengeService,
} from "@/services/ChallengeService";

import { errorMessage } from "./messages";

interface StageDraft {
  key: number;
  titulo: string;
  prazo: string;
  descricao: string;
}

const MAX_STAGES = 10;

export function ChallengeForm({
  methods,
  onCreated,
}: {
  methods: { id: SubmissionMethod; label: string }[];
  onCreated: () => void;
}) {
  const [tipo, setTipo] = useState<PublicationType>("desafio");
  const [forma, setForma] = useState<SubmissionMethod | "">("");
  const [stages, setStages] = useState<StageDraft[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateStage(key: number, field: keyof Omit<StageDraft, "key">, value: string) {
    setStages((list) => list.map((s) => (s.key === key ? { ...s, [field]: value } : s)));
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "");
    const data: NewPublication = {
      tipo,
      titulo: text("titulo"),
      resumo: text("resumo"),
      descricao: text("descricao"),
    };
    if (tipo === "desafio") {
      Object.assign(data, {
        prazoEntrega: text("prazoEntrega"),
        formaEnvio: forma,
        contatoEnvio: text("contatoEnvio"),
        instrucoesEnvio: text("instrucoesEnvio"),
        etapas: stages.map(({ titulo, prazo, descricao }) => ({ titulo, prazo, descricao })),
      });
    }
    setSending(true);
    setError(null);
    try {
      await challengeService.create(data);
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="card-glass forum-form challenge-form" onSubmit={submit}>
      <fieldset className="challenge-type">
        <legend className="form-label">Tipo:</legend>
        {(["desafio", "post"] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="tipo"
              value={value}
              checked={tipo === value}
              onChange={() => setTipo(value)}
            />{" "}
            {value === "desafio" ? "Desafio" : "Publicação (aviso, notícia, oportunidade)"}
          </label>
        ))}
      </fieldset>

      <div className="form-group">
        <label className="form-label" htmlFor="chTitle">
          Título:
        </label>
        <input id="chTitle" name="titulo" className="form-control" minLength={8} maxLength={160} required />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="chSummary">
          Resumo (aparece no painel):
        </label>
        <input
          id="chSummary"
          name="resumo"
          className="form-control"
          minLength={20}
          maxLength={300}
          required
        />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="chBody">
          {tipo === "desafio" ? "Descrição da proposta:" : "Texto:"}
        </label>
        <textarea
          id="chBody"
          name="descricao"
          className="form-control"
          rows={7}
          minLength={40}
          maxLength={8000}
          required
        />
      </div>

      {tipo === "desafio" && (
        <>
          <div className="challenge-form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="chDeadline">
                Data de entrega:
              </label>
              <input id="chDeadline" name="prazoEntrega" type="date" className="form-control" required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="chMethod">
                Forma de envio da resolução:
              </label>
              <select
                id="chMethod"
                className="form-control"
                required
                value={forma}
                onChange={(e) => setForma(e.target.value as SubmissionMethod)}
              >
                <option value="" disabled>
                  Selecione
                </option>
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(forma === "email" || forma === "link") && (
            <div className="form-group">
              <label className="form-label" htmlFor="chContact">
                {forma === "email" ? "E-mail que recebe as resoluções:" : "Endereço do formulário (https):"}
              </label>
              <input
                id="chContact"
                name="contatoEnvio"
                type={forma === "email" ? "email" : "url"}
                className="form-control"
                maxLength={300}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label className="form-label" htmlFor="chInstructions">
              Instruções de envio (formato, arquivos esperados...):
            </label>
            <textarea
              id="chInstructions"
              name="instrucoesEnvio"
              className="form-control"
              rows={3}
              maxLength={2000}
            />
          </div>

          <fieldset className="challenge-stages-edit">
            <legend className="form-label">Etapas e prazos (opcional):</legend>
            {stages.map((stage, i) => (
              <div key={stage.key} className="challenge-stage-edit">
                <input
                  aria-label={`Título da etapa ${i + 1}`}
                  placeholder={`Etapa ${i + 1} (ex.: Inscrição)`}
                  className="form-control"
                  minLength={3}
                  maxLength={160}
                  required
                  value={stage.titulo}
                  onChange={(e) => updateStage(stage.key, "titulo", e.target.value)}
                />
                <input
                  aria-label={`Prazo da etapa ${i + 1}`}
                  type="date"
                  className="form-control"
                  required
                  value={stage.prazo}
                  onChange={(e) => updateStage(stage.key, "prazo", e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setStages((list) => list.filter((s) => s.key !== stage.key))}
                >
                  Remover
                </button>
                <input
                  aria-label={`Descrição da etapa ${i + 1}`}
                  placeholder="Descrição (opcional)"
                  className="form-control challenge-stage-desc"
                  maxLength={600}
                  value={stage.descricao}
                  onChange={(e) => updateStage(stage.key, "descricao", e.target.value)}
                />
              </div>
            ))}
            {stages.length < MAX_STAGES && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStages((list) => [...list, { key: nextKey, titulo: "", prazo: "", descricao: "" }]);
                  setNextKey((k) => k + 1);
                }}
              >
                Adicionar etapa
              </button>
            )}
          </fieldset>
        </>
      )}

      <p className="forum-hint">
        Toda publicação passa pela mediação do grupo de pesquisa antes de ficar pública. Não inclua dados
        sigilosos nem dados pessoais.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
        {sending ? "Enviando..." : "Enviar para moderação"}
      </button>
    </form>
  );
}
