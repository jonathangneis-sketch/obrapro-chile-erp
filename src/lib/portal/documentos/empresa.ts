/**
 * Documentos de la empresa que un trabajador puede ver desde el portal.
 *
 * `documentos_empresa` también guarda los certificados F30 (cumplimiento laboral
 * ante la Dirección del Trabajo): son para mandantes y fiscalizadores, no para el
 * trabajador, y no se publican aquí. Solo el reglamento interno y la póliza de la
 * mutual.
 */

import { claveDia, fechaLarga } from "@/lib/portal/fechas";

export const TIPOS_EMPRESA_PORTAL = ["riohs", "mutual"] as const;
export type TipoEmpresaPortal = (typeof TIPOS_EMPRESA_PORTAL)[number];

export const CATALOGO_EMPRESA_PORTAL: Record<TipoEmpresaPortal, { titulo: string; descripcion: string }> = {
  riohs: {
    titulo: "Reglamento interno (RIOHS)",
    descripcion: "Las reglas de la empresa sobre orden, higiene y seguridad. Incluye el protocolo contra el acoso laboral y sexual.",
  },
  mutual: {
    titulo: "Póliza de la mutual",
    descripcion: "La cobertura de tu empresa para accidentes del trabajo y enfermedades profesionales (Ley 16.744).",
  },
};

export function esTipoEmpresaPortal(valor: unknown): valor is TipoEmpresaPortal {
  return typeof valor === "string" && (TIPOS_EMPRESA_PORTAL as readonly string[]).includes(valor);
}

/**
 * Vigencia que declara la empresa. No se esconde un documento vencido (sigue
 * siendo el que hay): se avisa para que el trabajador pida la versión al día.
 */
export function textoVigencia(vencimiento: string | null, hoy: unknown = new Date()): string | null {
  const dia = claveDia(vencimiento);
  const hoyDia = claveDia(hoy);
  if (!dia || !hoyDia) return null;
  const fecha = fechaLarga(vencimiento, "");
  return dia < hoyDia
    ? `Venció el ${fecha}. Pide a Recursos Humanos la versión al día.`
    : `Vigente hasta el ${fecha}`;
}
