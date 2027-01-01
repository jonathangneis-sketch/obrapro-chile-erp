"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatFechaConOpciones } from "@/lib/formato";

import Link from "next/link";
import { use, useEffect, useState, useCallback } from "react";
import { expedienteService } from "@/lib/services/expedienteService";
import type { ExpedienteDOM } from "@/lib/domain/permisos/tipos";
import { parsearFechaLocal, plazoLegalDias } from "@/lib/domain/permisos/plazos";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FolderKanban, AlertTriangle } from "lucide-react";

export default function ExpedienteDOMPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: proyectoId } = use(params);
  const { user, sesion } = useAuth();

  const [expediente, setExpediente] = useState<ExpedienteDOM | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [fechaIngreso, setFechaIngreso] = useState("");
  const [municipalidad, setMunicipalidad] = useState("");
  const [numeroExpediente, setNumeroExpediente] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const data = await expedienteService.cargar(proyectoId);
      setExpediente(data);
    } catch (e: unknown) {
      setError(mensajeErrorUsuario(e, "Error desconocido"));
    } finally {
      setCargando(false);
    }
  }, [proyectoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const inicializar = async () => {
    // Identidad real de sesión — antes se hardcodeaba "org-temp"/"usuario-test",
    // lo que dejaba el expediente (registro legal Ley 21.718) con datos de
    // auditoría falsos (organizationId y creadoPor incorrectos).
    if (!sesion?.organizationId || !user) {
      setError("Sesión no resuelta aún. Espera un momento e intenta de nuevo.");
      return;
    }
    try {
      await expedienteService.inicializar(
        proyectoId,
        sesion.organizationId,
        "PERMISO_EDIFICACION",
        user.uid,
      );
      await cargar();
    } catch (e: unknown) {
      setError(mensajeErrorUsuario(e, "Error desconocido"));
    }
  };

  const ingresar = async () => {
    if (!fechaIngreso || !municipalidad) {
      setError("Fecha de ingreso y municipalidad son requeridas");
      return;
    }
    if (!user) {
      setError("Sesión no resuelta aún. Espera un momento e intenta de nuevo.");
      return;
    }
    try {
      setError("");
      await expedienteService.ingresarADOM(
        proyectoId,
        fechaIngreso,
        municipalidad,
        // N° de expediente que asigna la municipalidad. Es opcional (a veces
        // se asigna después del ingreso): vacío se guarda como null y no
        // bloquea el cálculo del plazo legal, que solo depende de fechaIngreso.
        numeroExpediente.trim() || null,
        user.uid,
      );
      await cargar();
    } catch (e: unknown) {
      setError(mensajeErrorUsuario(e, "Error desconocido"));
    }
  };

  const getBreadcrumbs = () => [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Proyectos", href: "/dashboard/proyectos" },
    { label: proyectoId, href: `/dashboard/proyectos/${proyectoId}` },
    { label: "Expediente DOM" },
  ];

  if (cargando) {
    return (
      <div className="p-4 @3xl:p-8 max-w-4xl mx-auto space-y-6">
        <Breadcrumbs items={getBreadcrumbs()} />
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-[var(--bg-base)] dark:bg-[var(--bg-elevated)] rounded-md w-1/3"></div>
          <div className="h-4 bg-[var(--bg-base)] dark:bg-[var(--bg-elevated)] rounded-md w-1/4"></div>
          <div className="bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)] border border-[var(--border-default)] dark:border-[var(--border-default)] rounded-md p-6 h-64"></div>
        </div>
      </div>
    );
  }

  if (!expediente) {
    return (
      <div className="p-4 @3xl:p-8 max-w-4xl mx-auto space-y-6">
        <Breadcrumbs items={getBreadcrumbs()} />
        <div className="text-center py-12 border-2 border-dashed border-[var(--border-default)] dark:border-[var(--border-default)] rounded-md bg-[var(--bg-base)]/50">
          <FolderKanban className="w-12 h-12 text-[var(--text-primary)] mx-auto mb-4" />
          <h3 className="text-titulo font-semibold text-[var(--text-primary)] dark:text-[var(--text-primary)]">
            No hay expediente aún
          </h3>
          <p className="text-cuerpo text-[var(--text-muted)] dark:text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            Aún no se ha generado un expediente para este proyecto. El
            expediente te permite agrupar todos los documentos y hacer
            seguimiento a los plazos legales (Ley 21.718).
          </p>
          <button
            onClick={inicializar}
            className="bg-[var(--status-info)] text-[var(--bg-surface)] px-6 py-2 text-cuerpo font-semibold rounded-md hover:brightness-110 transition-colors"
          >
            Inicializar Expediente (Permiso Edificación)
          </button>
        </div>
      </div>
    );
  }

  // Calculo de progreso
  const documentosAprobados = expediente.documentos.filter(
    (d) => d.estado === "APROBADO",
  ).length;
  const progreso = Math.round(
    (documentosAprobados / Math.max(1, expediente.documentos.length)) * 100,
  );

  const getStatusMap = (estado: string) => {
    if (estado === "EN_PREPARACION") return "pendiente";
    if (estado === "EN_REVISION") return "revision";
    if (estado === "APROBADO") return "aprobado";
    if (estado === "OBSERVADO") return "observado";
    return "pendiente";
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 space-y-6 text-[var(--text-primary)] dark:text-[var(--text-primary)]">
      <Breadcrumbs items={getBreadcrumbs()} />

      <EncabezadoPagina
        seccion="Obra"
        icono={FolderKanban}
        titulo="Expediente DOM"
      >
        <div className="mt-4 flex flex-wrap gap-4 text-cuerpo">
          <StatusBadge
            status={getStatusMap(expediente.estado)}
            label={expediente.estado.replace("_", " ")}
          />
          <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] font-mono text-caption mt-2 border border-[var(--border-default)] dark:border-[var(--border-default)] px-2 py-0.5 rounded-sm bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)]">
            {expediente.tipoPermiso.replace("_", " ")}
          </span>
        </div>
      </EncabezadoPagina>

      <div className="w-full @2xl:w-64 shrink-0 bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)] border border-[var(--border-default)] dark:border-[var(--border-default)] p-4 rounded-md">
        <div className="flex justify-between text-cuerpo mb-2">
          <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)]">
            Progreso
          </span>
          <span className="font-mono tabular-nums font-semibold text-[var(--status-info)]">
            {progreso}%
          </span>
        </div>
        <div className="w-full bg-[var(--bg-base)] dark:bg-[var(--bg-elevated)] rounded-full h-2 overflow-hidden">
          <div
            className="bg-[var(--status-info)] h-2 rounded-full"
            style={{ width: `${progreso}%` }}
          ></div>
        </div>
        <p className="text-caption text-[var(--text-muted)] mt-2 text-right">
          {documentosAprobados}/{expediente.documentos.length} listos
        </p>
      </div>

      {error && (
        <div className="bg-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] p-4 rounded-md border border-[var(--status-error)] text-cuerpo flex items-start gap-4">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p>
            <strong>Error: </strong>
            {error}
          </p>
        </div>
      )}

      {expediente.estado === "EN_PREPARACION" && (
        <div className="bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)] border border-[var(--border-default)] dark:border-[var(--border-default)] rounded-md p-6 space-y-6">
          <div>
            <h2 className="font-semibold text-titulo text-[var(--text-primary)] dark:text-[var(--text-primary)]">
              Ingreso a Dirección de Obras
            </h2>
            <p className="text-cuerpo text-[var(--text-muted)] dark:text-[var(--text-secondary)] mt-2">
              Registra la fecha en que el expediente físico/digital fue
              ingresado para empezar a computar los plazos legales
              automáticamente.
            </p>
          </div>
          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
            <div>
              <label htmlFor="expediente-dom-municipalidad" className="block text-cuerpo font-semibold text-[var(--text-primary)] mb-2">
                Municipalidad
              </label>
              <input id="expediente-dom-municipalidad"
                type="text"
                value={municipalidad}
                onChange={(e) => setMunicipalidad(e.target.value)}
                placeholder="Ej: Las Condes"
                className="w-full bg-transparent border border-[var(--border-default)] dark:border-[var(--border-default)] p-2 text-cuerpo rounded-md text-[var(--text-primary)] dark:text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--primary-glow)]"
              />
            </div>
            <div>
              <label htmlFor="expediente-dom-n-de-expediente-municipal-opcional" className="block text-cuerpo font-semibold text-[var(--text-primary)] mb-2">
                N° de expediente municipal (opcional)
              </label>
              <input id="expediente-dom-n-de-expediente-municipal-opcional"
                type="text"
                value={numeroExpediente}
                onChange={(e) => setNumeroExpediente(e.target.value)}
                placeholder="Ej: 1234/2026"
                className="w-full bg-transparent border border-[var(--border-default)] dark:border-[var(--border-default)] p-2 text-cuerpo rounded-md text-[var(--text-primary)] dark:text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--primary-glow)]"
              />
            </div>
            <div>
              <label htmlFor="expediente-dom-fecha-de-ingreso-dom" className="block text-cuerpo font-semibold text-[var(--text-primary)] mb-2">
                Fecha de Ingreso DOM
              </label>
              <input id="expediente-dom-fecha-de-ingreso-dom"
                type="date"
                value={fechaIngreso}
                onChange={(e) => setFechaIngreso(e.target.value)}
                className="w-full bg-transparent border border-[var(--border-default)] dark:border-[var(--border-default)] p-2 text-cuerpo rounded-md text-[var(--text-primary)] dark:text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--primary-glow)]"
              />
            </div>
          </div>
          <button
            onClick={ingresar}
            className="bg-[var(--status-info)] text-[var(--bg-surface)] px-4 py-4 text-cuerpo font-semibold rounded-md hover:brightness-110 transition-colors w-full"
          >
            Registrar Ingreso y Calcular Plazo Ley 21.718
          </button>
        </div>
      )}

      {expediente.estado !== "EN_PREPARACION" && (
        <div className="bg-[var(--bg-surface)] dark:bg-[var(--bg-surface)] border border-[var(--border-default)] dark:border-[var(--border-default)] rounded-md p-6 space-y-4">
          <h2 className="font-semibold text-titulo text-[var(--text-primary)] dark:text-[var(--text-primary)]">
            Seguimiento Ley 21.718
          </h2>
          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-6 text-cuerpo">
            <div className="space-y-2">
              <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] block">
                Fecha de Ingreso
              </span>
              <span className="font-mono tabular-nums text-[var(--text-primary)] dark:text-[var(--text-primary)]">
                {expediente.fechaIngreso}
              </span>
              <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] block mt-4">
                Municipalidad
              </span>
              <span className="font-semibold text-[var(--text-primary)] dark:text-[var(--text-primary)]">
                {expediente.municipalidad}
              </span>
              <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] block mt-4">
                N° de expediente municipal
              </span>
              <span className="font-mono tabular-nums text-[var(--text-primary)] dark:text-[var(--text-primary)]">
                {expediente.numeroExpediente ?? "Sin asignar"}
              </span>
            </div>
            <div className="space-y-2 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-6 rounded-md border border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--status-error)]" />
                <span className="text-[var(--status-error)] font-semibold uppercase tracking-wide text-caption">
                  Vencimiento Legal Pronunciamiento
                </span>
              </div>
              <span className="text-[var(--status-error)] text-titulo font-mono tabular-nums font-bold">
                {expediente.fechaVencimientoLegal
                  ? formatFechaConOpciones(
                      parsearFechaLocal(expediente.fechaVencimientoLegal),
                    )
                  : "N/A"}
              </span>
              <span className="text-[var(--text-muted)] text-caption">
                ({plazoLegalDias(expediente.tipoPermiso)} días corridos, Art. 118 LGUC)
              </span>
              <span className="text-[var(--text-muted)] text-caption">
                El silencio administrativo es negativo: no opera solo por el
                transcurso del plazo, hay que hacerlo valer por escrito.
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="font-semibold text-titulo text-[var(--text-primary)] border-b border-[var(--border-default)] pb-4">
          Checklist DOM
        </h2>
        <p style={{ color: "var(--text-muted)", fontSize: "var(--tipo-caption)" }}>
          El expediente de permisos y trámites de la obra se gestiona en{" "}
          <Link
            href={`/dashboard/proyectos/${proyectoId}/permisos`}
            className="font-semibold underline"
            style={{ color: "var(--primary)" }}
          >
            Permisos y trámites
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
