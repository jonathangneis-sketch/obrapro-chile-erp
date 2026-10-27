"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles, Square } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";
import type { ChatMessage } from "@/hooks/useProjectAI";
import { MensajeAsistente } from "./MensajeAsistente";

const MAX_MENSAJE = 1_000;

const SUGERENCIAS = [
  "¿Cómo va el presupuesto este mes?",
  "¿Qué riesgos de atraso ves?",
  "Redacta un correo al mandante",
];

/**
 * Panel de conversación del copiloto de una obra. No conoce el endpoint: el
 * hook del padre le entrega los mensajes y las acciones, de modo que la
 * pantalla pueda cambiar sin tocar la lógica de streaming.
 */
export function CopilotoChat({
  mensajes,
  cargando,
  error,
  onEnviar,
  onDetener,
}: {
  mensajes: ChatMessage[];
  cargando: boolean;
  error: string | null;
  onEnviar: (texto: string) => void;
  onDetener: () => void;
}) {
  const [texto, setTexto] = useState("");
  const listaRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const lista = listaRef.current;
    if (lista) lista.scrollTo({ top: lista.scrollHeight, behavior: "smooth" });
  }, [mensajes, cargando]);

  const enviar = (event?: React.FormEvent) => {
    event?.preventDefault();
    const limpio = texto.trim();
    if (!limpio || cargando) return;
    if (limpio.length > MAX_MENSAJE) return;
    setTexto("");
    onEnviar(limpio);
  };

  return (
    <B2BPanel className="flex min-h-[460px] min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 bg-[var(--status-success)]" aria-hidden />
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            Copiloto en línea
          </span>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-widest text-[var(--text-muted)]">
          Datos de esta obra
        </span>
      </div>

      <div
        ref={listaRef}
        role="log"
        aria-live="polite"
        aria-label="Conversación con el Copiloto IA"
        className="max-h-[min(58dvh,620px)] min-h-[300px] flex-1 space-y-4 overflow-y-auto p-4 @md:p-5"
      >
        {mensajes.length === 0 && !cargando ? (
          <div className="mx-auto flex max-w-xl flex-col justify-center py-6">
            <div className="flex h-11 w-11 items-center justify-center border border-[var(--text-primary)] bg-[var(--bg-base)]">
              <Sparkles size={20} aria-hidden />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-[var(--text-primary)]">
              Pregunta por tu obra, no por la IA
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              El copiloto lee el presupuesto, los APUs, los partes, los RDIs y
              los pagos de esta obra. Las cifras las calcula el ERP; la IA las
              interpreta y redacta. Si un dato no existe, te lo dirá.
            </p>
            <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              También puedes escribir una consulta libre
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGERENCIAS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setTexto(s);
                    requestAnimationFrame(() => campoRef.current?.focus());
                  }}
                  className="min-h-9 border border-[var(--border-default)] px-2.5 text-left text-[11.5px] leading-snug text-[var(--text-secondary)] transition-colors hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          mensajes.map((mensaje) => (
            <MensajeAsistente
              key={mensaje.id}
              mensaje={{
                id: mensaje.id,
                rol: mensaje.role === "user" ? "usuario" : "asistente",
                contenido: mensaje.content,
                escribiendo: mensaje.isStreaming,
              }}
              etiquetaAsistente="Copiloto de obra"
            />
          ))
        )}

        {cargando && (
          <div
            className="flex items-center gap-2 border border-dashed border-[var(--border-default)] px-3 py-2.5 text-[13px] text-[var(--text-secondary)]"
            role="status"
          >
            <Loader2 size={15} className="animate-spin" aria-hidden />
            Analizando los datos de la obra…
            <button
              type="button"
              onClick={onDetener}
              className="ml-auto inline-flex min-h-8 items-center gap-1.5 border border-[var(--border-default)] px-2 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
            >
              <Square size={10} aria-hidden />
              Detener
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={enviar}
        className="border-t border-[var(--text-primary)] p-3 @md:p-4"
        aria-label="Consultar al Copiloto IA"
      >
        {error && (
          <p
            role="alert"
            className="mb-3 border border-[var(--status-error)] bg-[var(--bg-surface)] p-3 text-[12.5px] leading-relaxed text-[var(--status-error)]"
          >
            {error}
          </p>
        )}
        <label
          htmlFor="consulta-copiloto"
          className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]"
        >
          Tu consulta
        </label>
        <textarea
          id="consulta-copiloto"
          ref={campoRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar();
            }
          }}
          rows={3}
          maxLength={MAX_MENSAJE}
          disabled={cargando}
          placeholder="Ej.: ¿En qué partidas se está yendo el presupuesto?"
          className="block min-h-20 w-full min-w-0 resize-y border border-[var(--text-primary)] bg-[var(--bg-surface)] px-3 py-2 text-sm leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] disabled:opacity-50"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-[var(--text-muted)]">
            Enter envía · Shift + Enter hace un salto de línea ·{" "}
            {texto.length.toLocaleString("es-CL")}/
            {MAX_MENSAJE.toLocaleString("es-CL")}
          </p>
          <div className="flex items-center gap-2">
            {cargando && (
              <B2BButton
                type="button"
                variant="outline"
                icon={Square}
                onClick={onDetener}
                className="min-h-10"
              >
                Detener
              </B2BButton>
            )}
            <B2BButton
              type="submit"
              icon={cargando ? Loader2 : Send}
              disabled={!texto.trim() || cargando}
              className="min-h-10"
            >
              {cargando ? "Consultando" : "Consultar"}
            </B2BButton>
          </div>
        </div>
      </form>
    </B2BPanel>
  );
}
