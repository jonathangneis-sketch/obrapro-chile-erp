/**
 * OBRAPRO CHILE — Hook: useProjectAI
 * Gestiona el estado del chat IA con streaming SSE.
 * Conecta a POST /api/copiloto con Server-Sent Events.
 */
"use client";

import { useState, useCallback, useRef } from "react";
import { auth } from "@/lib/firebase";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

export interface HealthScore {
  score: number;
  nivel: "Excelente" | "Bueno" | "Atención" | "Crítico";
  breakdown: {
    costo: number;
    rdis: number;
    partes: number;
    cobro: number;
  };
}

export type QuickAction =
  | "health"
  | "costo"
  | "resumen"
  | "alertas"
  | "informe"
  | "rdis";

interface UseProjectAIOptions {
  proyectoId: string;
  orgId: string;
}

export function useProjectAI({ proyectoId, orgId }: UseProjectAIOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [health, setHealth] = useState<HealthScore | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  /** Cancela la respuesta actual si está en progreso */
  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
    // Finalizar mensaje de streaming en progreso
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
    );
  }, []);

  /** Envía un mensaje y procesa la respuesta en streaming */
  const sendMessage = useCallback(
    async (text: string, action?: QuickAction) => {
      if (isLoading) return;
      setError(null);

      // Agregar mensaje del usuario
      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        timestamp: new Date(),
      };

      // Placeholder del asistente (streaming)
      const assistantMsgId = crypto.randomUUID();
      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsLoading(true);

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        // 🔐 Firebase ID Token — validación criptográfica real en el servidor
        const idToken = await auth.currentUser?.getIdToken();

        const res = await fetch("/api/copiloto", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({ proyectoId, orgId, message: text, action }),
          signal: ctrl.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errData.error ?? `Error ${res.status}`);
        }

        if (!res.body) throw new Error("Sin respuesta del servidor.");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const json = line.slice(6).trim();
            if (!json || json === "[DONE]") continue;

            try {
              const chunk = JSON.parse(json) as {
                type: string;
                text?: string;
                health?: HealthScore;
                error?: string;
              };

              if (chunk.type === "health" && chunk.health) {
                setHealth(chunk.health);
              }

              if (chunk.type === "text" && chunk.text) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: m.content + chunk.text }
                      : m,
                  ),
                );
              }

              if (chunk.type === "error") {
                throw new Error(chunk.error ?? "Error de IA");
              }
            } catch (parseErr) {
              if ((parseErr as Error).message?.includes("JSON")) continue;
              throw parseErr;
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // cancelado por el usuario
        const msg = err instanceof Error ? err.message : "Error desconocido";
        setError(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: `⚠️ ${msg}`, isStreaming: false }
              : m,
          ),
        );
      } finally {
        setIsLoading(false);
        setMessages((prev) =>
          prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
        );
      }
    },
    [isLoading, proyectoId, orgId],
  );

  /** Ejecuta una acción rápida predefinida */
  const runQuickAction = useCallback(
    (action: QuickAction, label: string) => {
      sendMessage(label, action);
    },
    [sendMessage],
  );

  /** Limpia el historial */
  const clearMessages = useCallback(() => {
    cancel();
    setMessages([]);
    setError(null);
  }, [cancel]);

  return {
    messages,
    health,
    isLoading,
    error,
    sendMessage,
    runQuickAction,
    clearMessages,
    cancel,
  };
}
