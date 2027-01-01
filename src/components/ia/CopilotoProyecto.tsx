"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  FileText,
  MessageSquare,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { B2BBadge, B2BButton, B2BPanel } from "@/components/b2b";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useProject } from "@/contexts/ProjectContext";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { HREF_PLANES } from "@/config/navegacion";
import { planConfig, planLimits } from "@/types/billing";
import { useProjectAI, type QuickAction } from "@/hooks/useProjectAI";
import { CopilotoChat } from "./CopilotoChat";
import { PanelBloqueoPlan } from "./PanelBloqueoPlan";
import { SaludObra } from "./SaludObra";
import { AvisoPlanNoVerificado } from "@/components/billing/AvisoPlanNoVerificado";

const ACCIONES: {
  action: QuickAction;
  etiqueta: string;
  detalle: string;
  icono: typeof Activity;
}[] = [
  {
    action: "health",
    etiqueta: "Diagnóstico general",
    detalle: "Estado integral de la obra",
    icono: Activity,
  },
  {
    action: "costo",
    etiqueta: "Costos",
    detalle: "Presupuesto contra real",
    icono: TrendingUp,
  },
  {
    action: "alertas",
    etiqueta: "Riesgos",
    detalle: "Alertas priorizadas",
    icono: AlertTriangle,
  },
  {
    action: "informe",
    etiqueta: "Informe de avance",
    detalle: "Para el mandante",
    icono: FileText,
  },
  {
    action: "resumen",
    etiqueta: "Resumen semanal",
    detalle: "Avance, alertas e hitos",
    icono: Bot,
  },
  {
    action: "rdis",
    etiqueta: "RDIs",
    detalle: "Solicitudes sin resolver",
    icono: MessageSquare,
  },
];

/**
 * Copiloto IA de una obra.
 *
 * La pantalla no guarda lógica de streaming ni de cálculo: el hook resuelve los
 * datos y este componente solo compone encabezado, atajos, conversación y el
 * panel de contexto. Así el lenguaje visual es el mismo del Asistente IA
 * Normativo global sin duplicar el chat.
 */
export function CopilotoProyecto({ proyectoId }: { proyectoId: string }) {
  const { activeProject } = useProject();
  const { plan, loading: cargandoPlan } = usePlanCompartido();
  const configPlan = planConfig(plan);
  const planBloqueado = !cargandoPlan && !planLimits(plan).ia;

  const {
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
    recargarSalud,
  } = useProjectAI({ proyectoId });

  const bloqueado = planBloqueado || necesitaUpgrade;
  const nombreObra =
    activeProject?.nombre && activeProject.nombre !== "Cargando..."
      ? activeProject.nombre
      : "esta obra";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-6 @md:px-8">
      <EncabezadoPagina
        seccion="Inteligencia de obra"
        icono={Sparkles}
        titulo="Copiloto IA"
        descripcion={`Consulta el estado de ${nombreObra}, cruza presupuesto, avance, RDIs y pagos, y redacta borradores para revisar.`}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <B2BBadge tono={planLimits(plan).ia ? "ok" : "neutro"}>
              {cargandoPlan ? "Verificando plan" : configPlan.nombre}
            </B2BBadge>
            {messages.length > 0 && (
              <B2BButton
                variant="outline"
                icon={RotateCcw}
                onClick={() => {
                  clearMessages();
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLTextAreaElement>("#consulta-copiloto")
                      ?.focus(),
                  );
                }}
                className="min-h-11"
              >
                Nueva conversación
              </B2BButton>
            )}
          </div>
        }
      />

      <AvisoPlanNoVerificado />
      {bloqueado ? (
        <PanelBloqueoPlan
          titulo="Tu plan actual no incluye el Copiloto IA"
          descripcion="El copiloto trabaja sobre los datos de esta obra y está incluido desde el plan Constructora."
          planActual={configPlan.nombre}
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-2 @md:grid-cols-3 @4xl:grid-cols-6">
            {ACCIONES.map((a) => (
              <button
                key={a.action}
                type="button"
                onClick={() => runQuickAction(a.action, a.etiqueta)}
                disabled={isLoading || bloqueado}
                className="flex min-h-16 items-start gap-2 border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 text-left transition-colors hover:border-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <a.icono
                  size={15}
                  className="mt-2 shrink-0 text-[var(--text-muted)]"
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                    {a.etiqueta}
                  </span>
                  <span className="mt-2 block text-caption leading-snug text-[var(--text-secondary)]">
                    {a.detalle}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_300px]">
            <CopilotoChat
              mensajes={messages}
              cargando={isLoading}
              error={error}
              onEnviar={(texto) => void sendMessage(texto)}
              onDetener={cancel}
            />

            <aside className="min-w-0 space-y-4">
              <B2BPanel relleno="normal">
                <p className="mb-4 font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  Salud de la obra
                </p>
                <SaludObra
                  health={health}
                  cargando={cargandoSalud}
                  error={errorSalud}
                  onRecargar={() => void recargarSalud()}
                />
              </B2BPanel>

              <B2BPanel relleno="normal">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                    Tu plan
                  </p>
                  <B2BBadge tono={planLimits(plan).ia ? "ok" : "neutro"}>
                    {planLimits(plan).ia ? "IA incluida" : "Sin IA"}
                  </B2BBadge>
                </div>
                <p className="mt-2 font-display text-titulo font-semibold text-[var(--text-primary)]">
                  {configPlan.nombre}
                </p>
                <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
                  {planLimits(plan).ia
                    ? "El copiloto está habilitado para esta organización."
                    : "El copiloto se habilita desde el plan Constructora."}
                </p>
                {!planLimits(plan).ia && (
                  <Link
                    href={HREF_PLANES}
                    className="mt-4 inline-flex min-h-10 items-center gap-2 border border-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    Comparar planes
                    <ArrowRight size={13} aria-hidden />
                  </Link>
                )}
                <p className="mt-4 border-t border-[var(--border-default)] pt-4 text-caption leading-relaxed text-[var(--text-muted)]">
                  Los borradores no se envían solos. Tú revisas y confirmas antes
                  de compartir un informe o correo.
                </p>
              </B2BPanel>

              <p className="flex items-start gap-2 text-caption leading-relaxed text-[var(--text-muted)]">
                <AlertTriangle
                  size={13}
                  className="mt-2 shrink-0"
                  aria-hidden
                />
                Si falta un dato en la obra, el copiloto debe decirlo. No
                reemplaza la revisión de un profesional responsable.
              </p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
