"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import {
  calcularVencimientosNomina,
  resumirVencimientos,
  type AlertaVencimientoRRHH,
  type NivelVencimiento,
  type TipoVencimiento,
} from "@/lib/services/vencimientosRRHHService";
import type { Trabajador } from "@/types/rrhh";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  AlertTriangle, ChevronRight, Loader2, Search, ShieldAlert, FileText,
  Plane, Award, Stethoscope, HardHat, CalendarClock, CheckCircle2, Filter,
  FileSignature, Receipt, Palmtree,
} from "lucide-react";

/**
 * Panel de Vencimientos y Cumplimiento de RRHH.
 *
 * Es la cara del `vencimientosRRHHService`. Hasta ahora los datos que anticipan
 * un incumplimiento (fin de contrato a plazo fijo, visa, acreditaciones,
 * exámenes ocupacionales, ODI y EPP) existían en la ficha de cada trabajador
 * pero nadie los vigilaba: había que entrar uno por uno y mirar la fecha.
 *
 * El cálculo NO vive aquí — está en el servicio, que es lógica pura y testeada.
 * Esta página solo carga la nómina y pinta el resultado, de modo que la misma
 * regla alimente después la ruta API y la tarea programada sin duplicarse.
 */

// Diccionario con clases LITERALES: Tailwind elimina en compilación cualquier
// clase construida por interpolación (`bg-${x}-500`), por lo que un mapa como
// éste es obligatorio y no una preferencia de estilo.
const NIVEL_CFG: Record<
  NivelVencimiento,
  { label: string; badge: string; punto: string; orden: number }
> = {
  vencido: {
    label: "Vencido",
    badge: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
    punto: "bg-[var(--status-error)]",
    orden: 0,
  },
  critico: {
    label: "Crítico",
    badge: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
    punto: "bg-[var(--status-warning)]",
    orden: 1,
  },
  urgente: {
    label: "Urgente",
    badge: "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
    punto: "bg-[var(--status-warning)]",
    orden: 2,
  },
  proximo: {
    label: "Próximo",
    badge: "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
    punto: "bg-[var(--status-info)]",
    orden: 3,
  },
};

const TIPO_CFG: Record<TipoVencimiento, { label: string; icon: React.ElementType }> = {
  contrato_plazo_fijo:   { label: "Contrato",       icon: FileText },
  visa:                  { label: "Visa",            icon: Plane },
  acreditacion:          { label: "Acreditación",    icon: Award },
  examen_medico:         { label: "Examen médico",   icon: Stethoscope },
  odi_pendiente:         { label: "ODI",             icon: ShieldAlert },
  epp_pendiente:         { label: "EPP",             icon: HardHat },
  escrituracion_contrato:{ label: "Escrituración",   icon: FileSignature },
  cotizaciones_mes:      { label: "Cotizaciones",    icon: Receipt },
  feriado_acumulado:     { label: "Feriado acum.",   icon: Palmtree },
};

/** Texto humano de los días restantes. Evita mostrar "-10 días". */
function textoPlazo(dias: number | null): string {
  if (dias === null) return "Pendiente";
  if (dias < 0) {
    const d = Math.abs(dias);
    return `Venció hace ${d} ${d === 1 ? "día" : "días"}`;
  }
  if (dias === 0) return "Vence hoy";
  return `En ${dias} ${dias === 1 ? "día" : "días"}`;
}

