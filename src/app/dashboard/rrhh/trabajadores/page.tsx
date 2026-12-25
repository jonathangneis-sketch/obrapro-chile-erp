"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import type { Trabajador } from "@/types/rrhh";
import { exportarNominaCSV, cargoLabel } from "@/lib/shared/trabajador";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Briefcase,
  CalendarDays,
  Loader2,
  UserPlus,
  Download,
  ChevronDown,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { formatearRut } from "@/lib/utils";
import { B2BButton } from "@/components/b2b/B2BButton";

const ESTADO_CFG = {
  activo: {
    label: "Activo",
    icon: CheckCircle2,
    classes:
      "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
  },
  inactivo: {
    label: "Inactivo",
    icon: XCircle,
    classes:
      "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]",
  },
  finiquitado: {
    label: "Finiquitado",
    icon: XCircle,
    classes:
      "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
  },
  licencia: {
    label: "Con Licencia",
    icon: CheckCircle2,
    classes:
      "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
  },
} as const;

const formatFecha = (v: unknown): string => {
  if (!v) return "—";
  if (typeof v === "string") return formatFechaCL(v);
  try {
    let ms = 0;
    const ts =
      typeof v === "object" && v !== null
        ? (v as { toMillis?: () => number; seconds?: number })
        : null;
    if (ts && typeof ts.toMillis === "function") ms = ts.toMillis();
    else if (ts && typeof ts.seconds === "number") ms = ts.seconds * 1000;
    else ms = new Date(v as string | number | Date).getTime();

    if (!ms || isNaN(ms)) return "—";
    return formatFechaConOpciones(new Date(ms));
  } catch {
    return "—";
  }
};

