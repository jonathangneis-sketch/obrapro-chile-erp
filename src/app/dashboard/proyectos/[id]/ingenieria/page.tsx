"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Crown, TrendingUp } from "lucide-react";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import ProyectosResultadosAntiguos from "@/components/engineering/ProyectosResultadosAntiguos";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  IngenieriaRepository,
  type DisciplinaIngenieria,
  type ModuloIngenieriaMetadata,
} from "@/lib/repositories/IngenieriaRepository";
import { ModuleCard } from "./components/ModuleCard";
import { GROUPS, MODULES } from "./components/modulos";

export default function IngenieriaHubPage() {
  const params = useParams();
  const id = params?.id as string;
  const { sesion } = useAuth();
  const { plan, isPro, planConocido } = useSubscription();
  const { proyecto } = useProyectoActivo();

  const [metadata, setMetadata] = useState<
    Partial<Record<DisciplinaIngenieria, ModuloIngenieriaMetadata>>
  >({});

  useEffect(() => {
    if (!sesion?.organizationId || !id) return;
    IngenieriaRepository.getMetadataProyecto(sesion.organizationId, id)
      .then(setMetadata)
      .catch(console.error);
  }, [sesion?.organizationId, id]);

  const totalCalculados = Object.values(metadata).filter(
    (m) => m && (m.estado === "calculado" || m.estado === "aprobado"),
  ).length;

  const totalEnProgreso = Object.values(metadata).filter(
    (m) => m && m.estado === "en_progreso",
  ).length;

  const progressPct = Math.round((totalCalculados / MODULES.length) * 100);

  return (
    <div className="mx-auto w-full max-w-7xl p-4 pb-20 @md:p-6 @3xl:p-8">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mb-8"
      >
        <BackLink
          href={`/dashboard/proyectos/${id}`}
          label="Volver al Proyecto"
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-12"
      >
        <EncabezadoPagina
          seccion="Obra"
          titulo="Ingeniería y especialidades"
          descripcion={`${proyecto?.nombre ? `${proyecto.nombre}. ` : ""}Centro de cálculo y normativa técnica. Gestión de memorias y especificaciones por especialidad.`}
          acciones={
            <div className="flex items-center gap-1.5 border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] px-3 py-1">
              <Crown size={10} className="text-[var(--primary)]" aria-hidden />
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--primary)]">
                Plan {!planConocido ? "—" : isPro ? "PRO" : plan.toUpperCase()}
              </span>
            </div>
          }
        />

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-5xl font-bold leading-none text-[var(--text-primary)]">
                {String(totalCalculados).padStart(2, "0")}
              </span>
              <span className="font-mono text-xl text-[var(--text-muted)]">
                / {String(MODULES.length).padStart(2, "0")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="h-2 w-2 bg-[var(--status-success)]" />
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  {totalCalculados} Ok
                </span>
              </div>
              {totalEnProgreso > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="h-2 w-2 bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]" />
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    {totalEnProgreso} Pendiente
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="h-2 w-64 max-w-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-base)]">
            <motion.div
              className="h-full bg-[var(--primary)]"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
            />
          </div>
        </div>
      </motion.div>

      <ProyectosResultadosAntiguos />

      <div className="flex flex-col gap-12">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupCompleted = groupModules.filter((m) => {
            const e = metadata[m.disciplina]?.estado;
            return e === "calculado" || e === "aprobado";
          }).length;

          return (
            <motion.div
              key={group.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: gIdx * 0.1 + 0.2, duration: 0.3 }}
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="bg-[var(--text-primary)] px-2 py-1 font-mono text-[10px] font-bold text-[var(--bg-surface)]">
                    0{gIdx + 1}
                  </span>
                  <div>
                    <h2 className="font-mono text-[13px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
                      {group.label}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[var(--text-muted)]">
                  <TrendingUp size={12} aria-hidden />
                  {String(groupCompleted).padStart(2, "0")}/
                  {String(groupModules.length).padStart(2, "0")}
                </div>
              </div>

              <div
                className={`grid gap-4 ${
                  groupModules.length === 4
                    ? "grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4"
                    : groupModules.length === 3
                      ? "grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3"
                      : "grid-cols-1 @xl:grid-cols-2"
                }`}
              >
                {groupModules.map((m, idx) => (
                  <ModuleCard
                    key={m.disciplina}
                    mod={m}
                    meta={metadata[m.disciplina]}
                    proyectoId={id}
                    idx={idx}
                    sheet={MODULES.indexOf(m) + 1}
                  />
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
