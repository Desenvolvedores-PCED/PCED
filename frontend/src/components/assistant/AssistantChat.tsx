"use client";

/**
 * Chat do assistente de IA da plataforma (botão flutuante + painel).
 *
 * As perguntas vão para o back-end, que busca os trechos relevantes da base de conhecimento
 * e gera a resposta com o Claude. A resposta chega em streaming (SSE), com as fontes citadas
 * como [n]. Se a IA não puder responder, o chat mostra os trechos da base (modo degradado).
 *
 * Outros componentes fazem perguntas pelo `ref` (ex.: "Consultar IA" na gaveta do campo).
 *
 * Segurança: a resposta vira elementos React (components/assistant/Markdown.tsx), nunca
 * HTML; as fontes só aceitam links http(s) ou relativos (safeUrl).
 */

import {
  type FormEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

import { safeUrl } from "@/lib/security/html";
import { citedNumbers } from "@/lib/markdown";
import { loadTurnstile } from "@/lib/turnstile";
import { AssistantService } from "@/services/AssistantService";
import { themeStore } from "@/services/ThemeStore";
import type { AssistantSource, ChatTurn } from "@/types/api";

import { Markdown } from "./Markdown";

const MAX_HISTORY_MESSAGES = 12;

const QUICK_PROMPTS = [
  "Como funciona o bombeio mecânico?",
  "Como o gás natural da bacia é escoado?",
  "O que exige o Plano de Desenvolvimento da ANP?",
  "Onde armazenar CO2 no Recôncavo?",
];

/** O que outros componentes podem pedir ao chat. */
export interface AssistantChatHandle {
  ask(question: string): void;
}

/** Como mostrar a lista de fontes de uma resposta. */
interface SourceListMode {
  /** Mostra o trecho de cada fonte (modo degradado). */
  withExcerpt: boolean;
  /** Só as fontes citadas no texto (null = todas). */
  cited: ReadonlySet<string> | null;
}

type ChatMessage =
  | { id: number; role: "user"; text: string }
  | {
      id: number;
      role: "bot";
      typing: boolean;
      answer: string;
      notice: string | null;
      error: boolean;
      sources: AssistantSource[];
      sourceList: SourceListMode | null;
    };

type BotMessage = Extract<ChatMessage, { role: "bot" }>;

const service = new AssistantService();

function SourceList({ sources, mode }: { sources: AssistantSource[]; mode: SourceListMode }) {
  const list = mode.cited ? sources.filter((s) => mode.cited?.has(String(s.n))) : sources;
  if (!list.length) return null;
  return (
    <div className="ai-sources">
      <div className="ai-sources-title">{mode.withExcerpt ? "Trechos da base:" : "Fontes:"}</div>
      <ol>
        {list.map((source) => {
          const href = source.url ? safeUrl(source.url, "") : "";
          return (
            <li key={source.n} value={Number(source.n) || 0}>
              {href ? <a href={href}>{source.titulo}</a> : source.titulo}
              {mode.withExcerpt && source.trecho && (
                <span className="ai-source-excerpt">{source.trecho}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function BotBubble({ message }: { message: BotMessage }) {
  return (
    <div className={`ai-msg ai-msg-bot${message.error ? " ai-msg-error" : ""}`}>
      {message.typing ? (
        <span className="ai-typing" role="status" aria-label="O assistente está escrevendo">
          <span />
          <span />
          <span />
        </span>
      ) : message.notice ? (
        <span className="ai-msg-notice">{message.notice}</span>
      ) : (
        <Markdown text={message.answer} sources={message.sources} />
      )}
      {message.sourceList && <SourceList sources={message.sources} mode={message.sourceList} />}
    </div>
  );
}

export function AssistantChat({ ref }: { ref?: Ref<AssistantChatHandle> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [captchaKey, setCaptchaKey] = useState<string | null>(null);

  const nextId = useRef(0);
  const busyRef = useRef(false);
  const history = useRef<ChatTurn[]>([]);
  const configRequested = useRef(false);
  const captcha = useRef<{ token: string; widget: string | null }>({ token: "", widget: null });
  const captchaBox = useRef<HTMLDivElement>(null);
  const messagesBox = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addMessage = useCallback((message: ChatMessage) => setMessages((list) => [...list, message]), []);

  /** Na primeira abertura: avisa se a IA não está ativa e prepara o CAPTCHA, se houver. */
  const loadConfig = useCallback(async () => {
    if (configRequested.current) return;
    configRequested.current = true;
    try {
      const config = await service.fetchConfig();
      if (!config.iaAtiva) {
        addMessage({
          id: nextId.current++,
          role: "bot",
          typing: false,
          answer: "",
          notice:
            "Modo de demonstração: a IA ainda não foi ativada neste servidor. " +
            "Por enquanto, mostro os trechos da base mais relevantes para cada pergunta.",
          error: false,
          sources: [],
          sourceList: null,
        });
      }
      if (config.turnstileSiteKey) setCaptchaKey(config.turnstileSiteKey);
    } catch (err) {
      console.error(err);
    }
  }, [addMessage]);

  const openChat = useCallback(() => {
    setOpen(true);
    void loadConfig();
  }, [loadConfig]);

  // Desenha o CAPTCHA quando o servidor pede (depois que a caixa já está visível)
  useEffect(() => {
    const box = captchaBox.current;
    if (!captchaKey || !box || captcha.current.widget !== null) return;
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled) return;
        captcha.current.widget = turnstile.render(box, {
          sitekey: captchaKey,
          theme: themeStore().current,
          callback: (token) => (captcha.current.token = token),
          "expired-callback": () => (captcha.current.token = ""),
        });
      })
      .catch((err: unknown) => console.error(err));
    return () => {
      cancelled = true;
    };
  }, [captchaKey]);

  // Rolagem até a última mensagem
  useEffect(() => {
    const box = messagesBox.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages]);

  /** O token do CAPTCHA vale para uma pergunta só. */
  const resetCaptcha = useCallback(() => {
    captcha.current.token = "";
    const { widget } = captcha.current;
    if (widget !== null) window.turnstile?.reset(widget);
  }, []);

  /** Faz uma pergunta e mostra a resposta conforme ela chega. */
  const ask = useCallback(
    async (question: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      openChat();

      const botId = nextId.current + 1;
      addMessage({ id: nextId.current, role: "user", text: question });
      addMessage({
        id: botId,
        role: "bot",
        typing: true,
        answer: "",
        notice: null,
        error: false,
        sources: [],
        sourceList: null,
      });
      nextId.current += 2;
      const update = (patch: Partial<BotMessage>) =>
        setMessages((list) =>
          list.map((msg) => (msg.id === botId && msg.role === "bot" ? { ...msg, ...patch } : msg)),
        );

      let answer = "";
      let sources: AssistantSource[] = [];
      let outcome: "ok" | "degraded" | "refusal" | "error" = "ok";
      const notice = (text: string, error = false) =>
        update({ typing: false, notice: text, error, sourceList: null });

      try {
        await service.ask(
          { pergunta: question, historico: history.current, captcha: captcha.current.token },
          (event) => {
            switch (event.type) {
              case "sources":
                sources = Array.isArray(event.sources) ? event.sources : [];
                update({ sources });
                break;
              case "delta":
                answer += event.text;
                update({ typing: false, answer });
                break;
              case "done": {
                const cited = citedNumbers(answer);
                update({
                  typing: false,
                  sourceList: { withExcerpt: false, cited: cited.size ? cited : null },
                });
                break;
              }
              case "degraded":
                outcome = "degraded";
                notice(event.message);
                update({ sourceList: { withExcerpt: true, cited: null } });
                break;
              case "refusal":
                outcome = "refusal";
                notice(event.message);
                break;
              case "error":
                outcome = "error";
                notice(event.message, true);
                break;
            }
          },
        );
      } catch (err) {
        console.error(err);
        outcome = "error";
        notice(
          err instanceof Error && err.message
            ? err.message
            : "Não foi possível falar com o assistente agora.",
          true,
        );
      } finally {
        resetCaptcha();
        busyRef.current = false;
        setBusy(false);
      }

      // Só respostas geradas pela IA entram no histórico da conversa
      if (outcome === "ok" && answer) {
        history.current = [
          ...history.current,
          { role: "user" as const, content: question },
          { role: "assistant" as const, content: answer },
        ].slice(-MAX_HISTORY_MESSAGES);
      }
    },
    [addMessage, openChat, resetCaptcha],
  );

  useImperativeHandle(ref, () => ({ ask: (question) => void ask(question) }), [ask]);

  // Foco no campo de texto ao abrir e quando a resposta termina (desabilitado enquanto isso)
  useEffect(() => {
    if (!busy && open) inputRef.current?.focus();
  }, [busy, open]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busyRef.current) return;
    setDraft("");
    void ask(text);
  }

  return (
    <>
      <button
        type="button"
        className="ai-assistant-toggle"
        aria-controls="aiChatDrawer"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openChat())}
      >
        <span className="ai-toggle-pulse" aria-hidden="true" />
        <span>Assistente IA</span>
      </button>

      <section
        id="aiChatDrawer"
        className={`ai-chat-drawer${open ? " open" : ""}`}
        aria-label="Assistente de IA do Campo Escola Digital"
        inert={!open}
      >
        <div className="ai-chat-header">
          <div className="ai-chat-header-title">
            <div className="ai-avatar" aria-hidden="true">
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M11 2.5l1.9 5.6 5.6 1.9-5.6 1.9L11 17.5l-1.9-5.6L3.5 10l5.6-1.9z" />
                <path d="M18.5 14.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" />
              </svg>
            </div>
            <div>
              <h4>Assistente IA</h4>
              <p>Respostas com base no conteúdo da plataforma</p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Fechar assistente"
            onClick={() => setOpen(false)}
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>

        <div ref={messagesBox} className="ai-chat-messages" aria-live="polite">
          <div className="ai-msg ai-msg-bot">
            Olá! Sou o assistente de IA do <strong>Campo Escola Digital</strong>. Pergunte sobre os campos da
            Bacia do Recôncavo, produção, elevação artificial, regulação da ANP ou novos usos do subsolo. Eu
            respondo com base no conteúdo da plataforma e mostro as fontes.
          </div>
          {messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="ai-msg ai-msg-user">
                {message.text}
              </div>
            ) : (
              <BotBubble key={message.id} message={message} />
            ),
          )}
        </div>

        <div className="ai-quick-prompts" aria-label="Sugestões de perguntas">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="ai-quick-btn"
              disabled={busy}
              onClick={() => void ask(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <div ref={captchaBox} className="ai-captcha" hidden={!captchaKey} />

        <form className="ai-chat-input-bar" onSubmit={submit}>
          <input
            ref={inputRef}
            type="text"
            className="ai-chat-input"
            maxLength={800}
            autoComplete="off"
            placeholder="Pergunte sobre campos, produção, ANP..."
            aria-label="Sua pergunta"
            value={draft}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="ai-chat-send" type="submit" aria-label="Enviar pergunta" disabled={busy}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3.4 20.4 21.5 12 3.4 3.6v6.5L15.5 12 3.4 13.9z" />
            </svg>
          </button>
        </form>
        <p className="ai-disclaimer">
          Respostas geradas por IA podem conter erros. Confira as fontes indicadas.
        </p>
      </section>
    </>
  );
}
