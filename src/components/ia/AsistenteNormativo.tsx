"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Loader2,
  RotateCcw,
  Send,
  Square,
} from "lucide-react";
import { B2BBadge, B2BButton, B2BPanel } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuthToken } from "@/hooks/useAuthToken";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { planConfig, planLimits } from "@/types/billing";
import { MensajeAsistente, type MensajeIA } from "./MensajeAsistente";
import { PanelBloqueoPlan } from "./PanelBloqueoPlan";
import { PanelLateralNormativo } from "./PanelLateralNormativo";
import { AvisoPlanNoVerificado } from "@/components/billing/AvisoPlanNoVerificado";

const MAX_CONSULTA = 3_000;

const SUGERENCIAS = [
  "¿Qué exige la RIC para la puesta a tierra de una vivienda?",
  "Explícame la diferencia entre carga instalada y demanda máxima.",
  "¿Qué requisitos de la OGUC aplican a la ventilación de un baño?",
  "¿Qué residuos de una obra se consideran peligrosos según el RIDAA?",
];

interface RespuestaIA {
  text?: string;
  error?: string;
  upgrade?: boolean;
}

/**
 * Asistente IA Normativo global.
 *
 * Habla con /api/ai, que autentica el JWT del usuario, aplica rate limit y
 * valida el feature `ia` del plan en el servidor. Esta pantalla no es la
 * fuente de verdad del permiso: solo evita ofrecer una acción que el servidor
 * va a rechazar.
 */
