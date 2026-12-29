"use client";

/**
 * Filas de «Por resolver hoy» y la línea del encabezado del inicio.
 *
 * Reglas: una fila aparece solo si el rol abre su pantalla y el plan incluye el
 * módulo; su cifra sale de la misma función que usa esa pantalla; y lo que no
 * se pudo leer se dice, nunca se muestra como cero.
 */
import type React from "react";
import {
  CalendarClock,
  CalendarDays,
  ClipboardX,
  CreditCard,
  FlaskConical,
  Package,
  QrCode,
  ShoppingCart,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import type { AsistenciaHoy } from "@/hooks/useAsistenciaHoy";
import type { DashboardData } from "@/hooks/useDashboardData";
import type { FinanzasDashboard } from "@/hooks/useFinanzasDashboard";
import { usePorResolverHoy } from "@/hooks/usePorResolverHoy";
import type { RiesgosKPIs } from "@/hooks/useRiesgosKPIs";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";
import { resumirVencimientos } from "@/lib/services/vencimientosRRHHService";
import {
  CARGANDO,
  ERROR_LECTURA,
  leido,
  lineaPendientes,
  type Pendiente,
} from "@/lib/domain/inicio/porResolverHoy";
import { usePuedeResolver } from "./AccionesInicio";

const RUTA_COBROS = "/dashboard/finanzas/cxc";
const RUTA_COMPRAS = "/dashboard/abastecimiento/ordenes-compra?tab=pendientes";
const RUTA_BODEGA = "/dashboard/abastecimiento/bodega-central";
const RUTA_VENCIMIENTOS = "/dashboard/rrhh/vencimientos";

export interface FilaPorResolver extends Pendiente {
  id: string;
  icono: React.ElementType;
  etiqueta: string;
  detalle?: string;
  href: string;
}

export function useFilasPorResolver({
  tablero,
  finanzas,
  riesgos,
  asistencia,
}: {
  tablero: DashboardData;
  finanzas: FinanzasDashboard;
  riesgos: RiesgosKPIs;
  asistencia: AsistenciaHoy;
}): { filas: FilaPorResolver[]; lineaOperativa: string } {
  const {
    alertasPlazos,
    plazosDisponibles,
    partesDiariosPendientes,
    partesDiariosDisponibles,
    primerPartePendiente,
    idsTodasLasObras,
  } = tablero;
  const puedeResolver = usePuedeResolver();
  const { loading: planSinResolver, error: planConError } = usePlanCompartido();
  const vencimientos = useVencimientosRRHH(puedeResolver(RUTA_VENCIMIENTOS));
  // El stock se revisa en la obra activa, la misma que abre Bodega central. La
  // guardada en el navegador puede ser de otra empresa: solo vale si es de esta.
  const { activeProject } = useProject();
  const obraStock =
    activeProject && idsTodasLasObras.includes(activeProject.id) && puedeResolver(RUTA_BODEGA)
      ? activeProject
      : null;
  // Las probetas se revisan en la misma obra activa.
  const obraCalidad =
    activeProject &&
    idsTodasLasObras.includes(activeProject.id) &&
    puedeResolver(`/dashboard/proyectos/${activeProject.id}/calidad`)
      ? activeProject
      : null;
  const { compras, stockCritico, probetas } = usePorResolverHoy({
    leerCompras: puedeResolver(RUTA_COMPRAS),
    obraStockId: obraStock?.id ?? null,
    obraCalidadId: obraCalidad?.id ?? null,
  });

  const niveles = resumirVencimientos(vencimientos.alertas);
  const desgloseVencimientos = [
    niveles.vencidos > 0 && `${niveles.vencidos} ${niveles.vencidos === 1 ? "vencido" : "vencidos"}`,
    niveles.criticos > 0 && `${niveles.criticos} ${niveles.criticos === 1 ? "crítico" : "críticos"}`,
    niveles.urgentes > 0 && `${niveles.urgentes} ${niveles.urgentes === 1 ? "urgente" : "urgentes"}`,
  ].filter(Boolean);
  const { ncrPendientes, obraPrincipal: obraNcr, obrasConNcr, incompleto: riesgosIncompletos } = riesgos;
  const obrasConPlazo = new Set(alertasPlazos.map((a) => a.proyectoId)).size;
  const ncrSinLeer = riesgosIncompletos && ncrPendientes === 0;

  // «Por resolver hoy»: cada fila abre la pantalla donde se resuelve y muestra
  // la cifra de esa pantalla. Las observaciones de terreno no van: todavía no
  // hay una pantalla que las liste ni las cierre.
  const filas = (
    [
      {
        id: "cobros",
        icono: CreditCard,
        etiqueta: "Cobros vencidos",
        nombre: ["cobro vencido", "cobros vencidos"],
        lectura: !finanzas.error && finanzas.cobrosVencidos !== null ? leido(finanzas.cobrosVencidos) : ERROR_LECTURA,
        href: RUTA_COBROS,
      },
      {
        id: "compras",
        icono: ShoppingCart,
        etiqueta: "Compras por aprobar",
        nombre: ["compra por aprobar", "compras por aprobar"],
        lectura: compras,
        href: RUTA_COMPRAS,
      },
      obraStock && {
        id: "stock",
        icono: Package,
        etiqueta: "Stock crítico en bodega",
        detalle: `Solo la obra activa: ${obraStock.nombre}`,
        nombre: ["material con stock crítico", "materiales con stock crítico"],
        lectura: stockCritico,
        href: RUTA_BODEGA,
      },
      {
        id: "vencimientos",
        icono: CalendarClock,
        etiqueta: "Documentos y plazos de RR.HH.",
        detalle: desgloseVencimientos.join(" · ") || undefined,
        nombre: ["vencimiento de RR.HH.", "vencimientos de RR.HH."],
        lectura: vencimientos.loading
          ? CARGANDO
          : vencimientos.error
            ? ERROR_LECTURA
            : leido(vencimientos.pendientes),
        href: RUTA_VENCIMIENTOS,
      },
      asistencia.disponible && {
        id: "asistencia",
        icono: QrCode,
        etiqueta: "Sin marca de asistencia hoy",
        nombre: ["trabajador sin marca", "trabajadores sin marca"],
        lectura: asistencia.loading ? CARGANDO : leido(asistencia.sinMarca),
        href: "/dashboard/rrhh/asistencia",
      },
      // Sin lectura de trámites no se afirma "0 plazos": la fila se oculta.
      plazosDisponibles && {
        id: "dom",
        icono: CalendarDays,
        etiqueta: "Plazos DOM por vencer (≤ 15 días)",
        detalle: obrasConPlazo > 1 ? `En ${obrasConPlazo} obras; se abre la más urgente` : undefined,
        nombre: ["plazo DOM por vencer", "plazos DOM por vencer"],
        lectura: leido(alertasPlazos.length),
        href: alertasPlazos[0]
          ? `/dashboard/proyectos/${alertasPlazos[0].proyectoId}/permisos`
          : "/dashboard/proyectos",
      },
      partesDiariosDisponibles && {
        id: "partes",
        icono: CalendarDays,
        etiqueta: "Reportes diarios sin cierre",
        detalle: partesDiariosPendientes > 1 ? "Se abre el más reciente" : undefined,
        nombre: ["reporte diario sin cierre", "reportes diarios sin cierre"],
        lectura: leido(partesDiariosPendientes),
        href: primerPartePendiente
          ? `/dashboard/proyectos/${primerPartePendiente.proyectoId}/ejecucion/parte-diario?fecha=${primerPartePendiente.fecha}`
          : "/dashboard/proyectos",
      },
      {
        id: "ncr",
        icono: ClipboardX,
        etiqueta: "No conformidades sin cerrar",
        detalle:
          [
            obrasConNcr > 1 && obraNcr
              ? `En ${obrasConNcr} obras; se abre la que tiene más (${obraNcr.cantidad})`
              : null,
            riesgosIncompletos && !ncrSinLeer ? "conteo parcial" : null,
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        nombre: ["no conformidad", "no conformidades"],
        lectura: riesgos.loading ? CARGANDO : ncrSinLeer ? ERROR_LECTURA : leido(ncrPendientes),
        href: obraNcr
          ? `/dashboard/proyectos/${obraNcr.proyectoId}/calidad`
          : "/dashboard/proyectos",
      },
      obraCalidad && {
        id: "probetas",
        icono: FlaskConical,
        etiqueta: "Probetas por ensayar o sin resultado",
        detalle: `Solo la obra activa: ${obraCalidad.nombre}`,
        nombre: ["probeta pendiente", "probetas pendientes"],
        lectura: probetas,
        href: `/dashboard/proyectos/${obraCalidad.id}/calidad?tab=hormigones`,
      },
    ] as (FilaPorResolver | false | null)[]
  ).filter((f): f is FilaPorResolver => !!f && puedeResolver(f.href));

  // Línea del encabezado: sale de las mismas filas, sin inventar urgencia ni calma.
  const lineaOperativa = lineaPendientes(filas, {
    cargando: planSinResolver && !planConError,
    // Filas ocultas porque su lectura falló: tampoco permiten decir «sin pendientes».
    incompleto:
      !!planConError ||
      (puedeResolver("/dashboard/proyectos") && (!plazosDisponibles || !partesDiariosDisponibles)) ||
      (puedeResolver("/dashboard/rrhh/asistencia") && !asistencia.disponible),
  });

  return { filas, lineaOperativa };
}
