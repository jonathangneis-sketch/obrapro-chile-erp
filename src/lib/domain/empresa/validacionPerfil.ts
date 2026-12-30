/**
 * Validación del Perfil de empresa (pantalla Empresa > Perfil de la Empresa).
 *
 * ── Por qué existe (30-dic-2026) ─────────────────────────────────────────────
 * Antes la pantalla exigía razón social y RUT válido para guardar CUALQUIER
 * cambio. Una empresa recién creada (sin RUT todavía, o con la organización
 * personal, que nace con un marcador sin dígitos en el RUT) no podía guardar el correo de RR.HH., y
 * se quedaba sin los avisos de vencimientos y plazos legales.
 *
 * Ahora la identificación (razón social + RUT) es obligatoria solo cuando la
 * empresa YA tiene un RUT guardado o el usuario escribe uno. Si no hay RUT ni
 * guardado ni escrito, se guardan los datos de contacto y el correo de RR.HH.
 * y la identificación queda pendiente.
 *
 * Lo que NO cambia:
 *  - Un RUT escrito siempre se valida con el módulo 11 (`esRutValido`).
 *  - Un RUT guardado no se puede borrar desde esta pantalla.
 *  - El RUT se sigue cambiando solo por `PUT /api/org/rut` (unicidad en
 *    `rut_empresas`); este módulo no escribe nada.
 *  - Los formatos de correo, sitio web, logo, código SII y tasa se validan igual.
 *
 * Puro: sin Firebase ni React, para probarlo en Vitest.
 */
import { esRutValido, limpiarRut } from "@/lib/rut";
import { porcentajeAFraccion } from "@/lib/domain/hr/parametrosLiquidacion";
import { TASA_MUTUAL_ADICIONAL_TOPE } from "@/lib/domain/hr/previredIndicadores";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Campos del perfil que se validan (todos texto, como en el formulario). */
export interface PerfilEmpresaValidable {
  razonSocial: string;
  rut: string;
  codigoActividadSII: string;
  email: string;
  emailRrhh: string;
  website: string;
  logo: string;
  rutRepresentanteLegal: string;
  tasaCotizacionAdicional: string;
}

export interface ResultadoValidacionPerfil {
  /** Primer error que impide guardar, o null si se puede guardar. */
  error: string | null;
  /**
   * true si se guarda sin razón social o sin RUT (solo contacto y correo de
   * RR.HH.). La pantalla lo avisa para que la empresa los complete después.
   */
  identificacionPendiente: boolean;
}

/** ¿El valor no trae RUT? Vacío o sin dígitos (la organización personal nace con un marcador así). */
export function sinRut(valor: unknown): boolean {
  return limpiarRut(valor) === "";
}

export function esCorreoConFormato(valor: string): boolean {
  return EMAIL_REGEX.test(valor.trim());
}

/** Solo http(s): el logo/sitio se pintan en PDFs y enlaces, no se acepta javascript: ni data:. */
export function esUrlHttp(valor: string): boolean {
  try {
    const u = new URL(valor);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Valida el perfil antes de guardar.
 * @param rutGuardado RUT que la organización tiene hoy en Firestore (vacío o marcador sin dígitos si no tiene).
 */
export function validarPerfilEmpresa(
  d: PerfilEmpresaValidable,
  rutGuardado: string,
): ResultadoValidacionPerfil {
  const fallo = (error: string): ResultadoValidacionPerfil => ({ error, identificacionPendiente: false });

  const tieneRutGuardado = !sinRut(rutGuardado);
  const rutEscrito = !sinRut(d.rut);
  const razonSocial = d.razonSocial.trim();

  if (tieneRutGuardado || rutEscrito) {
    // Identificación obligatoria: igual que antes del 30-dic-2026.
    if (!razonSocial) return fallo("La razón social es obligatoria.");
    if (!esRutValido(d.rut)) {
      return fallo("El RUT de la empresa no es válido (revisa el dígito verificador).");
    }
  } else if (d.rut.trim() && d.rut.trim() !== rutGuardado.trim()) {
    // Escribió algo que no tiene ni un dígito: no se guarda como si fuera RUT
    // (el marcador con que nace la organización personal se deja pasar).
    return fallo("El RUT de la empresa no es válido (revisa el dígito verificador).");
  }

  // El SII codifica la actividad económica en 6 dígitos (F29 / DTE).
  if (d.codigoActividadSII.trim() && !/^\d{6}$/.test(d.codigoActividadSII.trim())) {
    return fallo("El código de actividad económica del SII debe tener 6 dígitos.");
  }
  if (d.email.trim() && !esCorreoConFormato(d.email)) return fallo("El correo comercial no es válido.");
  if (d.emailRrhh.trim() && !esCorreoConFormato(d.emailRrhh)) return fallo("El correo de RR.HH. no es válido.");
  if (d.website.trim() && !esUrlHttp(d.website.trim())) return fallo("El sitio web debe comenzar con http:// o https://.");
  if (d.logo.trim() && !esUrlHttp(d.logo.trim())) return fallo("La URL del logo debe comenzar con http:// o https://.");
  if (d.rutRepresentanteLegal.trim() && !esRutValido(d.rutRepresentanteLegal)) {
    return fallo("El RUT del representante legal no es válido (revisa el dígito verificador).");
  }
  if (d.tasaCotizacionAdicional.trim()) {
    const f = porcentajeAFraccion(d.tasaCotizacionAdicional);
    if (f === null || f < 0 || f > TASA_MUTUAL_ADICIONAL_TOPE) {
      return fallo(
        `La cotización adicional diferenciada debe estar entre 0% y ${(TASA_MUTUAL_ADICIONAL_TOPE * 100).toLocaleString("es-CL")}% (DS 67).`,
      );
    }
  }

  return {
    error: null,
    identificacionPendiente: !(tieneRutGuardado || rutEscrito),
  };
}
