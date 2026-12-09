"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { empresaRepository } from "@/lib/repositories/EmpresaRepository";
import {
  ShieldAlert,
  FileText,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { diasHastaFecha } from "@/lib/utils/fechaChile";

interface AlertaDoc {
  id: string;
  nombre: string;
  tipo: string;
  dias: number;
}

export function EmpresaCompliancePanel() {
  const { sesion, isAnonymous, loading: authLoading } = useAuth();
  const [kpis, setKpis] = useState({ sucursales: 0, documentos: 0, auditoriasCriticas: 0 });
  const [alertasDocs, setAlertasDocs] = useState<AlertaDoc[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  // Antes un error de carga dejaba los contadores en 0 y el panel decía
  // "Documentos legales al día": un fallo de permisos parecía cumplimiento.
  const [error, setError] = useState(false);

  const orgId = sesion?.organizationId;
  const claveCarga = !authLoading && !isAnonymous && orgId ? orgId : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;

    Promise.all([
      organizacionRepository.listSucursales(claveCarga),
      organizacionRepository.listDocumentos(claveCarga),
      empresaRepository.listAuditoriasInternas(claveCarga)
    ])
      .then(([sucursales, documentos, auditorias]) => {
        if (cancelado) return;
        setError(false);
        // Calcular KPIs
        const auditoriasCriticas = (auditorias as Array<{ resultado?: string }>).filter(
          (a) => a.resultado === "No Conforme" || a.resultado === "Crítico",
        ).length;
        setKpis({
          sucursales: sucursales.length,
          documentos: documentos.length,
          auditoriasCriticas,
        });

        // Buscar documentos por vencer o vencidos (fechaVencimiento existe y es pronto)
        // `diasHastaFecha` lee YYYY-MM-DD como fecha local (new Date("2026-09-30")
        // es UTC y daba un día menos en Chile).
        const alertas = (documentos as Array<{ id: string; nombre?: string; tipo?: string; fechaVencimiento?: string }>)
          .map((d) => ({
            id: d.id,
            nombre: d.nombre ?? "(sin nombre)",
            tipo: d.tipo ?? "",
            dias: diasHastaFecha(d.fechaVencimiento),
          }))
          .filter((a): a is AlertaDoc => a.dias !== null && a.dias <= 30) // Avisar con 30 días
          .sort((a, b) => a.dias - b.dias)
          .slice(0, 4);

        setAlertasDocs(alertas);
      })
      .catch((err) => {
        console.error("EmpresaCompliancePanel:", err);
        if (!cancelado) setError(true);
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  return (
    <div className="@container flex flex-col h-full w-full bg-[var(--bg-surface)]">
      {/* Cabecera */}
      <div className="p-4 md:p-6 border-b border-[var(--text-primary)] flex items-center gap-4 bg-[var(--bg-elevated)]">
        <div className="w-10 h-10 shrink-0 border border-[var(--text-primary)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] flex items-center justify-center text-[var(--status-error)]">
          <ShieldAlert size={20} strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <h2 className="break-words text-sm font-mono font-black text-[var(--text-primary)] uppercase tracking-widest">
            Compliance & Auditoría
          </h2>
          <p className="text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">
            Monitor en Tiempo Real
          </p>
        </div>
      </div>

      <div className="p-4 md:p-6 flex flex-col gap-6 overflow-y-auto flex-1 bg-[var(--bg-surface)]">
        {/* KPIs rápidos */}
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-4">
          <div className="min-w-0 flex flex-col gap-2 p-4 border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
            <div className="flex items-center gap-2 text-[var(--status-info)]">
              <MapPin size={14} />
              <span className="text-[10px] font-mono font-black uppercase tracking-widest">
                Sucursales
              </span>
            </div>
            <span className="text-2xl font-mono font-black text-[var(--text-primary)] leading-none">
              {loading || error ? "--" : kpis.sucursales}
            </span>
          </div>
          <div className="min-w-0 flex flex-col gap-2 p-4 border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
            <div className="flex items-center gap-2 text-[var(--status-success)]">
              <FileText size={14} />
              <span className="text-[10px] font-mono font-black uppercase tracking-widest">
                Docs Legales
              </span>
            </div>
            <span className="text-2xl font-mono font-black text-[var(--text-primary)] leading-none">
              {loading || error ? "--" : kpis.documentos}
            </span>
          </div>
          <div className="min-w-0 flex flex-col gap-2 p-4 border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
            <div className="flex items-center gap-2 text-[var(--status-error)]">
              <AlertTriangle size={14} />
              <span className="text-[10px] font-mono font-black uppercase tracking-widest">
                Alertas Audit
              </span>
            </div>
            <span className="text-2xl font-mono font-black text-[var(--text-primary)] leading-none">
              {loading || error ? "--" : kpis.auditoriasCriticas}
            </span>
          </div>
        </div>

        {/* Lista de alertas */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--text-primary)]">
            <span className="w-2 h-2 bg-[var(--status-warning)]" />
            <h3 className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest">
              Vencimientos Documentales
            </h3>
          </div>

          {loading && (
            <div className="text-[10px] font-mono font-bold text-[var(--text-muted)] text-center py-4 uppercase">
              Cargando registros...
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="text-center py-6 px-4 border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]"
            >
              <p className="text-xs font-mono font-bold text-[var(--status-error)] uppercase tracking-widest">
                No se pudo cargar el estado de cumplimiento
              </p>
              <p className="text-[10px] font-mono text-[var(--text-secondary)] mt-2">
                Recarga la página. Si persiste, revisa tus permisos en la organización.
              </p>
            </div>
          )}

          {!loading && !error && alertasDocs.length === 0 && (
            <div className="text-center py-8 border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
              <div className="w-12 h-12 border border-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] flex items-center justify-center mx-auto mb-4 text-[var(--status-success)]">
                <CheckCircle2 size={24} />
              </div>
              <p className="text-xs font-mono font-bold text-[var(--status-success)] uppercase tracking-widest">
                Documentos legales al día
              </p>
            </div>
          )}

          {!loading &&
            alertasDocs.map((a) => {
              const vencida = a.dias < 0;
              const urgente = a.dias >= 0 && a.dias <= 15;
              return (
                <Link
                  key={a.id}
                  href="/dashboard/empresa/documentos"
                  className="group flex gap-4 p-4 border border-[var(--text-primary)] hover:bg-[var(--text-primary)] transition-colors duration-300"
                >
                  <div className="shrink-0 mt-0.5">
                    <AlertTriangle
                      size={16}
                      className={
                        vencida
                          ? "text-[var(--status-error)]"
                          : urgente
                            ? "text-[var(--status-warning)]"
                            : "text-[var(--text-muted)] group-hover:text-[var(--text-muted)]"
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <p className="text-xs font-mono font-bold text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] truncate">
                      {a.nombre}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono font-black px-2 py-0.5 border border-[var(--text-primary)] group-hover:border-[var(--bg-surface)] text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] uppercase tracking-widest">
                        {a.tipo}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-black uppercase tracking-widest ${
                          vencida
                            ? "text-[var(--status-error)]"
                            : urgente
                              ? "text-[var(--status-warning)]"
                              : "text-[var(--text-muted)] group-hover:text-[var(--text-muted)]"
                        }`}
                      >
                        {vencida
                          ? `Vencido hace ${Math.abs(a.dias)}d`
                          : a.dias === 0
                            ? "Vence Hoy"
                            : `Vence en ${a.dias}d`}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex items-center">
                    <ArrowRight size={16} className="text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] transition-colors" />
                  </div>
                </Link>
              );
            })}
        </div>

        {/* Acceso rápido */}
        <div className="mt-auto pt-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[var(--text-primary)] mb-4">
            <span className="w-2 h-2 bg-[var(--border-strong)]" />
            <h3 className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest">
              Accesos de Control
            </h3>
          </div>
          <div className="flex flex-col gap-3">
            {[
              {
                label: "Auditoría Interna",
                href: "/dashboard/empresa/auditoria",
                desc: "ISO 9001 y revisiones",
              },
              {
                label: "Directorio y Actas",
                href: "/dashboard/empresa/directorio",
                desc: "Registro corporativo",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between gap-3 p-4 border border-[var(--text-primary)] hover:bg-[var(--text-primary)] group transition-colors duration-300"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-xs font-mono font-bold text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] uppercase tracking-widest">
                    {item.label}
                  </p>
                  <p className="text-[10px] font-mono text-[var(--text-muted)] group-hover:text-[var(--text-muted)] uppercase tracking-widest">
                    {item.desc}
                  </p>
                </div>
                <ArrowRight
                  size={16}
                  className="shrink-0 text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] transition-colors"
                />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
