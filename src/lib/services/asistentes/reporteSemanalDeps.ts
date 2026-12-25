/**
 * Reporte del domingo — dependencias de PRODUCCIÓN (Firestore Admin + Resend).
 *
 * Aparte del servicio para que este importe solo puertos y se pruebe sin
 * `firebase-admin`. SERVER-ONLY.
 */
import { devolverCuotaIA, consumirCuotaIA } from "@/lib/ai/asistentes/cuota";
import {
  leerNombreOrganizacion,
  listarObrasActivasConIA,
  reporteSemanalFuentesRepository,
  reporteSemanalRepository,
} from "@/lib/repositories/asistentes/ReporteSemanalAdminRepository";
import { correoReporteSemanal } from "@/lib/services/email/reporteSemanal";
import type { PuertoIA } from "@/lib/domain/asistentes/reporteSemanal";
import { ASISTENTE_REPORTE_SEMANAL, type DependenciasReporte, type ObraParaCron, type PuertoObrasCron } from "./reporteSemanalService";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export function origenApp(): string {
  return origenPublicoApp().replace(/\/+$/, "");
}

export function dependenciasReporteProduccion(): DependenciasReporte {
  return {
    fuentes: reporteSemanalFuentesRepository,
    reportes: reporteSemanalRepository,
    correo: correoReporteSemanal,
    appOrigin: origenApp(),
    nombreOrganizacion: leerNombreOrganizacion,
  };
}

/** Puerta de IA de una generación manual: la cuota ya la gestiona `crearRutaAsistente` (`consumirCuotaExtra`). */
export function puertaIAManual(p: {
  organizationId: string;
  uid: string;
  consumir: () => Promise<{ mes: string }>;
}): PuertoIA {
  return {
    consumir: p.consumir,
    devolver: (mes) => devolverCuotaIA({ organizationId: p.organizationId, asistente: ASISTENTE_REPORTE_SEMANAL, uid: p.uid, cantidad: 1, mes }),
  };
}

/** Obras del cron: en ejecución, de organizaciones con plan IA. La cuota se consume con uid `"cron"`. */
export const obrasCronProduccion: PuertoObrasCron = {
  async listar() {
    const orgs = await listarObrasActivasConIA();
    return orgs.flatMap((o) => o.obras.map((ob) => ({ organizationId: o.organizationId, proyectoId: ob.proyectoId, plan: o.plan })));
  },
  iaPara(o: ObraParaCron): PuertoIA {
    return {
      consumir: async () => {
        const e = await consumirCuotaIA({ organizationId: o.organizationId, plan: o.plan, asistente: ASISTENTE_REPORTE_SEMANAL, uid: "cron" });
        return { mes: e.mes };
      },
      devolver: (mes) => devolverCuotaIA({ organizationId: o.organizationId, asistente: ASISTENTE_REPORTE_SEMANAL, uid: "cron", cantidad: 1, mes }),
    };
  },
};
