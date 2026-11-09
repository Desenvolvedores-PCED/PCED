"use client";

/**
 * Ações compartilhadas da página (substitui o antigo ActionRouter com data-action):
 * abrir o termo jurídico, abrir o cadastro unificado e fazer uma pergunta ao assistente de IA.
 *
 * O provedor desenha os modais e o chat uma vez só; qualquer botão da página (cabeçalho,
 * seções, gaveta do campo, rodapé) usa usePlatform() para acioná-los.
 */

import { type ReactNode, createContext, use, useEffect, useMemo, useRef, useState } from "react";

import { type AssistantChatHandle, AssistantChat } from "@/components/assistant/AssistantChat";
import { type AuthMode, AuthModal } from "@/components/modals/AuthModal";
import { LegalModal } from "@/components/modals/LegalModal";
import { refreshAccount } from "@/services/accountSession";
import type { LegalInstrument, RvAccessPayload } from "@/types/api";

export interface PlatformActions {
  openLegal(): void;
  /** Abre o modal da conta: "criar" (padrão) ou "entrar". */
  openAuth(mode?: AuthMode): void;
  /** Abre o chat e envia a pergunta (sem efeito se a página não tem assistente). */
  askAssistant(question: string): void;
}

const PlatformContext = createContext<PlatformActions | null>(null);

export function usePlatform(): PlatformActions {
  const actions = use(PlatformContext);
  if (!actions) throw new Error("usePlatform() precisa estar dentro de <PlatformProvider>.");
  return actions;
}

interface PlatformProviderProps {
  /** Origem gravada nos cadastros RV ("pced" na plataforma, "rv" no simulador). */
  origin: NonNullable<RvAccessPayload["origem"]>;
  /** Termo jurídico (undefined = página sem o modal do termo; null = API fora do ar). */
  legal?: LegalInstrument | null;
  /** Se a página tem o assistente de IA. */
  assistant?: boolean;
  children: ReactNode;
}

export function PlatformProvider({ origin, legal, assistant = false, children }: PlatformProviderProps) {
  // Estados separados: o termo pode abrir por cima do cadastro (link "termo de uso" do formulário)
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("criar");
  const [legalOpen, setLegalOpen] = useState(false);
  const chat = useRef<AssistantChatHandle>(null);

  // Confere a conta logada (sessão do Django) ao abrir a página
  useEffect(() => {
    void refreshAccount();
  }, []);

  const actions = useMemo<PlatformActions>(
    () => ({
      openLegal: () => setLegalOpen(true),
      openAuth: (mode: AuthMode = "criar") => {
        setAuthMode(mode);
        setAuthOpen(true);
      },
      askAssistant: (question) => chat.current?.ask(question),
    }),
    [],
  );
  return (
    <PlatformContext value={actions}>
      {children}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        origin={origin}
        initialMode={authMode}
        onReadTerms={legal !== undefined ? () => setLegalOpen(true) : undefined}
      />
      {legal !== undefined && (
        <LegalModal open={legalOpen} onClose={() => setLegalOpen(false)} instrument={legal} />
      )}
      {assistant && <AssistantChat ref={chat} />}
    </PlatformContext>
  );
}
