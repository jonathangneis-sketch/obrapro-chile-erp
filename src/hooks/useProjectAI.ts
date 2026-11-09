/**
 * OBRAPRO CHILE - Hook: useProjectAI
 *
 * Gestiona el Copiloto IA de una obra contra POST /api/copiloto (SSE).
 *
 * Reglas de producto que este hook hace cumplir:
 *  - La organización sale del JWT verificado; el cliente no la envía.
 *  - Un error 401/403/429 se muestra con un mensaje accionable, no como un
 *    texto de error dentro de una burbuja vacía.
 *  - Cancelar no deja mensajes fantasma ni promesas colgando.
 *  - El estado de la obra se pide con `action: "health_score"`, que no consume
 *    una respuesta de Gemini.
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useCallback, useEffect, useRef, useState } from "react";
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
}

interface ErrorApi {
  error?: string;
  upgrade?: boolean;
}

async function leerError(res: Response): Promise<{
  mensaje: string;
  upgrade: boolean;
}> {
  const datos = (await res.json().catch(() => ({}))) as ErrorApi;
  if (res.status === 403 && datos.upgrade) {
    return {
      mensaje:
        datos.error ??
        "El Copiloto IA requiere un plan con IA habilitada.",
      upgrade: true,
    };
  }
  if (res.status === 401) {
    return {
      mensaje: "Tu sesión expiró. Vuelve a iniciar sesión para continuar.",
      upgrade: false,
    };
  }
  if (res.status === 429) {
    return {
      mensaje:
        datos.error ??
        "Hiciste muchas consultas seguidas. Espera un momento y vuelve a intentar.",
      upgrade: false,
    };
  }
  return {
    mensaje: datos.error ?? `Error ${res.status} al consultar el copiloto.`,
    upgrade: false,
  };
}

export function useProjectAI({ proyectoId }: UseProjectAIOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [health, setHealth] = useState<HealthScore | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cargandoSalud, setCargandoSalud] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorSalud, setErrorSalud] = useState<string | null>(null);
  const [necesitaUpgrade, setNecesitaUpgrade] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  /** Cancela la respuesta en curso sin dejar placeholders vacíos. */
  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setMessages((prev) =>
      prev
        .filter((m) => !(m.role === "assistant" && m.isStreaming && !m.content))
        .map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
    );
  }, []);

  /** Estado de la obra sin gastar una consulta de IA. */
  const cargarSalud = useCallback(async () => {
    if (!proyectoId) return;
    setCargandoSalud(true);
    setErrorSalud(null);

    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setErrorSalud("No hay una sesión activa para leer el estado de la obra.");
        return;
      }

      const res = await fetch("/api/copiloto", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ proyectoId, action: "health_score" }),
      });

      if (!res.ok) {
        const detalle = await leerError(res);
        if (detalle.upgrade) setNecesitaUpgrade(true);
        setErrorSalud(detalle.mensaje);
        return;
      }

      const datos = (await res.json().catch(() => ({}))) as {
        health?: HealthScore;
      };
      if (datos.health) setHealth(datos.health);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setErrorSalud(
        "No se pudo leer el estado de la obra. Puedes consultar igual al copiloto.",
      );
    } finally {
      setCargandoSalud(false);
    }
  }, [proyectoId]);

  useEffect(() => {
    // Se difiere un tick para que cargarSalud no haga setState sincrónico
    // dentro del efecto (evita renders en cascada al montar la pantalla).
    let vigente = true;
    const timer = setTimeout(() => {
      if (vigente) void cargarSalud();
    }, 0);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [cargarSalud]);

  /** Envía un mensaje y procesa la respuesta en streaming SSE. */
  const sendMessage = useCallback(
    async (text: string, action?: QuickAction) => {
      if (isLoading) return;
      const limpio = text.trim();
      if (!limpio) return;
      setError(null);
      setNecesitaUpgrade(false);

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: limpio,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let assistantId: string | null = null;
      let recibioTexto = false;

      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          throw new Error(
            "No hay una sesión activa. Vuelve a iniciar sesión para usar el copiloto.",
          );
        }

        const res = await fetch("/api/copiloto", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ proyectoId, message: limpio, action }),
          signal: ctrl.signal,
        });

        if (!res.ok) {
          const detalle = await leerError(res);
          if (detalle.upgrade) setNecesitaUpgrade(true);
          throw new Error(detalle.mensaje);
        }

        if (!res.body) throw new Error("El servidor no devolvió una respuesta.");

        assistantId = crypto.randomUUID();
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId!,
            role: "assistant",
            content: "",
            timestamp: new Date(),
            isStreaming: true,
          },
        ]);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lineas = buffer.split("\n");
          buffer = lineas.pop() ?? "";

          for (const linea of lineas) {
            if (!linea.startsWith("data:")) continue;
            const json = linea.slice(5).trim();
            if (!json || json === "[DONE]") continue;

            let chunk: {
              type?: string;
              text?: string;
              health?: HealthScore;
              error?: string;
            };
            try {
              chunk = JSON.parse(json);
            } catch {
              continue; // fragmento incompleto: se ignora, no rompe el stream
            }

            if (chunk.type === "health" && chunk.health) {
              setHealth(chunk.health);
              continue;
            }

            if (chunk.type === "text" && chunk.text) {
              recibioTexto = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + chunk.text }
                    : m,
                ),
              );
              continue;
            }

            if (chunk.type === "error") {
              throw new Error(chunk.error ?? "Error al generar la respuesta.");
            }
          }
        }

        if (!recibioTexto) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
          throw new Error(
            "El copiloto no devolvió texto. Intenta reformular la consulta.",
          );
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(mensajeErrorUsuario(err, "Error desconocido."));
      } finally {
        if (abortRef.current === ctrl) abortRef.current = null;
        setIsLoading(false);
        setMessages((prev) =>
          prev
            .filter(
              (m) => !(m.role === "assistant" && m.isStreaming && !m.content),
            )
            .map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
        );
      }
    },
    [isLoading, proyectoId],
  );

  /** Ejecuta una acción rápida predefinida por el servidor. */
  const runQuickAction = useCallback(
    (action: QuickAction, label: string) => {
      void sendMessage(label, action);
    },
    [sendMessage],
  );

  /** Limpia la conversación y cancela cualquier stream abierto. */
  const clearMessages = useCallback(() => {
    cancel();
    setMessages([]);
    setError(null);
  }, [cancel]);

  return {
    messages,
    health,
    isLoading,
    cargandoSalud,
    error,
    errorSalud,
    necesitaUpgrade,
    sendMessage,
    runQuickAction,
    clearMessages,
    cancel,
    recargarSalud: cargarSalud,
  };
}
