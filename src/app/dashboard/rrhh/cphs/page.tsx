"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React, { useEffect, useState } from "react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Users, AlertTriangle, FileText } from "lucide-react";
import { CPHSRepo } from "@/lib/repositories/CPHSRepo";
import { CPHSRegistro } from "@/types/rrhh/compliance";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { TimestampLike } from "@/lib/utils/firestoreTimestamp";
import { B2BPanel } from "@/components/b2b/B2BPanel";

export default function CPHSDashboard() {
  const { sesion } = useAuth();
  const [comites, setComites] = useState<CPHSRegistro[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);

  const orgId = sesion?.organizationId ?? null;
  const loading = orgId !== null && cargadoPara !== orgId;

  useEffect(() => {
    // ⚠️ CORREGIDO 2026-08-13: la organización estaba HARDCODEADA como "org_1".
    //
    // El módulo consultaba siempre los comités de una organización ficticia, así
    // que para cualquier empresa real aparecía vacío — el Comité Paritario es
    // obligatorio por Ley 16.744 sobre 25 trabajadores, y el módulo simplemente
    // no funcionaba para ningún cliente. Además, si algún día existiera una
    // organización llamada "org_1", esto habría filtrado sus datos a todos.
    if (!orgId) return;
    let cancelado = false;

    async function loadComites() {
      try {
        const data = await CPHSRepo.getCPHSActivos(orgId!);
        if (!cancelado) setComites(data);
      } catch {
        if (!cancelado) toast.error("Error al cargar Comités Paritarios");
      } finally {
        if (!cancelado) setCargadoPara(orgId);
      }
    }
    void loadComites();
    return () => {
      cancelado = true;
    };
  }, [orgId]);

  const calculateDaysRemaining = (fechaCurso?: TimestampLike) => {
    if (!fechaCurso) return 0;
    const diasDesdeCurso = Math.ceil(
      (new Date().getTime() - fechaCurso.toDate().getTime()) /
        (1000 * 60 * 60 * 24),
    );
    return 365 * 2 - diasDesdeCurso; // 2 años
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Recursos humanos"
        icono={Users}
        titulo="Comité Paritario (CPHS)"
        descripcion="Gestión de integrantes, cursos y actas mensuales"
      />

      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-40 bg-[var(--bg-base)] rounded-2xl w-full"></div>
        </div>
      ) : comites.length === 0 ? (
        <div className="text-center py-12 bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
          <Users size={48} className="text-[var(--text-muted)] mx-auto mb-4" />
          <h3 className="text-titulo font-bold text-[var(--text-secondary)]">
            No hay comités registrados
          </h3>
          <p className="text-cuerpo text-[var(--text-muted)]">
            Las empresas con más de 25 trabajadores en una faena deben
            constituir un CPHS (Ley 16.744 Art. 66; el reglamento DS 54 fue reemplazado por el DS 44/2024).
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {comites.map((cphs) => (
            <B2BPanel
              key={cphs.id}
              relleno="normal"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 shrink-0 bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] rounded-xl flex items-center justify-center">
                    <Users className="text-[var(--status-info)]" size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-titulo font-bold text-[var(--text-primary)] break-all">
                      CPHS Proyecto {cphs.proyectoId}
                    </h2>
                    <p className="text-caption text-[var(--text-muted)]">
                      Constituido el{" "}
                      {cphs.fechaConstitucion?.toDate
                        ? formatFechaConOpciones(
                            cphs.fechaConstitucion.toDate(),
                          )
                        : "N/A"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-4 py-1 bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] font-bold text-caption rounded-full">
                    Activo
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-cuerpo font-bold text-[var(--text-secondary)] mb-4 flex items-center gap-2">
                    Miembros y Cursos 16h
                  </h3>
                  <div className="space-y-4">
                    {cphs.miembros.map((miembro) => {
                      const diasRestantes = calculateDaysRemaining(
                        miembro.cursoPrevencion?.fechaCurso,
                      );
                      let semaforo = "bg-[var(--status-success)]";
                      if (!miembro.cursoPrevencion?.realizado)
                        semaforo = "bg-[var(--status-error)]";
                      else if (diasRestantes <= 30)
                        semaforo = "bg-[var(--status-warning)]";

                      return (
                        <div
                          key={miembro.id}
                          className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                        >
                          <div className="min-w-0 break-words">
                            <p className="text-cuerpo font-bold text-[var(--text-primary)]">
                              {miembro.nombre}
                            </p>
                            <p className="text-caption text-[var(--text-muted)] uppercase">
                              {miembro.rol} - {miembro.tipo}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="text-caption text-[var(--text-muted)]">
                                Curso 16h
                              </p>
                              {miembro.cursoPrevencion?.realizado ? (
                                <p className="text-caption font-bold text-[var(--text-secondary)]">
                                  {diasRestantes} días
                                </p>
                              ) : (
                                <p className="text-caption font-bold text-[var(--status-error)]">
                                  Faltante
                                </p>
                              )}
                            </div>
                            <div
                              className={`w-2 h-2 rounded-full ${semaforo}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-cuerpo font-bold text-[var(--text-secondary)] flex items-center gap-2">
                      <FileText
                        size={16}
                        className="text-[var(--text-muted)]"
                      />
                      Actas Mensuales
                    </h3>
                  </div>
                  <div className="bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-subtle)] p-8 text-center flex flex-col items-center justify-center h-[calc(100%-2rem)]">
                    <AlertTriangle
                      size={32}
                      className="text-[var(--status-warning)] mb-2"
                    />
                    <p className="text-cuerpo font-bold text-[var(--text-secondary)]">
                      Acta de{" "}
                      {new Date().toLocaleString("es-CL", { month: "long" })}{" "}
                      pendiente
                    </p>
                    <p className="text-caption text-[var(--text-muted)] mb-4">
                      El documento debe ser firmado y enviado a la mutual.
                    </p>
                    {/* Sin onClick y sin historial que mostrar: no hay colección de
                        actas. Se declara en vez de fingir un enlace. */}
                    <span className="text-caption font-bold text-[var(--text-muted)]">
                      Historial de actas: sin registro
                    </span>
                  </div>
                </div>
              </div>
            </B2BPanel>
          ))}
        </div>
      )}
    </div>
  );
}