export function AsistenteNormativo() {
  const getAuthToken = useAuthToken();
  const { plan, loading: cargandoPlan } = usePlanCompartido();
  const planBloqueado = !cargandoPlan && !planLimits(plan).ia;
  const configPlan = planConfig(plan);

  const [mensajes, setMensajes] = useState<MensajeIA[]>([]);
  const [pregunta, setPregunta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [necesitaUpgrade, setNecesitaUpgrade] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);

  const bloqueado = planBloqueado || necesitaUpgrade;

  useEffect(() => {
    const lista = listaRef.current;
    if (lista) lista.scrollTo({ top: lista.scrollHeight, behavior: "smooth" });
  }, [mensajes, enviando]);

  const cancelar = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setEnviando(false);
  };

  const nuevaConsulta = () => {
    cancelar();
    setMensajes([]);
    setError(null);
    setNecesitaUpgrade(false);
    setPregunta("");
    requestAnimationFrame(() => campoRef.current?.focus());
  };

  const enviar = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const texto = pregunta.trim();
    if (!texto || enviando || bloqueado) return;
    if (texto.length > MAX_CONSULTA) {
      setError(
        `La consulta supera el máximo de ${MAX_CONSULTA.toLocaleString("es-CL")} caracteres.`,
      );
      return;
    }

    setError(null);
    setEnviando(true);
    setPregunta("");
    setMensajes((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        rol: "usuario",
        contenido: texto,
      },
    ]);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const token = await getAuthToken();
      if (!token) {
        throw new Error(
          "No hay una sesión activa. Vuelve a iniciar sesión para usar el asistente.",
        );
      }

      const respuesta = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: texto,
          context:
            "Consulta general de normativa chilena de ingeniería y construcción. No hay una obra seleccionada.",
        }),
        signal: ctrl.signal,
      });

      const datos = (await respuesta.json().catch(() => ({}))) as RespuestaIA;

      if (!respuesta.ok) {
        if (respuesta.status === 403 && datos.upgrade) {
          setNecesitaUpgrade(true);
          throw new Error(
            datos.error ??
              "El Asistente IA Normativo requiere un plan con IA habilitada.",
          );
        }
        if (respuesta.status === 401) {
          throw new Error(
            "Tu sesión expiró. Vuelve a iniciar sesión para continuar.",
          );
        }
        if (respuesta.status === 429) {
          throw new Error(
            datos.error ??
              "Hiciste muchas consultas seguidas. Espera un momento y vuelve a intentar.",
          );
        }
        throw new Error(datos.error ?? "No se pudo obtener la respuesta.");
      }

      const contenido = datos.text?.trim();
      if (!contenido) {
        throw new Error(
          "El asistente devolvió una respuesta vacía. Intenta reformular la consulta.",
        );
      }

      setMensajes((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          rol: "asistente",
          contenido,
        },
      ]);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError(mensajeErrorUsuario(err, "Error desconocido."));
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
      setEnviando(false);
    }
  };

  const usarSugerencia = (texto: string) => {
    setPregunta(texto);
    setError(null);
    requestAnimationFrame(() => {
      campoRef.current?.focus();
      campoRef.current?.setSelectionRange(texto.length, texto.length);
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-6 @md:px-8">
      <EncabezadoPagina
        seccion="Inteligencia"
        icono={Bot}
        titulo="Asistente IA Normativo"
        descripcion="Consulta sobre RIC, OGUC, NCh, RIDAA y seguridad en obra. Las respuestas citan la norma cuando la conoce; si no, lo dice."
        acciones={
          mensajes.length > 0 ? (
            <B2BButton
              variant="outline"
              icon={RotateCcw}
              onClick={nuevaConsulta}
              className="min-h-11"
            >
              Nueva consulta
            </B2BButton>
          ) : undefined
        }
      />

      <AvisoPlanNoVerificado />
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {bloqueado ? (
            <PanelBloqueoPlan
              titulo="Tu plan actual no incluye el asistente"
              descripcion="El Asistente IA Normativo está incluido desde el plan Constructora."
              planActual={configPlan.nombre}
            />
          ) : (
            <>
              <B2BPanel className="flex min-h-[420px] flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 bg-[var(--status-success)]"
                      aria-hidden
                    />
                    <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                      Asistente en línea
                    </span>
                  </div>
                  <B2BBadge tono="neutro">
                    {cargandoPlan
                      ? "Verificando plan"
                      : `Plan ${configPlan.nombre}`}
                  </B2BBadge>
                </div>

                <div
                  ref={listaRef}
                  role="log"
                  aria-live="polite"
                  aria-label="Conversación con el Asistente IA Normativo"
                  className="max-h-[min(56dvh,620px)] min-h-[280px] flex-1 space-y-4 overflow-y-auto p-4 @md:p-6"
                >
                  {mensajes.length === 0 && !enviando ? (
                    <div className="mx-auto flex max-w-2xl flex-col justify-center py-4">
                      <div className="flex h-11 w-11 items-center justify-center border border-[var(--text-primary)] bg-[var(--bg-base)]">
                        <Bot size={20} aria-hidden />
                      </div>
                      <h2 className="mt-4 font-display text-titulo font-semibold text-[var(--text-primary)]">
                        Pregunta por la norma, no por el proveedor
                      </h2>
                      <p className="mt-2 text-cuerpo leading-relaxed text-[var(--text-secondary)]">
                        Este asistente responde con criterio técnico y cita el
                        artículo o pliego cuando lo conoce. Si la norma no es
                        clara o falta información de la obra, te lo dirá en vez
                        de inventar una cifra.
                      </p>
                      <p className="mt-6 font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                        Prueba una consulta
                      </p>
                      <ul className="mt-2 grid gap-2 @md:grid-cols-2">
                        {SUGERENCIAS.map((s) => (
                          <li key={s}>
                            <button
                              type="button"
                              onClick={() => usarSugerencia(s)}
                              className="flex min-h-11 w-full items-start gap-2 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-left text-caption leading-snug text-[var(--text-primary)] transition-colors hover:border-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                            >
                              <ArrowRight
                                size={13}
                                className="mt-2 shrink-0 text-[var(--text-muted)]"
                                aria-hidden
                              />
                              {s}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    mensajes.map((mensaje) => (
                      <MensajeAsistente
                        key={mensaje.id}
                        mensaje={mensaje}
                        etiquetaAsistente="Asistente Normativo"
                      />
                    ))
                  )}

                  {enviando && (
                    <div
                      className="flex items-center gap-2 border border-dashed border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-secondary)]"
                      role="status"
                    >
                      <Loader2 size={15} className="animate-spin" aria-hidden />
                      Consultando normativa y redactando la respuesta…
                      <button
                        type="button"
                        onClick={cancelar}
                        className="ml-auto inline-flex min-h-8 items-center gap-2 border border-[var(--border-default)] px-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
                      >
                        <Square size={10} aria-hidden />
                        Detener
                      </button>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={enviar}
                  className="border-t border-[var(--text-primary)] p-4 @md:p-4"
                  aria-label="Consultar al Asistente IA Normativo"
                >
                  {error && (
                    <p
                      role="alert"
                      className="mb-4 border border-[var(--status-error)] bg-[var(--bg-surface)] p-4 text-caption leading-relaxed text-[var(--status-error)]"
                    >
                      {error}
                    </p>
                  )}
                  <label
                    htmlFor="consulta-normativa"
                    className="mb-2 block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]"
                  >
                    Tu consulta
                  </label>
                  <textarea
                    id="consulta-normativa"
                    ref={campoRef}
                    value={pregunta}
                    onChange={(e) => setPregunta(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void enviar();
                      }
                    }}
                    rows={3}
                    maxLength={MAX_CONSULTA}
                    disabled={enviando}
                    placeholder="Ej.: ¿Qué sección mínima exige la RIC para un circuito de 16 A?"
                    className="block min-h-20 w-full min-w-0 resize-y border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-2 text-cuerpo leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] disabled:opacity-50"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-caption text-[var(--text-muted)]">
                      Enter envía · Shift + Enter hace un salto de línea ·{" "}
                      {pregunta.length.toLocaleString("es-CL")}/
                      {MAX_CONSULTA.toLocaleString("es-CL")}
                    </p>
                    <div className="flex items-center gap-2">
                      {enviando && (
                        <B2BButton
                          type="button"
                          variant="outline"
                          icon={Square}
                          onClick={cancelar}
                          className="min-h-10"
                        >
                          Detener
                        </B2BButton>
                      )}
                      <B2BButton
                        type="submit"
                        icon={enviando ? Loader2 : Send}
                        disabled={!pregunta.trim() || enviando}
                        className="min-h-10"
                      >
                        {enviando ? "Consultando" : "Consultar"}
                      </B2BButton>
                    </div>
                  </div>
                </form>
              </B2BPanel>

              <p className="mt-4 flex items-start gap-2 text-caption leading-relaxed text-[var(--text-muted)]">
                <AlertTriangle
                  size={13}
                  className="mt-2 shrink-0"
                  aria-hidden
                />
                Es orientación técnica, no un informe firmado. Confirma siempre
                con el texto vigente de la norma y un profesional competente.
              </p>
            </>
          )}
        </div>

        <PanelLateralNormativo plan={plan} nombrePlan={configPlan.nombre} />
      </div>
    </div>
  );
}
