"use client";

import React from "react";
import { AlertTriangle, Clock, Users } from "lucide-react";
import {
  FranjaKpi, GrillaAccesosRrhh, PanelRequierenAccion, ProximosVencimientos,
  type CeldaKpi,
} from "@/components/rrhh/hub/HubRrhh";
import { ACCESOS_MAS_RRHH, ACCESOS_PRINCIPALES_RRHH, resumirProximos } from "@/lib/rrhh/accesos";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { useAsistenciaHoy } from "@/hooks/useAsistenciaHoy";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";

const subcontratoRepo = new SubcontratoRepository();

/**
 * Centro de Operaciones de RRHH.
 *
 * Una sola pantalla para celular, tablet y escritorio: lo urgente (KPI y
 * alertas) arriba, los accesos a un toque y los vencimientos al final. En
 * escritorio las alertas pasan a una columna lateral. Ver
 * `components/rrhh/hub/HubRrhh.tsx`.
 */
export default function RrhhHubPage() {
  const { sesion } = useAuth();
  // null = cargando; "error" = la lectura falló (no se muestra un número falso).
  const [dotacion, setDotacion] = React.useState<number | null | "error">(null);
  const [subcontratos, setSubcontratos] = React.useState<number | null | "error">(null);
  const asistencia = useAsistenciaHoy();
  const vencimientos = useVencimientosRRHH();

  React.useEffect(() => {
    if (!sesion?.organizationId) return;

    rrhhDocumentosApplicationService.listTrabajadoresActivos(sesion.organizationId)
      .then((trabajadores) => setDotacion(trabajadores.length))
      .catch((e) => { console.error(e); setDotacion("error"); });

    subcontratoRepo.listByOrganizationFlat(sesion.organizationId)
      .then((subs) => setSubcontratos(subs.length))
      .catch((e) => { console.error(e); setSubcontratos("error"); });
  }, [sesion?.organizationId]);

  const valor = (v: number | null | "error") => (v === null ? "…" : v === "error" ? "N/D" : String(v));

  // «Sin marcaje»: el cero solo se muestra si la lectura funcionó (ver useAsistenciaHoy).
  const sinMarcaje = asistencia.loading ? "…" : !asistencia.disponible ? "N/D" : String(asistencia.sinMarca);
  const detalleMarcaje = asistencia.loading || !asistencia.disponible || asistencia.dotacionEsperada === 0
    ? undefined
    : `${asistencia.presentes}/${asistencia.dotacionEsperada} marcaron hoy`;

  const alertas = vencimientos.loading ? "…" : vencimientos.error ? "N/D" : String(vencimientos.pendientes);
  const proximos = resumirProximos(vencimientos.alertas);

  const kpis: CeldaKpi[] = [
    {
      href: "/dashboard/rrhh/trabajadores",
      icono: Users,
      valor: valor(dotacion),
      etiqueta: "Activos",
      detalle: subcontratos === null || subcontratos === "error" ? undefined : `${subcontratos} subcontrato${subcontratos === 1 ? "" : "s"}`,
    },
    {
      href: "/dashboard/rrhh/asistencia",
      icono: Clock,
      valor: sinMarcaje,
      etiqueta: "Sin marcaje",
      detalle: detalleMarcaje,
    },
    {
      href: "/dashboard/rrhh/vencimientos",
      icono: AlertTriangle,
      valor: alertas,
      etiqueta: "Alertas",
      detalle: vencimientos.pendientes > 0 ? `${vencimientos.trabajadoresAfectados} trabajador(es)` : undefined,
      alerta: !vencimientos.loading && !vencimientos.error && vencimientos.pendientes > 0,
    },
  ];

  return (
    <div className="flex min-h-full flex-col bg-[var(--bg-surface)] p-4 @md:p-6 @4xl:p-8">
      <div className="mx-auto w-full max-w-[1400px] space-y-4 @md:space-y-6">
        {/* Encabezado compacto */}
        <header className="flex items-center gap-3 border-b border-[var(--text-primary)] pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--text-primary)] bg-[var(--bg-base)]">
            <Users size={22} strokeWidth={1.75} className="text-[var(--text-primary)]" />
          </span>
          <div className="min-w-0">
            <h1 className="break-words font-mono text-[22px] @md:text-3xl @4xl:text-4xl font-black uppercase leading-tight tracking-tight text-[var(--text-primary)]">
              Recursos Humanos
            </h1>
            <p className="mt-0.5 font-mono text-[11px] @md:text-[12px] uppercase tracking-widest text-[var(--text-muted)]">
              Centro de operaciones
            </p>
          </div>
        </header>

        {/* En escritorio ancho: columna principal + columna lateral de alertas.
            En celular y tablet: una columna en orden KPI → alertas → accesos →
            vencimientos (el `contents` del contenedor lateral deja que sus hijos
            se ordenen con `order` entre los demás). */}
        <div className="grid gap-4 @md:gap-6 @5xl:grid-cols-[minmax(0,1fr)_360px] @5xl:items-start">
          <div className="order-1 min-w-0 @5xl:col-start-1 @5xl:row-start-1">
            <FranjaKpi celdas={kpis} />
          </div>

          <div className="contents @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1 @5xl:block @5xl:space-y-6">
            <div className="order-2 min-w-0">
              <PanelRequierenAccion datos={vencimientos} />
            </div>
            <div className="order-4 min-w-0">
              <ProximosVencimientos
                loading={vencimientos.loading}
                error={vencimientos.error}
                contratos={proximos.contratos}
                documentos={proximos.documentos}
              />
            </div>
          </div>

          <div className="order-3 min-w-0 @5xl:col-start-1 @5xl:row-start-2">
            <GrillaAccesosRrhh principales={ACCESOS_PRINCIPALES_RRHH} mas={ACCESOS_MAS_RRHH} />
          </div>
        </div>
      </div>
    </div>
  );
}
