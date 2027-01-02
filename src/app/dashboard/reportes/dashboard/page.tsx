"use client";
import { formatCLP as formatCLPCanonical, formatUF } from "@/lib/formato";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import type { Trabajador } from "@/types/rrhh";
import type { Subcontrato } from "@/types/subcontratos";
import { f30SubcontratoAlDia } from "@/lib/domain/abastecimiento/f30Subcontrato";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import {
  BarChart3,
  TrendingUp,
  Users,
  AlertTriangle,
  FileWarning,
  Clock,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import {
  diasHastaFecha,
  esFechaVencida,
  formatFechaCL,
} from "@/lib/utils/fechaChile";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BKpi } from "@/components/b2b";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import {
  proyectosParaReporte,
  resumenCartera,
  type ProyectoReporte,
} from "@/lib/domain/reportes/resumenProyectos";
import type { FaseProyecto } from "@/lib/domain/proyectos/vistaProyecto";

const formatCLP = (amount: number) => {
  return formatCLPCanonical(amount);
};

/** Fases en que el proyecto ya cerró: no generan alerta de cierre. */
const esCerrado = (fase: FaseProyecto) => fase === "finalizado" || fase === "historico";

/**
 * Un subcontrato está al día si tiene F30 y F30-1 Y el F30 no está vencido por
 * fecha. Antes solo se miraban los booleanos: un F30 marcado "al día" que vencía
 * el mes pasado nunca generaba la alerta de Responsabilidad Solidaria.
 */
const f30AlDia = (s: Subcontrato) => f30SubcontratoAlDia(s);

const clampAvance = (n: number) =>
  Math.min(100, Math.max(0, Number.isFinite(n) ? Math.round(n) : 0));

