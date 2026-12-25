/**
 * OBRAPRO CHILE — Avisos de parámetros legales
 *
 * Muestra, en una lista visible, los avisos que el dominio detecta cuando un
 * valor legal no está cargado o se está arrastrando de otro período (ingreso
 * mínimo de enero 2027 pendiente de decreto, parámetros de Previred del mes
 * anterior, UTM arrastrada, fecha de ingreso faltante, etc.). Convierte un
 * valor viejo usado en silencio en algo que la persona ve antes de emitir.
 * Ver `avisosParametrosLegales` (parametrosLiquidacion.ts) y
 * `ResultadoLiquidacionCompleta.avisosLegales` (liquidacionEngine.ts).
 */
import { AlertTriangle, Info } from "lucide-react";
import type { AvisoLegal } from "@/lib/domain/hr/parametrosLiquidacion";

export interface AvisosLegalesProps {
  avisos: readonly AvisoLegal[];
  className?: string;
}

export function AvisosLegales({ avisos, className = "" }: AvisosLegalesProps) {
  if (avisos.length === 0) return null;
  return (
    <ul className={`m-0 flex list-none flex-col gap-2 p-0 ${className}`} data-testid="avisos-legales">
      {avisos.map((a) => {
        const critico = a.severidad === "bloqueante";
        const info = a.severidad === "info";
        const color = critico ? "var(--status-error)" : info ? "var(--status-info)" : "var(--status-warning)";
        const Icono = info ? Info : AlertTriangle;
        return (
          <li
            key={a.codigo}
            role={info ? "note" : "alert"}
            className="flex items-start gap-3 border p-3"
            style={{
              borderColor: `color-mix(in srgb, ${color} 30%, transparent)`,
              background: `color-mix(in srgb, ${color} 10%, transparent)`,
            }}
          >
            <Icono size={16} className="mt-0.5 shrink-0" style={{ color }} aria-hidden />
            <p className="m-0 min-w-0 break-words text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              {critico && (
                <strong className="mr-1 font-bold uppercase tracking-wide" style={{ color }}>
                  Pendiente:
                </strong>
              )}
              {a.texto}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default AvisosLegales;
