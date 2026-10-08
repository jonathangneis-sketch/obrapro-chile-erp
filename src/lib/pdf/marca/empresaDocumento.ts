/**
 * OBRAPRO CHILE — Datos de la empresa para el membrete de los documentos
 *
 * Todo documento exportable muestra arriba la empresa que lo emite: su logo
 * (el que sube en Empresa › Perfil), razón social, RUT y domicilio. Este
 * módulo arma esos datos desde el documento de la organización, igual en el
 * servidor y en el navegador, para que ningún generador tenga que hacerlo a
 * mano (y ninguno se olvide del logo).
 */

export interface EmpresaDocumento {
  nombre: string;
  rut: string;
  giro?: string;
  direccion?: string;
  comuna?: string;
  telefono?: string;
  email?: string;
  representante?: string;
  rutRepresentante?: string;
  cargoRepresentante?: string;
  /**
   * Logo listo para incrustar: data URL PNG/JPEG. Los PDF no aceptan SVG ni
   * WebP; el perfil de empresa ya lo convierte a PNG al subirlo.
   */
  logo?: string;
}

const texto = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

/** ¿Es un logo que react-pdf y jsPDF pueden dibujar directamente? */
export function esLogoIncrustable(v: unknown): v is string {
  return typeof v === "string" && /^data:image\/(png|jpe?g);base64,/i.test(v);
}

/**
 * Datos del membrete a partir del documento `organizaciones/{id}`.
 * `logoDocumento` (PNG ya procesado) tiene prioridad sobre `logo` (URL
 * antigua): una URL externa puede no estar disponible al momento de generar.
 */
export function empresaDocumentoDesdeOrganizacion(org: Record<string, unknown> | null | undefined): EmpresaDocumento {
  const o = org ?? {};
  return {
    nombre: texto(o.razonSocial) ?? texto(o.nombre) ?? "Empresa",
    rut: texto(o.rut) ?? "",
    giro: texto(o.giro),
    direccion: texto(o.direccion),
    comuna: texto(o.comuna),
    telefono: texto(o.telefono),
    email: texto(o.email),
    representante: texto(o.representanteLegal),
    rutRepresentante: texto(o.rutRepresentanteLegal),
    cargoRepresentante: texto(o.cargoRL),
    logo: esLogoIncrustable(o.logoDocumento) ? (o.logoDocumento as string) : undefined,
  };
}

/** Tamaño máximo del logo guardado en la organización (texto base64). */
export const LOGO_DOCUMENTO_MAX_CARACTERES = 350_000;
