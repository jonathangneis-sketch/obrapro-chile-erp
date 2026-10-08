/**
 * Membrete de la empresa de la sesión, disponible para los generadores jsPDF
 * del navegador (memorias técnicas, presupuestos, APU) sin tener que pasarlo
 * a mano por cada una de sus decenas de llamadas.
 *
 * Lo registra `RegistroEmpresaDocumentos` al cargar el panel y Empresa ›
 * Perfil al cambiar el logo. SOLO navegador: en el servidor una variable de
 * módulo es compartida entre organizaciones, así que allí siempre devuelve
 * `undefined` y las rutas deben pasar la empresa explícitamente.
 */
import type { EmpresaDocumento } from "./empresaDocumento";

let actual: EmpresaDocumento | undefined;

export function registrarEmpresaDocumentos(empresa: EmpresaDocumento | undefined): void {
  if (typeof window === "undefined") return;
  actual = empresa;
}

export function empresaDocumentosActual(): EmpresaDocumento | undefined {
  if (typeof window === "undefined") return undefined;
  return actual;
}
