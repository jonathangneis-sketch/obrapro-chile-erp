"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import type { CitaSegmento, MotivoCitaSegmento } from "@/lib/domain/asistentes/reuniones/tipos";
import { Etiqueta } from "./ui";

const MOTIVO: Record<MotivoCitaSegmento, string> = {
  vacia: "La cita está vacía.",
  trivial: "La cita es demasiado corta para verificarla (menos de 4 palabras).",
  documento_inexistente: "No hay transcripción contra la que verificar.",
  pagina_inexistente: "Ese segmento no existe en la transcripción.",
  no_aparece: "El extracto no aparece en ese segmento de la transcripción.",
  otra_pagina: "El extracto existe, pero en otro segmento.",
  negacion_omitida: "El extracto omite una negación que aparece justo antes en la transcripción.",
};

/**
 * Marca de verificación de una cita. «No verificada» NUNCA se oculta: el
 * servidor no encontró el extracto en el segmento y la persona debe revisarlo.
 */
export function CitaBadge({
  cita,
  onVerSegmento,
}: {
  cita: CitaSegmento | null;
  onVerSegmento?: (n: number) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  if (!cita) {
    return <Etiqueta>Sin cita · agregado a mano</Etiqueta>;
  }
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={cita.verificada ? "ok" : "alerta"}>{cita.verificada ? "Verificada" : "No verificada"}</Etiqueta>
        <B2BButton
          type="button"
          variant="ghost"
          onClick={() => setAbierta((v) => !v)}
          aria-expanded={abierta}
          className="min-h-11 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
        >
          {abierta ? "Ocultar cita" : "Ver cita"}
        </B2BButton>
        {onVerSegmento ? (
          <B2BButton
            type="button"
            variant="ghost"
            onClick={() => onVerSegmento(cita.segmento)}
            className="min-h-11 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
          >
            Segmento {cita.segmento}
          </B2BButton>
        ) : (
          <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Segmento {cita.segmento}</span>
        )}
      </div>
      {abierta ? (
        <div className="mt-2 space-y-2 border-l-2 border-[var(--border-default)] pl-3 text-caption leading-relaxed">
          <p className="text-[var(--text-primary)]">«{cita.cita}»</p>
          {!cita.verificada && cita.motivo ? (
            <p className="text-[var(--status-error)]">
              {MOTIVO[cita.motivo]}
              {cita.motivo === "otra_pagina" && cita.segmentoEncontrado ? ` Aparece en el segmento ${cita.segmentoEncontrado}.` : ""}
            </p>
          ) : null}
          {cita.extracto ? <p className="text-[var(--text-secondary)]">Texto real del segmento: {cita.extracto}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
