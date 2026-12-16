/**
 * OBRAPRO CHILE — Aviso de indicadores en respaldo
 *
 * La UF y la UTM las escribe una vez al día el cron
 * `/api/cron/indicadores-chile` (ver `indicadoresEconomicosService.ts`). Si ese
 * cron deja de correr, el servicio no falla: devuelve un respaldo con la UF en
 * 0 y una UTM congelada, y deja un `console.warn` — que en producción no lo ve
 * nadie. El cálculo sigue adelante como si nada, con dos consecuencias
 * concretas: los topes imponibles no se aplican (se topan contra UF 0) y el
 * impuesto único sale con una UTM que puede estar meses vencida.
 *
 * Este componente es el que convierte ese silencio en algo visible. Va en toda
 * pantalla que emita o proyecte plata a partir de UF/UTM.
 *
 * Tiene dos variantes. Con `desactualizadoDesde` avisa que hay UF/UTM pero de un
 * día anterior (el cron no pudo actualizarse): sirve para operar, hay que
 * confirmar el valor. Sin ella es el respaldo total (UF en 0, UTM congelada).
 */
import { AlertTriangle } from "lucide-react";
import { formatFechaCL } from "@/lib/formato";

export interface AvisoIndicadoresRespaldoProps {
  /** Período "YYYY-MM" que se estaba pidiendo, si se conoce. */
  periodo?: string | null;
  /**
   * Fecha (YYYY-MM-DD) del dato usado cuando es de un día anterior al pedido.
   * Si viene, se muestra la variante «UF/UTM desactualizadas»; el llamador no
   * la pasa cuando el indicador está en respaldo total.
   */
  desactualizadoDesde?: string | null;
  className?: string;
}

export function AvisoIndicadoresRespaldo({
  periodo,
  desactualizadoDesde,
  className = "",
}: AvisoIndicadoresRespaldoProps) {
  const desactualizado = Boolean(desactualizadoDesde);
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] p-4 ${className}`}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)]">
        <AlertTriangle size={16} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--status-warning)]">
          {desactualizado
            ? "UF/UTM desactualizadas"
            : "Sin indicadores del período"}
        </p>
        {desactualizado ? (
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            Se está usando la UF y la UTM del{" "}
            {formatFechaCL(desactualizadoDesde)}, no las más recientes: el servicio de
            indicadores no ha podido actualizarse.{" "}
            <strong className="font-bold text-[var(--text-primary)]">
              Sirve para operar, pero confirma el valor antes de emitir.
            </strong>
          </p>
        ) : (
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            No hay UF ni UTM guardadas
            {periodo ? ` para ${periodo}` : ""}, así que se está usando un valor
            de respaldo: los topes imponibles no se aplican y el impuesto único
            puede quedar mal calculado.{" "}
            <strong className="font-bold text-[var(--text-primary)]">
              Revisa que el cron de indicadores esté corriendo antes de emitir.
            </strong>
          </p>
        )}
      </div>
    </div>
  );
}

export default AvisoIndicadoresRespaldo;
