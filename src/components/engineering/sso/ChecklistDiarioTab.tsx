"use client";

/**
 * Pestaña «Checklist diario» del módulo SSO: lista de verificación de seguridad
 * al inicio de la jornada. Registra y avisa; NO bloquea ningún flujo.
 * Marco de referencia: D.S. N° 44 (gestión preventiva). No reemplaza la matriz
 * IPER de la obra ni al prevencionista.
 */

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { B2BButton, B2BPanel, B2BBadge } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import {
  evaluarChecklistSeguridad,
  ITEMS_CHECKLIST_SEGURIDAD,
  type RespuestaChecklist,
  type RespuestasChecklist,
} from "@/lib/domain/obra/checklistSeguridad";
import {
  guardarChecklistSeguridad,
  leerChecklistSeguridad,
} from "@/lib/services/checklistSeguridadService";

const OPCIONES: { valor: RespuestaChecklist; etiqueta: string }[] = [
  { valor: "cumple", etiqueta: "Cumple" },
  { valor: "no_cumple", etiqueta: "No cumple" },
  { valor: "no_aplica", etiqueta: "No aplica" },
];

export default function ChecklistDiarioTab({
  proyectoId,
}: {
  proyectoId: string;
}) {
  const { user } = useAuth();
  const fecha = useMemo(() => fechaHoyChile(), []);
  const [respuestas, setRespuestas] = useState<RespuestasChecklist>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [sinGuardar, setSinGuardar] = useState(false);

  useEffect(() => {
    let vivo = true;
    leerChecklistSeguridad(proyectoId, fecha)
      .then((g) => {
        if (vivo && g) setRespuestas(g.respuestas);
      })
      .catch(() => {
        // Sin señal y sin copia en el equipo: se parte en blanco y se puede
        // llenar igual (al guardar se combina con lo que ya hubiera).
        if (typeof navigator !== "undefined" && !navigator.onLine) return;
        toast.error("No se pudo cargar el checklist de hoy.");
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [proyectoId, fecha]);

  const resultado = useMemo(
    () => evaluarChecklistSeguridad(respuestas),
    [respuestas],
  );

  const marcar = (id: string, respuesta: RespuestaChecklist) => {
    setRespuestas((p) => ({ ...p, [id]: { ...p[id], respuesta } }));
    setSinGuardar(true);
  };
  const anotar = (id: string, accion: string) => {
    setRespuestas((p) => ({ ...p, [id]: { ...p[id], accion } }));
    setSinGuardar(true);
  };

  const guardar = async () => {
    if (!user) return;
    setGuardando(true);
    try {
      const { hayAlerta, resultado } = await guardarChecklistSeguridad(
        proyectoId,
        fecha,
        respuestas,
        {
          uid: user.uid,
          nombre: user.displayName || user.email || "Usuario",
        },
      );
      setSinGuardar(false);
      if (resultado === "en_equipo")
        toast.info(
          hayAlerta
            ? "Checklist guardado en este equipo, con ítems que no cumplen. Se enviará al volver la señal."
            : "Checklist guardado en este equipo. Se enviará al volver la señal.",
        );
      else if (hayAlerta)
        toast.warning(
          "Checklist guardado con ítems que no cumplen. Cada uno dejó un evento pendiente de revisión.",
        );
      else toast.success("Checklist del día guardado.");
    } catch {
      toast.error("No se pudo guardar el checklist.");
    } finally {
      setGuardando(false);
    }
  };

  if (cargando)
    return (
      <p className="text-caption text-[var(--text-secondary)]">
        Cargando checklist…
      </p>
    );

  return (
    <div className="space-y-4">
      <B2BPanel>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-cuerpo font-bold text-[var(--text-primary)]">
              Checklist de inicio de jornada
            </h2>
            <p className="text-caption text-[var(--text-secondary)]">
              {fecha} · {resultado.cumplen}/{resultado.total} cumplen
            </p>
          </div>
          <B2BBadge
            tono={
              resultado.hayAlerta
                ? "alerta"
                : resultado.completo
                  ? "plan"
                  : "neutro"
            }
          >
            {resultado.resumen}
          </B2BBadge>
        </div>
        <p className="mt-4 flex gap-2 text-caption leading-relaxed text-[var(--text-secondary)]">
          <Info size={13} className="mt-2 shrink-0" aria-hidden />
          Lista de referencia según la gestión preventiva del D.S. N° 44.
          Registra y avisa; no detiene la obra ni envía notificaciones
          automáticas. Cada ítem que no cumple queda como evento pendiente de
          revisión. No reemplaza la matriz de riesgos de esta obra ni al
          prevencionista: ajusta los ítems con ellos (verificar).
        </p>
      </B2BPanel>

      <ul className="space-y-2">
        {ITEMS_CHECKLIST_SEGURIDAD.map((it) => {
          const r = respuestas[it.id];
          const falla = r?.respuesta === "no_cumple";
          return (
            <li key={it.id}>
              <B2BPanel relleno="compacto">
                <p className="mb-2 text-caption text-[var(--text-primary)]">
                  {it.texto}
                </p>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label={it.texto}
                >
                  {OPCIONES.map((o) => (
                    <B2BButton
                      key={o.valor}
                      tamano="sm"
                      variant={
                        r?.respuesta === o.valor
                          ? o.valor === "no_cumple"
                            ? "peligro"
                            : "primary"
                          : "outline"
                      }
                      aria-pressed={r?.respuesta === o.valor}
                      onClick={() => marcar(it.id, o.valor)}
                    >
                      {o.etiqueta}
                    </B2BButton>
                  ))}
                </div>
                {falla && (
                  <div className="mt-2">
                    <label className="flex items-center gap-2 text-caption font-bold text-[var(--status-error)]">
                      <AlertTriangle size={12} aria-hidden /> Acción correctiva
                    </label>
                    <input aria-label="Acción correctiva"
                      value={r?.accion ?? ""}
                      onChange={(e) => anotar(it.id, e.target.value)}
                      maxLength={300}
                      placeholder="Qué se hará y quién lo corrige"
                      className="mt-2 min-h-10 w-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 text-caption"
                    />
                  </div>
                )}
              </B2BPanel>
            </li>
          );
        })}
      </ul>

      {resultado.sinAccion.length > 0 && (
        <p className="text-caption text-[var(--status-warning)]">
          Falta anotar la acción correctiva de {resultado.sinAccion.length}{" "}
          ítem(s) que no cumple(n).
        </p>
      )}

      <div className="flex items-center gap-4">
        <B2BButton
          tamano="lg"
          icon={CheckCircle2}
          cargando={guardando}
          onClick={guardar}
          disabled={
            !sinGuardar &&
            resultado.sinResponder.length === ITEMS_CHECKLIST_SEGURIDAD.length
          }
        >
          Guardar checklist
        </B2BButton>
        {sinGuardar && (
          <span className="text-caption text-[var(--text-secondary)]">
            Cambios sin guardar
          </span>
        )}
      </div>
    </div>
  );
}
