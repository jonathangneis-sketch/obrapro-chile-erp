/**
 * OBRAPRO CHILE — Contrato Multi-Tenant (Fase 1 · Paso 2)
 *
 * REGLA DE ARQUITECTURA (PLAN_EJECUCION_FASE1.md §1):
 *   La tenancy del sistema se basa en `organizationId`, NUNCA en `uid`.
 *   Todo documento de negocio (proyectos, herramientas, recursos, config)
 *   debe llevar `organizationId`. El `uid` solo identifica a la persona
 *   dentro de `Organizacion.members`.
 *
 * Modelo Fase 1: cada usuario obtiene una organización personal
 * (`org_{uid}`) al primer login. La colaboración multi-miembro se habilita
 * en Fase 2+ sin cambiar este contrato.
 */

import type { RolObrasPro } from "@/types/core";

export type RolMiembro = "owner" | "editor" | "lector";

/**
 * Tipo de workspace:
 * - "personal" → espacio propio sin empresa formal (no requiere RUT)
 * - "empresa"  → espacio corporativo (RUT opcional, admite miembros/cargos)
 */
export type TipoOrganizacion = "personal" | "empresa";

export interface Organizacion {
  /** "org_" + uid del fundador (org personal) o uuid (empresa). */
  id: string;
  nombre: string;
  tipo: TipoOrganizacion;
  /** uid → rol. El fundador siempre es "owner". */
  members: Record<string, RolMiembro>;
  creadoEn: string; // ISO-8601
  creadoPor: string; // uid

  // Campos opcionales solo para workspaces de empresa
  rut?: string; // Ej: "76.543.210-K" — OPCIONAL, no bloquea creación
  razonSocial?: string; // Ej: "Constructora Alfa SpA"
  giro?: string; // Ej: "Construcción de edificios"
  logo?: string; // URL de imagen (antigua; los documentos usan logoDocumento)
  /**
   * Logo para documentos: PNG/JPEG en base64 procesado al subirlo en Empresa ›
   * Perfil (`lib/utils/logoEmpresa.ts`). Lo dibujan todos los PDF exportables
   * vía `empresaDocumentoDesdeOrganizacion`.
   */
  logoDocumento?: string;

  /**
   * Código de actividad económica del SII a nivel de organización — default
   * para todas las obras que no informan su propio
   * `Proyecto.codigoActividadSII` (ver `@/lib/domain/proyectos/models`). Lo
   * usa `PreviredService` para declarar la actividad económica de cada fila
   * del archivo Previred. Agregado 2026-08-21: antes no existía ningún
   * campo de actividad económica SII en el sistema (solo `giro`, texto libre
   * sin el código numérico que exige la declaración previsional).
   */
  codigoActividadSII?: string;

  /** Representante legal que firma contratos y finiquitos (Art. 10 N°1 CT). */
  representanteLegal?: string;
  rutRepresentanteLegal?: string;
  cargoRL?: string;

  /**
   * Parámetros previsionales del empleador (perfil de empresa), guardados
   * como texto tal como los escribe RRHH y leídos con
   * `parametrosEmpleadorDesdePerfil` (`@/lib/domain/hr/parametrosLiquidacion`):
   *   - organismoLey16744: "achs" | "museg" | "ist" | "isl"
   *   - tasaCotizacionAdicional: porcentaje, p. ej. "1,70" (DS 67)
   *   - cajaCompensacion: clave de la CCAF, vacío si no está afiliada
   */
  organismoLey16744?: string;
  tasaCotizacionAdicional?: string;
  cajaCompensacion?: string;

  /** Marca de organizaciones efímeras de sesiones invitadas. */
  esInvitado?: boolean;
}

/** Datos del formulario para crear un workspace de empresa. */
export interface EmpresaDatos {
  nombre: string;
  rut?: string;
  razonSocial?: string;
  giro?: string;
}

/**
 * Sesión expuesta por AuthContext una vez resuelta la organización.
 *
 * Arquitectura RBAC unificada (2026-07-21):
 *   - rolTenancy  → owner/editor/lector. Viene del JWT custom claim (Firestore Rules).
 *                   Se deriva de organizaciones/{orgId}.members[uid].
 *   - rolAplicacion → RolObrasPro (11 valores). Viene de usuarios/{uid}.rolAplicacion.
 *                   Se usa para show/hide de módulos en la UI (PERMISSIONS map).
 *
 * Campo `rol` (deprecated): alias de rolTenancy. Se mantiene por compatibilidad
 * con código existente — no agregar lógica nueva sobre él.
 */
export interface SesionActiva {
  uid: string;
  organizationId: string;
  /** Rol de tenancy: owner | editor | lector — del JWT claim. Firestore Rules lo usan. */
  rolTenancy: RolMiembro;
  /** Rol granular de aplicación: RolObrasPro — de usuarios/{uid}. UI (PERMISSIONS map). */
  rolAplicacion: RolObrasPro;
  /**
   * @deprecated Usar rolTenancy. Alias mantenido por compatibilidad con código existente.
   */
  rol: string;
}

/** Convención del id de la organización personal. */
export function orgPersonalId(uid: string): string {
  return `org_${uid}`;
}

/** ¿El rol permite escribir documentos de negocio? */
export function puedeEditar(rol: RolMiembro): boolean {
  return rol === "owner" || rol === "editor";
}
