"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { HardHat } from "lucide-react";
import { B2BPanel, B2BButton } from "@/components/b2b";
import { useObraEjemplo } from "@/hooks/useObraEjemplo";
import { AVISO_OBRA_EJEMPLO } from "@/lib/domain/proyectos/obraEjemploId";

/**
 * Obra de ejemplo con un clic (30-dic-2026). Para una empresa que todavía no
 * carga obras: muestra ObraPro funcionando (presupuesto, partidas, avance y un
 * estado de pago) sin pedirle datos. Si ya la cargó, ofrece abrirla o borrarla.
 *
 * Solo para quien puede crear obras (`puedeCrear`). Con obras reales y sin
 * ejemplo cargado no se dibuja: ya no hace falta.
 */
export function TarjetaObraEjemplo({
  puedeCrear,
  tieneObrasReales,
}: {
  puedeCrear: boolean;
  tieneObrasReales: boolean;
}) {
  const router = useRouter();
  const { existe, id, trabajando, crear, borrar } = useObraEjemplo(puedeCrear);

  if (!puedeCrear || existe === null) return null;
  if (!existe && tieneObrasReales) return null;

  const cargar = async () => {
    try {
      const nuevo = await crear();
      toast.success("Obra de ejemplo lista. Recórrela con calma y bórrala cuando quieras.");
      router.push(`/dashboard/proyectos/${nuevo}/resumen`);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo cargar la obra de ejemplo."));
    }
  };

  const quitar = async () => {
    try {
      await borrar();
      toast.success("Obra de ejemplo borrada.");
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo borrar la obra de ejemplo."));
    }
  };

  return (
    <B2BPanel relleno="normal" className="min-w-0">
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <HardHat size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" aria-hidden />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[var(--text-primary)]">
              {existe ? "Tienes cargada la obra de ejemplo" : "¿Quieres ver ObraPro funcionando antes de cargar tus datos?"}
            </h2>
            <p className="mt-1 break-words text-[12.5px] text-[var(--text-secondary)]">
              {existe
                ? AVISO_OBRA_EJEMPLO
                : "Carga una obra de ejemplo con presupuesto, partidas, avance y un estado de pago. Son datos ficticios, no cuentan para tu plan y la borras con un clic."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {existe ? (
            <>
              {id && (
                <Link
                  href={`/dashboard/proyectos/${id}/resumen`}
                  className="inline-flex min-h-10 items-center justify-center border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 text-[12px] font-semibold text-[var(--bg-surface)] transition-opacity hover:opacity-90"
                >
                  Ver obra de ejemplo
                </Link>
              )}
              <B2BButton variant="outline" cargando={trabajando} onClick={() => void quitar()}>
                Borrar ejemplo
              </B2BButton>
            </>
          ) : (
            <B2BButton variant="primary" cargando={trabajando} onClick={() => void cargar()}>
              Cargar obra de ejemplo
            </B2BButton>
          )}
        </div>
      </div>
    </B2BPanel>
  );
}
