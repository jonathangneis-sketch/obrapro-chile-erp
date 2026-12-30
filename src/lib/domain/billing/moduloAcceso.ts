/**
 * ObraPro — ¿el PLAN de la organización habilita este módulo?
 *
 * Complementa al RBAC, no lo reemplaza. Son dos preguntas distintas que hasta
 * ahora se confundían en una sola:
 *
 *   · RBAC (`PERMISSIONS` / `rolAplicacion`) → "¿ESTA PERSONA puede entrar?"
 *   · Plan (este archivo)                    → "¿ESTA EMPRESA lo contrató?"
 *
 * Hasta sep-2026 solo existía la primera. El efecto era que una organización en
 * plan gratuito podía operar nómina, liquidaciones, CxC/CxP y tesorería
 * completas con solo asignarse el rol correspondiente: los módulos que el
 * catálogo vende como exclusivos de Pro estaban, en los hechos, incluidos en el
 * plan de $0.
 *
 * ── Criterio deliberado: se bloquea ESCRITURA, no lectura ───────────────────
 * Una empresa que baja de plan (o cuya suscripción vence) debe seguir viendo y
 * exportando sus propios datos: liquidaciones, contratos y finiquitos son
 * documentos laborales que la Dirección del Trabajo puede exigir, y retenerlos
 * detrás de un cobro es a la vez indefendible y riesgoso. Lo que se corta es la
 * capacidad de SEGUIR OPERANDO el módulo sin pagarlo.
 */

import { planLimits, type ModulosPlan, type Plan } from "@/types/billing";

export type ModuloPlan = keyof ModulosPlan;

/** Nombre legible del módulo, para mensajes de error y de UI. */
export const NOMBRE_MODULO: Record<ModuloPlan, string> = {
  rrhh: "Capital Humano",
  finanzas: "Finanzas y Tesorería",
  abastecimiento: "Abastecimiento",
  activos: "Activos y Maquinaria",
  bi: "Reportes y BI",
};

/** ¿El plan indicado incluye el módulo? Desconocido → se trata como `free`. */
export function planIncluyeModulo(
  plan: Plan | string | undefined,
  modulo: ModuloPlan,
): boolean {
  return planLimits(plan).modulos[modulo];
}

/**
 * Mensaje único para cuando el plan no alcanza. Se usa igual en las respuestas
 * de API y en la UI, para que el usuario lea lo mismo en los dos lados y sepa
 * que le falta CONTRATAR, no que le falten permisos — son cosas distintas y
 * confundirlas manda a la gente a pedirle al administrador algo que el
 * administrador no puede darle.
 */
export function mensajeModuloNoIncluido(modulo: ModuloPlan): string {
  return (
    `${NOMBRE_MODULO[modulo]} no está incluido en el plan actual de tu ` +
    `organización. Puedes seguir consultando y exportando la información ya ` +
    `registrada; para volver a operar el módulo hay que actualizar el plan.`
  );
}

/** Para pantallas de obra que usan la lista de trabajadores sin depender de ella. */
export const AVISO_DOTACION_SIN_PLAN =
  "La lista de trabajadores viene con Capital Humano (recursos humanos), que tu plan no incluye.";

/**
 * Colección de Firestore → módulo que la cubre.
 *
 * Es el espejo en TypeScript del mismo mapa que vive en `firestore.rules`
 * (`moduloDeColeccion`). Si se agrega una colección a uno, va también al otro:
 * las reglas son el candado real para el acceso directo desde el navegador, y
 * este mapa es el que usan las rutas de API.
 */
const MODULO_POR_COLECCION: Record<string, ModuloPlan> = {
  // Capital Humano
  liquidaciones_sueldo: "rrhh",
  contratos_trabajo: "rrhh",
  finiquitos: "rrhh",
  trabajadores: "rrhh",
  vacaciones: "rrhh",
  asistencia_diaria: "rrhh",
  rrhh_seguridad: "rrhh",
  rrhh_lre_exports: "rrhh",
  rrhh_tratos: "rrhh",
  rrhh_produccion: "rrhh",
  sence_capacitaciones: "rrhh",
  documentos_empresa: "rrhh",
  rrhh_periodos_cerrados: "rrhh",
  rrhh_ausencias: "rrhh",
  cphs_registro: "rrhh",
  cphs_actas: "rrhh",
  // Finanzas y Tesorería
  finanzas_facturacion: "finanzas",
  finanzas_cuentas_bancarias: "finanzas",
  finanzas_movimientos_bancarios: "finanzas",
  finanzas_presupuestos: "finanzas",
  cuentas_por_cobrar: "finanzas",
  finanzas_notas_dte: "finanzas",
  // Abastecimiento
  ordenes_compra: "abastecimiento",
  solicitudes_materiales: "abastecimiento",
  cotizaciones: "abastecimiento",
  subcontratos: "abastecimiento",
  // Activos
  activos_inventario: "activos",
  activos_maquinaria: "activos",
  activos_traslados: "activos",
  mantenciones: "activos",
};

/** Módulo que cubre una colección, o `null` si no está sujeta a plan. */
export function moduloDeColeccion(collectionId: string): ModuloPlan | null {
  return MODULO_POR_COLECCION[collectionId] ?? null;
}
