/**
 * OBRAPRO CHILE — Lecturas de nómina para archivos previsionales (Admin SDK).
 *
 * SERVER-ONLY. Nunca importar desde un componente `"use client"`: arrastra
 * `firebase-admin`, que no puede empaquetarse para el navegador.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────
 * `HRRepository`, `RRHHDocumentosRepository` y `ProjectRepository` usan el SDK
 * de CLIENTE (`@/lib/firebase`). Ese SDK obtiene sus credenciales de la sesión
 * del navegador, y `firebase.ts` lo dice explícito: «Si no hay window, dejamos
 * authInstance = undefined». En un route handler no hay window, así que sus
 * consultas salían SIN autenticar, Firestore las rechazaba con
 * PERMISSION_DENIED y el `catch` de la ruta lo convertía en un 500 genérico.
 *
 * El síntoma que esto arregla: `POST /api/integraciones/previred/generate`
 * —el trámite mensual obligatorio— fallaba siempre con "No se pudo generar el
 * archivo" sin explicar por qué. El bug pasó desapercibido porque
 * `PreviredService` también se importa desde una página cliente, donde el
 * mismo código SÍ funciona.
 *
 * ── Regla de multi-tenancy ──────────────────────────────────────────────
 * El Admin SDK SALTA las Firestore Rules. Eso significa que el filtro
 * `where("organizationId", "==", ...)` de cada método no es una optimización:
 * es la ÚNICA barrera entre los datos de dos empresas. No agregar acá ningún
 * método que lea sin acotar por organización.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";

const LIQUIDACIONES = "liquidaciones_sueldo";
const TRABAJADORES = "trabajadores";
const CONTRATOS = "contratos_trabajo";
const PROYECTOS = "proyectos";

/**
 * Tope de seguridad para las lecturas de nómina completa. Coincide con el
 * `limit(500)` que ya usaba `HRRepository.listLiquidacionesPorPeriodo`: una
 * organización con más de 500 liquidaciones en un mismo período necesita
 * paginación, no un límite mayor a ciegas.
 */
const TOPE_NOMINA = 500;

export class NominaAdminRepository {
  /** Liquidaciones de un período completo (todas las de la organización). */
  async listLiquidacionesPorPeriodo(
    organizationId: string,
    periodo: string,
  ): Promise<LiquidacionSueldo[]> {
    const snap = await adminDb()
      .collection(LIQUIDACIONES)
      .where("organizationId", "==", organizationId)
      .where("periodo", "==", periodo)
      .limit(TOPE_NOMINA)
      .get();
    return snap.docs.map((d) => d.data() as LiquidacionSueldo);
  }

  /** Nómina completa de la organización (activos e inactivos). */
  async listTrabajadores(organizationId: string): Promise<Trabajador[]> {
    const snap = await adminDb()
      .collection(TRABAJADORES)
      .where("organizationId", "==", organizationId)
      .get();
    return snap.docs.map((d) => ({ ...(d.data() as Trabajador), id: d.id }));
  }

  /**
   * Contratos de la organización. Se traen TODOS (incluidos los históricos)
   * a propósito: el archivo Previred de un mes anterior necesita el contrato
   * vigente EN ESE PERÍODO, no el vigente hoy.
   */
  async listContratos<T>(organizationId: string): Promise<T[]> {
    const snap = await adminDb()
      .collection(CONTRATOS)
      .where("organizationId", "==", organizationId)
      .get();
    return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
  }

  /** Obras de la organización — aportan el código de actividad SII por faena. */
  async listProyectos(organizationId: string): Promise<ProjectRecord[]> {
    const snap = await adminDb()
      .collection(PROYECTOS)
      .where("organizationId", "==", organizationId)
      .get();
    return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as ProjectRecord);
  }

  /** Caja de Compensación del perfil de la empresa; `undefined` si no está afiliada. */
  async getCajaCompensacion(organizationId: string): Promise<string | undefined> {
    const snap = await adminDb().collection("organizaciones").doc(organizationId).get();
    const caja: unknown = snap.data()?.cajaCompensacion;
    return typeof caja === "string" && caja.trim() ? caja.trim() : undefined;
  }
}

export const nominaAdminRepository = new NominaAdminRepository();
