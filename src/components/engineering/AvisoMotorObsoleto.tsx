"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import type { HerramientaId } from "@/lib/services/estadoHerramientaService";
import { motorObsolescenciaService } from "@/lib/services/motorObsolescenciaService";
import {
  resolverEstadoMotorGuardado,
  type MetaMotorGuardado,
} from "@/lib/domain/engineering/motorVersiones";

export default function AvisoMotorObsoleto({
  projectId,
  herramienta,
  metadata,
  correccion,
}: {
  projectId?: string | null;
  herramienta: HerramientaId;
  metadata: MetaMotorGuardado | null;
  correccion: string;
}) {
  const estado = resolverEstadoMotorGuardado(metadata);
  const [cargando, setCargando] = useState(true);
  const [descartado, setDescartado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    if (!projectId || estado === "sin_resultado") {
      setCargando(false);
      return () => {
        vigente = false;
      };
    }
    setCargando(true);
    motorObsolescenciaService
      .avisoDescartado(projectId, herramienta)
      .then((resultado) => {
        if (vigente) setDescartado(resultado);
      })
      .catch(() => {
        if (vigente) setDescartado(false);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [projectId, herramienta, estado]);

  if (!projectId || estado === "sin_resultado" || cargando || descartado) {
    return null;
  }

  const esAfectado = estado === "afectado";
  const descartar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await motorObsolescenciaService.descartarAviso(projectId, herramienta);
      setDescartado(true);
    } catch {
      setError(
        "No se pudo registrar quién y cuándo descartó este aviso. Inténtalo de nuevo.",
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <B2BPanel relleno="normal" marcas role="alert" className="mb-4 flex flex-col gap-4">
      <div className="flex items-start gap-4">
        <AlertTriangle
          size={18}
          aria-hidden
          className="mt-2 shrink-0"
          style={{ color: "var(--status-warning)" }}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <strong
              className="text-caption"
              style={{ color: "var(--text-primary)" }}
            >
              {esAfectado
                ? "Resultado de motor anterior a 0.28.0"
                : "Versión del motor por verificar"}
            </strong>
            <B2BBadge tono="alerta">
              {esAfectado ? "Recalcular" : "Verificar"}
            </B2BBadge>
          </div>
          <p
            className="text-caption leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {esAfectado
              ? `${correccion} El resultado guardado puede estar desactualizado. Recalcula y reemite la memoria antes de usarla.`
              : "Este estado no tiene un sello de versión reconocible. Verifica la fecha y el origen del resultado; recalcula y reemite si no puedes confirmarlo."}
          </p>
          <p className="text-caption" style={{ color: "var(--text-muted)" }}>
            Motor: {metadata?.versionMotor ?? "sin sello"} · Guardado:{" "}
            {metadata?.actualizadoEn ?? "fecha no disponible"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={descartar}
          disabled={guardando}
          className="min-h-10 border border-[var(--border-default)] px-4 text-caption font-semibold disabled:opacity-50"
          style={{ color: "var(--text-primary)" }}
        >
          {guardando ? "Registrando…" : "Descartar aviso"}
        </button>
        {error && (
          <p
            role="status"
            className="text-caption"
            style={{ color: "var(--status-warning)" }}
          >
            {error}
          </p>
        )}
      </div>
    </B2BPanel>
  );
}