export default function DirectorioTrabajadoresPage() {
  const { sesion, loading: authLoading } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroObra, setFiltroObra] = useState("todas");

  const [errorCarga, setErrorCarga] = useState(false);
  const [nombresObra, setNombresObra] = useState<Record<string, string>>({});

  const orgId = sesion?.organizationId;
  const claveCarga = !authLoading && orgId ? orgId : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;
    rrhhDocumentosApplicationService
      .listTrabajadores(claveCarga)
      .then((t) => {
        if (!cancelado) setTrabajadores(t);
      })
      .catch((e: unknown) => {
        console.error("[Directorio] Error cargando trabajadores:", e);
        if (!cancelado) setErrorCarga(true);
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });
    // Nombres de obra para el filtro (el trabajador solo guarda el id).
    projectApplicationService
      .listByOrganization(claveCarga)
      .then((ps) => {
        if (!cancelado)
          setNombresObra(Object.fromEntries(ps.map((p) => [p.id, p.nombre])));
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const obras = Array.from(
    new Set(trabajadores.map((t) => t.proyectoId).filter(Boolean)),
  ) as string[];

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    const matchSearch =
      t.nombres?.toLowerCase().includes(q) ||
      t.apellidos?.toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q) ||
      t.cargoId?.toLowerCase().includes(q) ||
      (t.cargoId ? cargoLabel(t.cargoId).toLowerCase().includes(q) : false);
    const matchEstado = filtroEstado === "todos" || t.estado === filtroEstado;
    const matchObra = filtroObra === "todas" || t.proyectoId === filtroObra;
    return matchSearch && matchEstado && matchObra;
  });

  const totales = {
    activos: trabajadores.filter((t) => t.estado === "activo").length,
    total: trabajadores.length,
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto w-full p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Recursos humanos"
        titulo="Directorio de trabajadores"
        descripcion={
          loading
            ? "Cargando nómina…"
            : `${totales.activos} activos de ${totales.total} en nómina`
        }
        acciones={
          <>
            <B2BButton
              onClick={() => exportarNominaCSV(filtered)}
              disabled={loading || filtered.length === 0}
              title={
                filtered.length === 0
                  ? "No hay trabajadores que exportar con los filtros actuales."
                  : `Exporta ${filtered.length} trabajador(es) a CSV`
              }
              variant="outline" className="flex"
            >
              <Download size={14} aria-hidden /> EXPORTAR
            </B2BButton>
            <Link
              href="/dashboard/rrhh/trabajadores/importar"
              className="flex items-center justify-center gap-2 text-[10px] font-mono font-bold text-[var(--text-primary)] border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-2 hover:bg-[var(--bg-elevated)] transition-colors uppercase tracking-widest"
            >
              <Upload size={14} aria-hidden /> IMPORTAR NÓMINA
            </Link>
            <Link
              href="/dashboard/rrhh/trabajadores/nuevo"
              className="flex items-center justify-center gap-2 text-[10px] font-mono font-bold bg-[var(--text-primary)] hover:bg-[var(--text-primary)] text-[var(--bg-surface)] px-4 py-2 border border-[var(--text-primary)] transition-colors uppercase tracking-widest"
            >
              <UserPlus size={14} aria-hidden /> NUEVO TRABAJADOR
            </Link>
          </>
        }
      />

      {/* Toolbar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-4 flex flex-wrap gap-2 items-center">
        <div className="relative w-full @md:w-auto @md:flex-1 @md:min-w-64">
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            size={14}
          />
          <input aria-label="BUSCAR POR NOMBRE, RUT O CARGO..."
            type="text"
            placeholder="BUSCAR POR NOMBRE, RUT O CARGO..."
            className="w-full pl-9 pr-4 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full @md:w-auto">
          <div className="relative w-full @md:w-auto">
            <select
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="w-full @md:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
            >
              <option value="todos">TODOS LOS ESTADOS</option>
              <option value="activo">ACTIVOS</option>
              <option value="inactivo">INACTIVOS</option>
              <option value="finiquitado">FINIQUITADOS</option>
              <option value="licencia">CON LICENCIA</option>
            </select>
            <ChevronDown
              size={12}
              aria-hidden
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none"
            />
          </div>
          {obras.length > 0 && (
            <div className="relative w-full @md:w-auto">
              <select
                aria-label="Filtrar por obra"
                value={filtroObra}
                onChange={(e) => setFiltroObra(e.target.value)}
                className="w-full @md:w-auto appearance-none pl-3 pr-8 py-2 text-[11px] font-mono bg-transparent border border-[var(--text-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)] uppercase"
              >
                <option value="todas">TODAS LAS OBRAS</option>
                {obras.map((o) => (
                  <option key={o} value={o}>
                    {(nombresObra[o] ?? o).toUpperCase()}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={12}
                aria-hidden
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-primary)] pointer-events-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] overflow-hidden">
        {/* Table header (Oculto en móvil) */}
        <div className="hidden @4xl:grid @4xl:grid-cols-[minmax(0,3fr)_minmax(0,3fr)_minmax(0,2fr)_110px_130px_120px] gap-4 px-5 py-3 border-b border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
          <div>TRABAJADOR</div>
          <div>EMAIL</div>
          <div>CARGO</div>
          <div>INGRESO</div>
          <div>ESTADO</div>
          <div className="text-right">ACCIÓN</div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2
              size={22}
              aria-hidden
              className="animate-spin text-[var(--text-primary)]"
            />
          </div>
        ) : errorCarga ? (
          <div
            role="alert"
            className="text-center px-4 py-16 text-[var(--status-error)] text-sm"
          >
            No se pudo cargar la nómina. Recarga la página o revisa tu conexión.
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center px-4 py-16 text-[var(--text-muted)] text-sm">
            {trabajadores.length === 0
              ? "Aún no hay trabajadores registrados. Comienza agregando el primero."
              : "No hay resultados para este filtro."}
          </div>
        ) : (
          <div className="divide-y divide-[var(--text-primary)]">
            {filtered.map((t) => {
              const estado = (t.estado ??
                "inactivo") as keyof typeof ESTADO_CFG;
              const cfg = ESTADO_CFG[estado] ?? ESTADO_CFG.inactivo;
              const EstIcon = cfg.icon;
              return (
                <div
                  key={t.id}
                  className="flex flex-col gap-3 p-4 @4xl:grid @4xl:grid-cols-[minmax(0,3fr)_minmax(0,3fr)_minmax(0,2fr)_110px_130px_120px] @4xl:gap-4 @4xl:px-5 @4xl:py-3.5 @4xl:items-center hover:bg-[var(--bg-elevated)] transition-colors group"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <div className="w-10 h-10 @4xl:w-9 @4xl:h-9 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[var(--text-primary)] flex items-center justify-center text-sm font-black shrink-0 select-none">
                      {(t.nombres?.[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/rrhh/trabajadores/${t.id}`}
                        className="text-[13px] font-bold text-[var(--text-primary)] group-hover:underline transition-colors truncate block"
                      >
                        {t.nombres} {t.apellidos}
                      </Link>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                        {t.rut ? formatearRut(t.rut) : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-xs text-[var(--text-secondary)] truncate">
                    <span className="@4xl:hidden font-mono text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">
                      EMAIL
                    </span>
                    <span className="truncate">
                      {t.emailEmpresa || t.emailPersonal || "—"}
                    </span>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-xs text-[var(--text-secondary)] truncate">
                    <span className="@4xl:hidden font-mono text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">
                      CARGO
                    </span>
                    <Briefcase
                      size={12}
                      aria-hidden
                      className="hidden @4xl:block text-[var(--text-muted)] shrink-0"
                    />
                    <span className="truncate">
                      {t.cargoId ? cargoLabel(t.cargoId) : "—"}
                    </span>
                  </div>

                  <div className="min-w-0 flex items-center gap-2 text-[11px] font-mono text-[var(--text-secondary)] uppercase">
                    <span className="@4xl:hidden text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">
                      INGRESO
                    </span>
                    <CalendarDays
                      size={12}
                      aria-hidden
                      className="hidden @4xl:block text-[var(--text-muted)] shrink-0"
                    />
                    {formatFecha(t.fechaIngreso)}
                  </div>

                  <div className="min-w-0 flex items-center gap-2">
                    <span className="@4xl:hidden font-mono text-[10px] font-bold text-[var(--text-primary)] w-16 shrink-0 tracking-widest">
                      ESTADO
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[9.5px] font-mono font-bold border uppercase tracking-widest whitespace-nowrap ${cfg.classes}`}
                    >
                      <EstIcon size={9} aria-hidden />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex justify-start @4xl:justify-end mt-3 @4xl:mt-0 border-t border-[var(--text-primary)] @4xl:border-t-0 pt-3 @4xl:pt-0">
                    <Link
                      href={`/dashboard/rrhh/trabajadores/${t.id}`}
                      className="inline-flex w-full @4xl:w-auto items-center justify-center gap-2 px-3 py-1.5 text-[10px] font-mono font-bold text-[var(--text-primary)] hover:text-[var(--bg-surface)] hover:bg-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--text-primary)] transition-colors uppercase tracking-widest"
                    >
                      <Eye size={12} aria-hidden />
                      VER FICHA
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
