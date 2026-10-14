"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { B2BBadge, B2BButton } from "@/components/b2b";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import { MAX_CHARS_PUNTO, MAX_CHARS_RESUMEN, MAX_PUNTOS_ATENCION, type MotivoIaNoUsada, type ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";
import { Aviso, BOTON, CAMPO, Etiquetado, ETIQUETA_ESTADO, fechaHoraCL } from "./ui";

const POR_QUE_PLANTILLA: Record<MotivoIaNoUsada, string> = {
  no_solicitada: "El texto se armó automáticamente con las cifras calculadas.",
  cuota_agotada: "El texto se armó automáticamente con las cifras porque se agotó la cuota mensual de consultas del asistente.",
  plan_sin_ia: "El texto se armó automáticamente con las cifras porque el plan de la organización no incluye el asistente redactor.",
  ia_no_disponible: "El texto se armó automáticamente con las cifras porque el asistente redactor no estuvo disponible.",
  numeros_no_verificados:
    "El asistente propuso un texto con cifras que el sistema no había calculado; se descartó y se usó el texto automático.",
};

/**
 * Edición del resumen narrativo. Las cifras del reporte no se editan (son el
 * snapshot calculado por el sistema); solo el texto y los puntos de atención.
 */
export function ResumenEditor({
  doc,
  ocupado,
  onGuardar,
}: {
  doc: ReporteSemanalDoc;
  ocupado: boolean;
  onGuardar: (cambio: { resumenTexto: string; puntosAtencion: string[] }) => Promise<boolean>;
}) {
  const r = doc.resumen;
  const [texto, setTexto] = useState(r.texto);
  const [puntosTxt, setPuntosTxt] = useState(r.puntosAtencion.join("\n"));
  const emitido = doc.estado === "emitido";

  const puntos = puntosTxt.split("\n").map((p) => p.trim()).filter(Boolean);
  const cambio = texto.trim() !== r.texto || puntos.join("\n") !== r.puntosAtencion.join("\n");
  const error =
    texto.trim().length === 0
      ? "El resumen no puede quedar vacío."
      : texto.length > MAX_CHARS_RESUMEN
        ? `El resumen supera los ${MAX_CHARS_RESUMEN} caracteres.`
        : puntos.length > MAX_PUNTOS_ATENCION
          ? `Máximo ${MAX_PUNTOS_ATENCION} puntos de atención.`
          : puntos.some((p) => p.length > MAX_CHARS_PUNTO)
            ? `Cada punto admite hasta ${MAX_CHARS_PUNTO} caracteres.`
            : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <B2BBadge tono="neutro">{ETIQUETA_ESTADO[doc.estado]}</B2BBadge>
        <B2BBadge tono="neutro">{r.origen === "ia" ? "Redactado con ayuda de IA" : "Texto automático"}</B2BBadge>
        {r.editado ? <B2BBadge tono="neutro">Editado {fechaHoraCL(r.editadoEn)}</B2BBadge> : null}
      </div>

      {r.origen === "ia" ? <Aviso>{AVISO_IA} Las cifras las calculó el sistema; el texto solo las describe.</Aviso> : null}
      {r.origen === "plantilla" && r.iaNoUsada && r.iaNoUsada.motivo !== "no_solicitada" ? <Aviso>{POR_QUE_PLANTILLA[r.iaNoUsada.motivo]}</Aviso> : null}
      {doc.estado === "revisado" ? <Aviso>Si editas un reporte revisado, vuelve a borrador y hay que revisarlo de nuevo.</Aviso> : null}

      <Etiquetado etiqueta="Resumen de la semana" htmlFor="rs-resumen" ayuda={`${texto.length} de ${MAX_CHARS_RESUMEN} caracteres.`}>
        <textarea
          id="rs-resumen"
          className={CAMPO}
          rows={8}
          value={texto}
          readOnly={emitido}
          maxLength={MAX_CHARS_RESUMEN + 200}
          onChange={(e) => setTexto(e.target.value)}
        />
      </Etiquetado>

      <Etiquetado etiqueta="Puntos de atención" htmlFor="rs-puntos" ayuda={`Uno por línea, hasta ${MAX_PUNTOS_ATENCION}.`}>
        <textarea id="rs-puntos" className={CAMPO} rows={5} value={puntosTxt} readOnly={emitido} onChange={(e) => setPuntosTxt(e.target.value)} />
      </Etiquetado>

      {error && cambio ? <Aviso tono="alerta">{error}</Aviso> : null}

      {emitido ? (
        <p className="text-[12.5px] text-[var(--text-secondary)]">Reporte emitido: el texto ya no se puede modificar.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <B2BButton
            className={BOTON}
            icon={Save}
            disabled={ocupado || !cambio || error !== null}
            onClick={async () => {
              await onGuardar({ resumenTexto: texto.trim(), puntosAtencion: puntos });
            }}
          >
            Guardar cambios
          </B2BButton>
          {cambio ? (
            <B2BButton
              variant="ghost"
              className={BOTON}
              disabled={ocupado}
              onClick={() => {
                setTexto(r.texto);
                setPuntosTxt(r.puntosAtencion.join("\n"));
              }}
            >
              Descartar
            </B2BButton>
          ) : null}
        </div>
      )}
    </div>
  );
}
