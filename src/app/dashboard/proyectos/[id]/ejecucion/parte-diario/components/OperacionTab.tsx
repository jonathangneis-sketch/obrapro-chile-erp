"use client";

import React from "react";
import { useParteDiarioStore } from "../store";
import { CharlaDelDia } from "./CharlaDelDia";

const campos = [
  {
    key: "actividades",
    label: "Actividades ejecutadas",
    hint: "Qué se ejecutó durante la jornada.",
  },
  {
    key: "frentes",
    label: "Frentes de trabajo",
    hint: "Ubicación o sector de la obra.",
  },
  {
    key: "restricciones",
    label: "Restricciones e interferencias",
    hint: "Dato operativo; no se copia automáticamente al lookahead.",
  },
  {
    key: "maquinaria",
    label: "Maquinaria y equipos",
    hint: "Equipo, horas de operación, espera y motivo.",
  },
  {
    key: "materiales",
    label: "Materiales recibidos",
    hint: "Guía de despacho, proveedor y OC asociada, si consta.",
  },
  {
    key: "subcontratos",
    label: "Subcontratos y especialidades",
    hint: "Empresa, especialidad y dotación informada.",
  },
  {
    key: "charlaSeguridad",
    label: "Charla de seguridad",
    hint: "Tema y registro de asistentes.",
  },
  {
    key: "incidentes",
    label: "Incidentes y casi incidentes",
    hint: "Describe solo hechos operativos; evita datos de salud.",
  },
  {
    key: "visitasInstrucciones",
    label: "Visitas e instrucciones",
    hint: "ITO, mandante, DOM/SEC; nombre, hora y resumen.",
  },
  {
    key: "observaciones",
    label: "Observaciones generales",
    hint: "Información complementaria de la jornada.",
  },
] as const;

export function OperacionTab({
  proyectoId,
  fecha,
  cerrado,
}: {
  proyectoId: string;
  fecha: string;
  cerrado: boolean;
}) {
  const { operativo, actualizarOperativo } = useParteDiarioStore();
  const input =
    "w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]";
  return (
    <div className="space-y-5">
      <CharlaDelDia proyectoId={proyectoId} fecha={fecha} cerrado={cerrado} />
      <fieldset disabled={cerrado} className="m-0 min-w-0 space-y-5 border-0 p-0">
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
          Jornada, clima y paralizaciones
        </h2>
        <div className="grid gap-3 @md:grid-cols-2">
          {(
            [
              ["horaInicio", "Hora de inicio", "time"],
              ["horaTermino", "Hora de término", "time"],
              ["condicionManana", "Condición en la mañana", "text"],
              ["condicionTarde", "Condición en la tarde", "text"],
              ["horasPerdidas", "Horas perdidas por paralización", "number"],
              ["causaParalizacion", "Causa de la paralización", "text"],
            ] as const
          ).map(([key, label, type]) => (
            <label key={key} className="text-xs text-[var(--text-secondary)]">
              {label}
              <input
                className={`${input} mt-1`}
                type={type}
                min={type === "number" ? 0 : undefined}
                step={type === "number" ? 0.25 : undefined}
                value={operativo[key]}
                onChange={(e) => actualizarOperativo(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      </section>
      <div className="grid gap-3 @lg:grid-cols-2">
        {campos.map(({ key, label, hint }) => (
          <label
            key={key}
            className="block rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-xs font-bold text-[var(--text-primary)]"
          >
            {label}
            <span className="mt-1 block font-normal text-[var(--text-muted)]">
              {hint}
            </span>
            <textarea
              className={`${input} mt-3 min-h-24 resize-y font-normal`}
              value={operativo[key] ?? ""}
              onChange={(e) => actualizarOperativo(key, e.target.value)}
            />
          </label>
        ))}
      </div>
      </fieldset>
    </div>
  );
}