export default function VencimientosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [diasUsadosPorTrabajador, setDiasUsadosPorTrabajador] = useState<Map<string, number>>(new Map());
  const [contratosPreviosPorTrabajador, setContratosPreviosPorTrabajador] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [search, setSearch] = useState("");
  const [filtroNivel, setFiltroNivel] = useState<NivelVencimiento | "todos">("todos");
  const [filtroTipo, setFiltroTipo] = useState<TipoVencimiento | "todos">("todos");

  useEffect(() => {
    if (!sesion?.organizationId) {
      setLoading(false);
      return;
    }
    const orgId = sesion.organizationId;
    setLoading(true);
    setErrorCarga(null);
    Promise.all([
      rrhhDocumentosApplicationService.listTrabajadores(orgId),
      // Alimenta la alerta de feriado acumulado (Art. 70) con lo realmente
      // aprobado — sin esto, el panel asumiría 0 días usados para todos.
      rrhhDocumentosApplicationService.listVacaciones<{
        trabajadorId?: string;
        estado?: string;
        dias?: number;
      }>(orgId),
      // Alimenta la alerta de segunda renovación (Art. 159 N°4 CT) con el
      // conteo real de contratos históricos — antes de esta auditoría
      // (2026-09-30) esta página no lo pasaba, dejando esa alerta legal
      // muerta pese a estar bien calculada y probada.
      rrhhDocumentosApplicationService.listContratos<{ trabajadorId?: string }>(orgId),
    ])
      .then(([listaTrabajadores, solicitudes, contratos]) => {
        setTrabajadores(listaTrabajadores);
        const porTrabajador = new Map<string, number>();
        for (const s of solicitudes) {
          if (s.estado !== "Aprobado" || !s.trabajadorId) continue;
          const dias = Number(s.dias);
          if (!Number.isFinite(dias) || dias <= 0) continue;
          porTrabajador.set(s.trabajadorId, (porTrabajador.get(s.trabajadorId) ?? 0) + dias);
        }
        setDiasUsadosPorTrabajador(porTrabajador);

        const contratosPorTrabajador = new Map<string, number>();
        for (const c of contratos) {
          if (!c.trabajadorId) continue;
          contratosPorTrabajador.set(c.trabajadorId, (contratosPorTrabajador.get(c.trabajadorId) ?? 0) + 1);
        }
        setContratosPreviosPorTrabajador(contratosPorTrabajador);
      })
      .catch((err) => {
        // Antes se tragaba el error y la pantalla decía "Toda la nómina activa
        // está al día": una falsa tranquilidad justo en el panel que vigila
        // incumplimientos legales.
        console.error("[vencimientos] Error cargando la nómina:", err);
        setErrorCarga("No se pudieron cargar los datos de la nómina. No se puede afirmar que no haya vencimientos.");
        setTrabajadores([]);
        setDiasUsadosPorTrabajador(new Map());
        setContratosPreviosPorTrabajador(new Map());
      })
      .finally(() => setLoading(false));
  }, [sesion, recarga]);

  const alertas = useMemo(
    () => calcularVencimientosNomina(trabajadores, new Date(), diasUsadosPorTrabajador, contratosPreviosPorTrabajador),
    [trabajadores, diasUsadosPorTrabajador, contratosPreviosPorTrabajador],
  );
  const resumen = useMemo(() => resumirVencimientos(alertas), [alertas]);

  const filtradas = useMemo(() => {
    const q = search.toLowerCase();
    return alertas.filter((a) => {
      const matchTexto =
        !q ||
        a.trabajadorNombre.toLowerCase().includes(q) ||
        a.rut.toLowerCase().includes(q) ||
        a.detalle.toLowerCase().includes(q);
      const matchNivel = filtroNivel === "todos" || a.nivel === filtroNivel;
      const matchTipo = filtroTipo === "todos" || a.tipo === filtroTipo;
      return matchTexto && matchNivel && matchTipo;
    });
  }, [alertas, search, filtroNivel, filtroTipo]);

  const kpis: { key: NivelVencimiento; valor: number }[] = [
    { key: "vencido", valor: resumen.vencidos },
    { key: "critico", valor: resumen.criticos },
    { key: "urgente", valor: resumen.urgentes },
    { key: "proximo", valor: resumen.proximos },
  ];

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 @md:px-6 min-h-14 py-2 flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Vencimientos y Cumplimiento</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 @md:px-6 pt-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
            <CalendarClock size={18} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold">Vencimientos y Cumplimiento</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Contratos a plazo fijo, visas, acreditaciones, exámenes ocupacionales, ODI y EPP de la nómina activa.
            </p>
          </div>
        </div>

        {/* KPIs — clicables como filtro rápido */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {kpis.map(({ key, valor }) => {
            const cfg = NIVEL_CFG[key];
            const activo = filtroNivel === key;
            return (
              <button
                key={key}
                onClick={() => setFiltroNivel(activo ? "todos" : key)}
                className={`text-left bg-[var(--bg-surface)] border rounded-xl p-4 transition-all hover:-translate-y-0.5 ${
                  activo ? "border-[var(--primary)] shadow-md" : "border-[var(--border-default)]"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-2 h-2 rounded-full ${cfg.punto}`} />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {cfg.label}
                  </span>
                </div>
                <p className="text-2xl font-black text-[var(--text-primary)]">{valor}</p>
              </button>
            );
          })}
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[min(220px,100%)] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar trabajador, RUT o documento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-[var(--text-muted)]" />
            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value as TipoVencimiento | "todos")}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-[var(--primary)]"
            >
              <option value="todos">Todos los tipos</option>
              {(Object.keys(TIPO_CFG) as TipoVencimiento[]).map((t) => (
                <option key={t} value={t}>{TIPO_CFG[t].label}</option>
              ))}
            </select>
          </div>
          {(filtroNivel !== "todos" || filtroTipo !== "todos" || search) && (
            <button
              onClick={() => { setFiltroNivel("todos"); setFiltroTipo("todos"); setSearch(""); }}
              className="text-[11px] font-bold text-[var(--text-secondary)] border border-[var(--border-default)] rounded-lg px-3 hover:bg-[var(--bg-elevated)] transition-colors"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Listado */}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : errorCarga ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm">
            <AlertTriangle size={16} /> {errorCarga}
            <button onClick={() => setRecarga((n) => n + 1)} className="ml-auto px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-bold">
              Reintentar
            </button>
          </div>
        ) : alertas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 border border-dashed border-[var(--border-default)] rounded-xl text-center">
            <CheckCircle2 size={32} className="text-[var(--status-success)] mb-3" />
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">Sin vencimientos pendientes</p>
            <p className="text-xs text-[var(--text-muted)]">
              {trabajadores.length === 0
                ? "No hay trabajadores registrados todavía."
                : "Toda la nómina activa está al día en documentación y acreditaciones."}
            </p>
          </div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-x-auto">
            <div className="min-w-[860px]">
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-3">Trabajador</div>
              <div className="col-span-2">Tipo</div>
              <div className="col-span-3">Detalle</div>
              <div className="col-span-2">Plazo</div>
              <div className="col-span-2">Acción sugerida</div>
            </div>

            {filtradas.length === 0 ? (
              <div className="text-center py-14 text-sm text-[var(--text-secondary)]">
                Ningún vencimiento coincide con los filtros aplicados.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtradas.map((a: AlertaVencimientoRRHH, i) => {
                  const nivel = NIVEL_CFG[a.nivel];
                  const tipo = TIPO_CFG[a.tipo];
                  const TipoIcon = tipo.icon;
                  return (
                    <div
                      key={`${a.trabajadorId}-${a.tipo}-${a.detalle}-${i}`}
                      className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <div className="col-span-3 flex items-center gap-2.5 min-w-0">
                        <span className={`w-1.5 h-8 rounded-full shrink-0 ${nivel.punto}`} />
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/rrhh/trabajadores/${a.trabajadorId}`}
                            className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] transition-colors block truncate"
                          >
                            {a.trabajadorNombre}
                          </Link>
                          <p className="text-[10px] font-mono text-[var(--text-muted)]">{a.rut}</p>
                        </div>
                      </div>

                      <div className="col-span-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <TipoIcon size={12} className="text-[var(--text-muted)] shrink-0" />
                        {tipo.label}
                      </div>

                      <div className="col-span-3 text-xs text-[var(--text-secondary)] truncate" title={a.detalle}>
                        {a.detalle}
                      </div>

                      <div className="col-span-2">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[9.5px] font-bold border ${nivel.badge}`}>
                          {textoPlazo(a.diasRestantes)}
                        </span>
                        {a.fechaVencimiento && (
                          <p className="text-[9.5px] text-[var(--text-muted)] mt-0.5 font-mono">{formatFechaCL(a.fechaVencimiento)}</p>
                        )}
                      </div>

                      <div className="col-span-2 text-[10px] text-[var(--text-muted)] leading-snug">
                        {a.accionSugerida}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          </div>
        )}

        {alertas.length > 0 && (
          <p className="mt-4 text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <AlertTriangle size={11} className="shrink-0" />
            {resumen.total} {resumen.total === 1 ? "alerta" : "alertas"} sobre {resumen.trabajadoresAfectados}{" "}
            {resumen.trabajadoresAfectados === 1 ? "trabajador" : "trabajadores"} de la nómina activa.
          </p>
        )}
      </div>
    </div>
  );
}
