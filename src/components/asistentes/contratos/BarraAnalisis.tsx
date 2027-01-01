"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useEffect, useState } from "react";
import { Loader2, ScanSearch } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { botonPrimarioClase, botonSecundarioClase, num } from "./estilos";
import type { CuotaJSON } from "@/lib/services/asistentes/contratosClient";

interface Props {
  analizada: boolean;
  desactualizada: boolean;
  analizando: boolean;
  puedeAnalizar: boolean;
  motivoBloqueo: string | null;
  emitido: boolean;
  cuota: CuotaJSON | null;
  onAnalizar: (forzar: boolean) => void;
}

function Cronometro() {
  const [seg, setSeg] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeg((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{Math.floor(seg / 60)}:{String(seg % 60).padStart(2, "0")}</span>;
}

/** Botón de análisis, cuota y estado de progreso. Analizar consume UNA consulta del plan (salvo que se reutilice un resultado idéntico). */
export function BarraAnalisis({ analizada, desactualizada, analizando, puedeAnalizar, motivoBloqueo, emitido, cuota, onAnalizar }: Props) {
  const [confirmarForzar, setConfirmarForzar] = useState(false);
  const upToDate = analizada && !desactualizada;

  return (
    <B2BPanel relleno="normal" className="space-y-4">
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="min-w-0">
          <h3 className="font-display text-titulo font-semibold text-[var(--text-primary)]">
            {!analizada ? "Analizar los documentos" : desactualizada ? "El análisis quedó desactualizado" : "Análisis al día"}
          </h3>
          <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
            {!analizada
              ? "El asistente lee todos los documentos juntos y arma riesgos, conflictos y lo que no está. Cada cita se comprueba después contra el texto original."
              : desactualizada
                ? "Cambiaste los documentos desde el último análisis: vuelve a analizar para que el informe refleje lo que hay cargado."
                : "Si repites el análisis con los mismos documentos se reutiliza el resultado sin costo. Forzar uno nuevo consume una consulta."}
            {cuota && (
              <>
                {" "}
                Consultas del mes: <span className="font-mono font-bold text-[var(--text-primary)]">{num(cuota.usado)}</span>
                {cuota.limite !== null ? ` de ${num(cuota.limite)}` : " · sin tope"}.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!upToDate && (
            <B2BButton type="button" className={botonPrimarioClase} disabled={!puedeAnalizar || analizando || emitido} onClick={() => onAnalizar(false)}>
              {analizando ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <ScanSearch size={14} aria-hidden />}
              {analizando ? "Analizando…" : analizada ? "Actualizar análisis" : "Analizar documentos"}
            </B2BButton>
          )}
          {upToDate && !emitido && !confirmarForzar && (
            <B2BButton type="button" className={botonSecundarioClase} disabled={analizando} onClick={() => setConfirmarForzar(true)}>
              Volver a analizar
            </B2BButton>
          )}
        </div>
      </div>

      {confirmarForzar && (
        <div className="flex flex-wrap items-center gap-2 border border-[var(--border-default)] p-4" role="alertdialog" aria-label="Confirmar nuevo análisis">
          <p className="min-w-0 flex-1 text-caption leading-relaxed text-[var(--text-secondary)]">
            Se generará un análisis nuevo y <strong>se perderán las ediciones y descartes</strong> que hiciste a los riesgos. Consume una consulta del plan.
          </p>
          <B2BButton
            type="button"
            className={botonPrimarioClase}
            disabled={analizando}
            onClick={() => {
              setConfirmarForzar(false);
              onAnalizar(true);
            }}
          >
            Sí, analizar de nuevo
          </B2BButton>
          <B2BButton type="button" className={botonSecundarioClase} onClick={() => setConfirmarForzar(false)}>
            Cancelar
          </B2BButton>
        </div>
      )}

      {!puedeAnalizar && motivoBloqueo && !upToDate && (
        <p className="text-caption leading-relaxed text-[var(--text-secondary)]">{motivoBloqueo}</p>
      )}

      {analizando && (
        <div className="space-y-2" role="status" aria-live="polite">
          <div className="h-1.5 w-full overflow-hidden bg-[var(--border-default)]">
            <div className="h-full w-1/3 animate-pulse bg-[var(--ink)]" />
          </div>
          <p className="font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
            Leyendo los documentos y verificando las citas · <Cronometro /> · puede tardar unos minutos; no cierres esta página.
          </p>
        </div>
      )}
    </B2BPanel>
  );
}
