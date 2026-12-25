/**
 * Piezas puras del flujo "licitación ganada / propuesta aceptada -> proyecto".
 *
 * Sin Firebase: se usan solo en el servidor (usan `node:crypto`), pero se
 * pueden probar sin base de datos.
 */
import { createHash } from "node:crypto";
import { limpiarRut, normalizarRut } from "@/lib/rut";

export type TipoOrigenProyecto = "licitacion" | "propuesta" | "oportunidad";

/**
 * Id fijo del proyecto que nace de un origen. Al ser siempre el mismo para la
 * misma (organización, tipo, id), dos clics seguidos —o dos personas a la
 * vez— caen sobre el mismo documento y no se duplica la obra.
 * Incluye la organización: el mismo id de licitación pública en dos empresas
 * da dos proyectos distintos, nunca uno compartido.
 */
export function idProyectoDesdeOrigen(
  organizationId: string,
  tipo: TipoOrigenProyecto,
  origenId: string,
): string {
  const huella = createHash("sha256")
    .update(`${organizationId}\u0000${tipo}\u0000${origenId}`)
    .digest("hex");
  return `po_${huella.slice(0, 24)}`;
}

/** Nombre comparable: sin tildes, sin mayúsculas, sin espacios repetidos ni signos. */
export function normalizarNombreCliente(nombre: unknown): string {
  return String(nombre ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ClienteBuscable {
  id: string;
  razonSocial?: unknown;
  rut?: unknown;
  archivado?: unknown;
}

/**
 * Cliente del CRM que corresponde a un RUT o a un nombre. El RUT manda: se
 * compara sin puntos ni guion (así calza `76.123.456-0` con `76123456-0`).
 * Sin RUT coincidente se acepta un nombre idéntico (sin tildes ni mayúsculas).
 * Los clientes archivados no se reutilizan. El llamador pasa solo clientes de
 * la misma organización.
 */
export function buscarClienteCoincidente<T extends ClienteBuscable>(
  clientes: readonly T[],
  datos: { rut?: string; nombre?: string },
): T | undefined {
  const activos = clientes.filter((c) => c.archivado !== true);
  const rutBuscado = normalizarRut(datos.rut ?? "");
  if (rutBuscado) {
    const porRut = activos.find((c) => normalizarRut(c.rut) === rutBuscado);
    if (porRut) return porRut;
  }
  const nombre = normalizarNombreCliente(datos.nombre);
  if (!nombre) return undefined;
  return activos.find((c) => normalizarNombreCliente(c.razonSocial) === nombre);
}

/** RUT canónico (`12345678-5`) si es válido; `""` si falta o es inválido. */
export function rutParaGuardar(rut: unknown): string {
  if (!limpiarRut(rut)) return "";
  return normalizarRut(rut) ?? "";
}

/** ¿La propuesta está aceptada? Admite el vocabulario del cotizador y el del registro rápido. */
export function propuestaAceptada(estado: unknown): boolean {
  return estado === "APROBADA" || estado === "Aceptada";
}
