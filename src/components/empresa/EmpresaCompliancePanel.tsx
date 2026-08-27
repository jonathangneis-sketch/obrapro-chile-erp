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

function diasHasta(fechaISO: string): number {
  if (!fechaISO) return 999;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaISO);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

export function EmpresaCompliancePanel() {
  const { sesion, isAnonymous, loading: authLoading } = useAuth();
  const [kpis, setKpis] = useState({ sucursales: 0, documentos: 0, auditoriasCriticas: 0 });
  const [alertasDocs, setAlertasDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || isAnonymous || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    const orgId = sesion.organizationId;

    Promise.all([
      organizacionRepository.listSucursales(orgId),
      organizacionRepository.listDocumentos(orgId),
      empresaRepository.listAuditoriasInternas(orgId)
    ])
      .then(([sucursales, documentos, auditorias]) => {
        // Calcular KPIs
        const auditoriasCriticas = auditorias.filter((a: any) => a.resultado === "No Conforme" || a.resultado === "Crítico").length;
        setKpis({
          sucursales: sucursales.length,
          documentos: documentos.length,
          auditoriasCriticas,
        });

        // Buscar documentos por vencer o vencidos (fechaVencimiento existe y es pronto)
        const alertas = documentos
          .filter((d: any) => d.fechaVencimiento)
          .map((d: any) => ({
            id: d.id,
            nombre: d.nombre,
            tipo: d.tipo,
            dias: diasHasta(d.fechaVencimiento),
          }))
          .filter((a) => a.dias <= 30) // Avisar con 30 días
          .sort((a, b) => a.dias - b.dias)
          .slice(0, 4);

        setAlertasDocs(alertas);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sesion?.organizationId, authLoading, isAnonymous]);

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-zinc-900">
      {/* Cabecera */}
      <div className="p-5 border-b border-black/[0.05] dark:border-white/[0.05] flex items-center gap-3 bg-zinc-50 dark:bg-zinc-900/50">
        <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400">
          <ShieldAlert size={16} strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-[15px] font-black text-zinc-800 dark:text-zinc-100 tracking-tight">
            Compliance & Auditoría
          </h2>
          <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
            Monitor en Tiempo Real
          </p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-6 overflow-y-auto flex-1">
        {/* KPIs rápidos */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-500/10">
            <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
              <MapPin size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Sucursales
              </span>
            </div>
            <span className="text-[14px] font-black text-blue-700 dark:text-blue-300 leading-tight">
              {loading ? "--" : kpis.sucursales}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-500/10">
            <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <FileText size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Docs Legales
              </span>
            </div>
            <span className="text-[14px] font-black text-emerald-700 dark:text-emerald-300 leading-tight">
              {loading ? "--" : kpis.documentos}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-500/10">
            <div className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Alertas Audit
              </span>
            </div>
            <span className="text-[14px] font-black text-rose-700 dark:text-rose-300 leading-tight">
              {loading ? "--" : kpis.auditoriasCriticas}
            </span>
          </div>
        </div>

        {/* Lista de alertas */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05]">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Vencimientos Documentales
            </h3>
          </div>

          {loading && (
            <div className="text-[12px] text-zinc-400 text-center py-4">
              Cargando registros...
            </div>
          )}

          {!loading && alertasDocs.length === 0 && (
            <div className="text-center py-6">
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 size={18} className="text-emerald-500" />
              </div>
              <p className="text-[12px] font-semibold text-zinc-500 dark:text-zinc-400">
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
                  className="group flex gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors border border-transparent hover:border-black/[0.03] dark:hover:border-white/[0.03]"
                >
                  <div className="mt-0.5 shrink-0">
                    <AlertTriangle
                      size={15}
                      className={
                        vencida
                          ? "text-red-500"
                          : urgente
                            ? "text-amber-500"
                            : "text-zinc-400"
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold text-zinc-700 dark:text-zinc-300 truncate">
                      {a.nombre}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-zinc-500/10 text-zinc-600 dark:text-zinc-400">
                        {a.tipo}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          vencida
                            ? "text-red-500"
                            : urgente
                              ? "text-amber-500"
                              : "text-zinc-500"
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
                    <ArrowRight size={14} className="text-zinc-300 group-hover:text-zinc-500 transition-colors" />
                  </div>
                </Link>
              );
            })}
        </div>

        {/* Acceso rápido */}
        <div className="mt-auto">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05] mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Accesos de Control
            </h3>
          </div>
          <div className="flex flex-col gap-2">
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
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-50/50 dark:bg-zinc-800/20 border border-black/[0.02] dark:border-white/[0.02] hover:bg-zinc-100/50 dark:hover:bg-zinc-800/40 transition-colors group"
              >
                <div>
                  <p className="text-[12px] font-bold text-zinc-700 dark:text-zinc-300">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-zinc-400">{item.desc}</p>
                </div>
                <ArrowRight
                  size={14}
                  className="text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors"
                />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