export default function DashboardReportesPage() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  // Fuentes que no se pudieron leer (p. ej. RRHH sin permiso): se avisa en vez de
  // mostrar "0 trabajadores" como si fuera un dato.
  const [fuentesFallidas, setFuentesFallidas] = useState<string[]>([]);
  const [reintento, setReintento] = useState(0);

  const [proyectos, setProyectos] = useState<ProyectoReporte[]>([]);
  // Valor de la UF del día; 0 si no hay obras en UF o no se pudo leer.
  const [valorUF, setValorUF] = useState(0);
  // Si la UF no es del día (o es una cifra de referencia) se avisa con su fecha.
  const [avisoUF, setAvisoUF] = useState<string | null>(null);
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);

  const orgId = sesion?.organizationId;
  const rol = sesion?.rolAplicacion;
  // Los sueldos individuales son dato de RRHH: solo quien tiene acceso al módulo
  // los ve (mismo criterio que el menú y las reglas de `trabajadores`).
  const puedeVerRRHH = !!rol && (PERMISSIONS.rrhh as string[]).includes(rol);

  const claveCarga =
    !authLoading && orgId && !isAnonymous
      ? `${orgId}:${puedeVerRRHH ? "1" : "0"}:${reintento}`
      : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga || !orgId) return;

    let cancelado = false;
    const fetchData = async () => {
      const fallidas: string[] = [];
      try {
        const [pRes, tRes, sRes] = await Promise.allSettled([
          projectApplicationService.listByOrganization(orgId),
          puedeVerRRHH
            ? rrhhDocumentosApplicationService.listTrabajadores(orgId)
            : Promise.resolve([] as Trabajador[]),
          new SubcontratoRepository().listByOrganizationFlat(orgId),
        ]);
        if (cancelado) return;

        if (pRes.status === "rejected") {
          console.error("Dashboard: proyectos", pRes.reason);
          setErrorCarga(
            "No se pudieron cargar los proyectos de la organización.",
          );
          return;
        }
        setErrorCarga(null);
        const lista = proyectosParaReporte(pRes.value as unknown as Array<Record<string, unknown>>);
        setProyectos(lista);

        // UF del día solo si alguna obra está pactada en UF.
        let uf = 0;
        let avisoDeUF: string | null = null;
        if (lista.some((p) => p.moneda === "UF")) {
          try {
            const ind = await obtenerIndicadoresChile();
            uf = ind.uf;
            if (ind.desactualizado) {
              avisoDeUF = `La UF usada (${ind.uf.toLocaleString("es-CL")}) no es la del día: es del ${ind.fechaActualizacion}. Los montos de obras en UF son referenciales.`;
            }
          } catch (err) {
            console.error("Dashboard: valor UF", err);
            fallidas.push("valor de la UF");
          }
        }
        if (cancelado) return;
        setValorUF(uf);
        setAvisoUF(avisoDeUF);

        if (tRes.status === "fulfilled") setTrabajadores(tRes.value);
        else {
          console.error("Dashboard: trabajadores", tRes.reason);
          fallidas.push("trabajadores");
        }
        if (sRes.status === "fulfilled") setSubcontratos(sRes.value);
        else {
          console.error("Dashboard: subcontratos", sRes.reason);
          fallidas.push("subcontratos");
        }
        setFuentesFallidas(fallidas);
      } finally {
        if (!cancelado) setCargadoPara(claveCarga);
      }
    };

    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga, orgId, puedeVerRRHH]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex justify-center items-center px-6">
        <p className="text-[var(--text-muted)] animate-pulse font-medium">
          Cargando métricas corporativas...
        </p>
      </div>
    );
  }

  if (!orgId || isAnonymous) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex justify-center items-center px-6">
        <p className="text-[var(--text-secondary)] font-medium text-center max-w-md">
          {isAnonymous
            ? "Estás en una sesión de invitado. Inicia sesión con tu cuenta para ver las métricas de tu organización."
            : "Tu cuenta aún no está asociada a una organización, por eso no hay métricas que mostrar."}
        </p>
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="min-h-[50dvh] py-24 bg-[var(--bg-base)] flex flex-col gap-4 justify-center items-center px-6">
        <p
          role="alert"
          className="text-[var(--status-error)] font-medium text-center max-w-md"
        >
          {errorCarga}
        </p>
        <button
          type="button"
          onClick={() => setReintento((n) => n + 1)}
          className="px-6 py-2 border border-[var(--text-primary)] text-[var(--text-primary)] text-cuerpo font-bold hover:bg-[var(--bg-elevated)] transition-colors"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const cartera = resumenCartera(proyectos, valorUF);
  const listaActivos = trabajadores.filter(
    (t) => (t.estado || "").toLowerCase() === "activo",
  );
  const trabActivos = listaActivos.length;
  // «Top 10» de la fuerza laboral: solo personal activo y de mayor a menor
  // sueldo base (antes salían los 10 primeros que llegaban, finiquitados incluidos).
  const topTrabajadores = [...listaActivos]
    .sort((a, b) => (Number(b.sueldoBase) || 0) - (Number(a.sueldoBase) || 0))
    .slice(0, 10);
  const subVigentes = subcontratos.filter(f30AlDia).length;

  const alertSubcontratos = subcontratos.filter((s) => !f30AlDia(s));
  // Cierre en los próximos 30 días O ya vencido sin haberse cerrado el proyecto.
  const alertProyectos = proyectos.filter((p) => {
    if (esCerrado(p.fase)) return false;
    const dias = diasHastaFecha(p.fechaTermino || undefined);
    return dias !== null && dias <= 30;
  });

  const getProyBadgeColor = (fase: FaseProyecto) => {
    if (fase === "ejecucion")
      return "text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]";
    if (fase === "pausado")
      return "text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]";
    if (esCerrado(fase))
      return "text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]";
    return "text-[var(--text-secondary)] bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]";
  };

  return (
    <div className="min-h-full bg-[var(--bg-base)] pb-24 pt-4 @3xl:pt-6">
      <div className="max-w-[1400px] mx-auto px-4 @md:px-6 @4xl:px-12 flex flex-col gap-8">
        <EncabezadoPagina
          seccion="Reportes"
          icono={BarChart3}
          titulo="Centro de reportes"
          descripcion="Métricas consolidadas de la empresa en tiempo real."
          className="mb-0!"
        />

        {avisoUF && (
          <div
            role="status"
            className="p-4 border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-[var(--text-primary)] text-caption font-medium"
          >
            {avisoUF}
          </div>
        )}

        {fuentesFallidas.length > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 p-4 border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-[var(--text-primary)] text-caption font-medium"
          >
            <span className="min-w-0">
              No se pudieron cargar: {fuentesFallidas.join(", ")}. Las cifras de
              esas secciones pueden estar incompletas.
            </span>
            <button
              type="button"
              onClick={() => setReintento((n) => n + 1)}
              className="px-4 py-1 border border-[var(--text-primary)] text-caption font-bold hover:bg-[var(--bg-elevated)] transition-colors"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @5xl:grid-cols-4">
          <B2BKpi
            className="min-w-0"
            etiqueta="Proyectos activos"
            icono={BarChart3}
            valor={cartera.activos}
          />
          <B2BKpi
            className="min-w-0"
            etiqueta="Ppto. comprometido"
            icono={TrendingUp}
            valor={formatCLP(cartera.presupuestoCLP)}
            nota={
              cartera.obrasEnUFSinConvertir > 0
                ? `Sin ${cartera.obrasEnUFSinConvertir} obra(s) en UF: no hay valor de la UF`
                : undefined
            }
          />
          <B2BKpi
            className="min-w-0"
            etiqueta="Trabajadores activos"
            icono={Users}
            valor={puedeVerRRHH ? trabActivos : "—"}
          />
          <B2BKpi
            className="min-w-0"
            etiqueta="Subcontratos con F30 al día"
            icono={FileWarning}
            valor={subVigentes}
          />
        </div>

        {/* Data Tables Bento */}
        <BentoGrid className="grid-cols-1 @5xl:grid-cols-3">
          {/* Proyectos Table */}
          <BentoGridItem className="@5xl:col-span-3 min-w-0">
            <div className="p-2 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] shadow-sm flex flex-col">
              <div className="bg-[var(--bg-surface)] overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-titulo font-bold text-[var(--text-primary)] tracking-tight">
                    Estado de Proyectos
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)]">
                          Nombre
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)]">
                          Tipo
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)]">
                          Cliente
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)]">
                          Presupuesto
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)] min-w-[150px]">
                          Avance %
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)]">
                          Estado
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {proyectos.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-8 text-center text-[var(--text-muted)] font-medium text-cuerpo"
                          >
                            No hay proyectos registrados
                          </td>
                        </tr>
                      ) : (
                        proyectos.map((p) => {
                          const avance = p.avance === null ? null : clampAvance(p.avance);
                          return (
                            <tr
                              key={p.id}
                              className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors"
                            >
                              <td className="max-w-[280px] break-words p-4 text-caption font-bold text-[var(--text-primary)]">
                                {p.nombre}
                              </td>
                              <td className="p-4 text-caption font-medium text-[var(--text-secondary)]">
                                {p.tipo || "Sin registro"}
                              </td>
                              <td className="max-w-[220px] break-words p-4 text-caption font-medium text-[var(--text-primary)]">
                                {p.cliente || "Sin registro"}
                              </td>
                              <td className="p-4 text-caption font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                                {p.moneda === "UF"
                                  ? formatUF(p.presupuesto)
                                  : formatCLP(p.presupuesto)}
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-4">
                                  <div className="flex-1 h-1.5 bg-[var(--bg-elevated)] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[var(--status-info)] rounded-full"
                                      style={{ width: `${avance ?? 0}%` }}
                                    />
                                  </div>
                                  <span className="text-caption font-bold text-[var(--text-secondary)] min-w-[30px] text-right tabular-nums">
                                    {avance === null ? "—" : `${avance}%`}
                                  </span>
                                </div>
                              </td>
                              <td className="p-4">
                                <span
                                  className={`px-2 py-1 rounded-md text-caption font-black uppercase tracking-wider border whitespace-nowrap ${getProyBadgeColor(p.fase)}`}
                                >
                                  {p.etiquetaFase}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </BentoGridItem>

          {/* Fuerza Laboral Table */}
          <BentoGridItem className="@5xl:col-span-2 min-w-0">
            <div className="p-2 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
                <div className="p-6 border-b border-[var(--border-subtle)]">
                  <h2 className="text-titulo font-bold text-[var(--text-primary)] tracking-tight">
                    Fuerza Laboral (Top 10)
                  </h2>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse min-w-[480px]">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                          Nombre
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                          Cargo
                        </th>
                        <th className="p-4 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider text-right whitespace-nowrap">
                          Sueldo Base
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {!puedeVerRRHH ? (
                        <tr>
                          <td
                            colSpan={3}
                            className="p-8 text-center text-[var(--text-muted)] font-medium text-cuerpo"
                          >
                            Los datos de personal y remuneraciones solo están
                            disponibles para quienes tienen acceso al módulo de
                            RRHH.
                          </td>
                        </tr>
                      ) : topTrabajadores.length === 0 ? (
                        <tr>
                          <td
                            colSpan={3}
                            className="p-8 text-center text-[var(--text-muted)] font-medium text-cuerpo"
                          >
                            No hay trabajadores activos
                          </td>
                        </tr>
                      ) : (
                        topTrabajadores.map((t) => (
                          <tr
                            key={t.id}
                            className="border-b border-[var(--border-subtle)] last:border-none hover:bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] transition-colors"
                          >
                            <td className="p-4">
                              <div className="break-words text-caption font-bold text-[var(--text-primary)]">
                                {`${t.nombres} ${t.apellidos}`.trim()}
                              </div>
                              <div className="font-mono text-caption text-[var(--text-muted)] mt-2 whitespace-nowrap">
                                {t.rut || "Sin registro"}
                              </div>
                            </td>
                            <td className="p-4 text-caption font-medium text-[var(--text-secondary)]">
                              {t.cargoId || "Sin registro"}
                            </td>
                            <td className="p-4 text-caption font-bold text-[var(--text-primary)] text-right whitespace-nowrap tabular-nums">
                              {formatCLP(t.sueldoBase)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </BentoGridItem>

          {/* Alertas */}
          <BentoGridItem className="@5xl:col-span-1 min-w-0">
            <div className="p-2 bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] shadow-sm flex flex-col h-full">
              <div className="bg-[var(--bg-surface)] overflow-hidden border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] h-full flex flex-col">
                <div className="p-4 @md:p-6 border-b border-[var(--border-subtle)] flex items-center gap-4">
                  <AlertTriangle
                    size={20}
                    aria-hidden
                    className="text-[var(--status-warning)] shrink-0"
                  />
                  <h2 className="text-titulo font-bold text-[var(--text-primary)] tracking-tight">
                    Alertas Activas
                  </h2>
                </div>
                <div className="p-4 flex flex-col gap-4 flex-1 bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)]">
                  {alertSubcontratos.length === 0 &&
                  alertProyectos.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_10%,transparent)] rounded-xl">
                      <Clock
                        size={24}
                        className="mb-2 opacity-50"
                        aria-hidden
                      />
                      <p className="text-cuerpo font-bold">Todo en orden</p>
                      <p className="text-caption mt-2 opacity-70">
                        No hay alertas financieras u operativas pendientes.
                      </p>
                    </div>
                  ) : (
                    <>
                      {alertSubcontratos.map((s) => (
                        <div
                          key={s.id}
                          className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] shadow-sm relative overflow-hidden group"
                        >
                          <div
                            className="absolute top-0 left-0 w-1 h-full bg-[var(--status-error)]"
                            aria-hidden
                          />
                          <p className="text-caption font-black uppercase text-[var(--status-error)] mb-2">
                            Subcontrato Riesgoso
                          </p>
                          <p className="text-caption text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{s.razonSocial}</span>{" "}
                            tiene F30/F30-1 vencido
                            {s.vencimientoF30
                              ? ` (F30 al ${formatFechaCL(s.vencimientoF30)})`
                              : ""}
                            . Riesgo de Responsabilidad Solidaria (Ley 20.123).
                          </p>
                        </div>
                      ))}

                      {alertProyectos.map((p) => (
                        <div
                          key={p.id}
                          className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm relative overflow-hidden group"
                        >
                          <div
                            className="absolute top-0 left-0 w-1 h-full bg-[var(--status-warning)]"
                            aria-hidden
                          />
                          <p className="text-caption font-black uppercase text-[var(--status-warning)] mb-2">
                            {esFechaVencida(p.fechaTermino)
                              ? "Plazo Vencido"
                              : "Cierre Próximo"}
                          </p>
                          <p className="text-caption text-[var(--text-primary)] font-medium leading-relaxed">
                            <span className="font-bold">{p.nombre}</span>{" "}
                            {esFechaVencida(p.fechaTermino)
                              ? "debió finalizar el"
                              : "finaliza el"}{" "}
                            {formatFechaCL(p.fechaTermino)}.
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </BentoGridItem>
        </BentoGrid>
      </div>
    </div>
  );
}
