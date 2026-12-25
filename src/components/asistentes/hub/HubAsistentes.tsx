"use client";

import Link from "next/link";
import { Bot, Info } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { HREF_PLANES } from "@/config/navegacion";
import { ASISTENTES, AVISO_BORRADORES } from "@/config/asistentes";
import { planLimits } from "@/types/billing";
import { PanelCuota } from "./PanelCuota";
import { TarjetaAsistente } from "./TarjetaAsistente";
import { useCuotaAsistentes } from "./useCuotaAsistentes";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { AvisoPlanNoVerificado } from "@/components/billing/AvisoPlanNoVerificado";

/**
 * Índice de asistentes de una obra. Mientras el plan no se resuelve no se
 * dibuja ningún candado (un candado falso durante la carga es peor que uno que
 * tarda un instante); el servidor aplica plan y cuota en cada generación.
 */
export function HubAsistentes({ proyectoId }: { proyectoId: string }) {
  const { plan, loading } = usePlanCompartido();
  const bloqueado = !loading && !planLimits(plan).ia;
  const cuota = useCuotaAsistentes(!loading && !bloqueado);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-2 @md:px-8">
      <EncabezadoPagina
        seccion="Asistentes"
        icono={Bot}
        titulo="Asistentes de obra"
        descripcion="Cinco asistentes que trabajan sobre los datos de esta obra. El código calcula las cifras; la IA redacta y clasifica, y cada cita de un documento se verifica contra su texto."
      />

      <AvisoPlanNoVerificado />
      <div className="mb-6 grid grid-cols-1 gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {bloqueado ? (
          <div
            role="status"
            className="border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
              Plan actual
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-primary)]">
              Los asistentes no están incluidos en el plan de tu organización.
            </p>
            <Link
              href={HREF_PLANES}
              className="mt-3 inline-flex min-h-11 items-center border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              Ver planes en Facturación
            </Link>
          </div>
        ) : (
          <PanelCuota estado={cuota} />
        )}

        <B2BPanel relleno="normal" className="flex items-start gap-3">
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--text-muted)]" aria-hidden />
          <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {AVISO_BORRADORES} Nada se envía solo: tú revisas y confirmas.
          </p>
        </B2BPanel>
      </div>

      <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {ASISTENTES.map((a, i) => (
          <TarjetaAsistente
            key={a.slug}
            asistente={a}
            proyectoId={proyectoId}
            bloqueado={bloqueado}
            indice={i}
          />
        ))}
      </ul>
    </div>
  );
}
