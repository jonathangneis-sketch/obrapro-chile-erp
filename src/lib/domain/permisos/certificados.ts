/**
 * Certificados de especialidades de una obra (registro propio; ObraPro no los
 * tramita ni los emite).
 *
 * Denominación de TE1 y TC6 leída en la SEC, «¿Qué trámites puedo realizar?»
 * (29-dic-2026): https://www.sec.cl/area-instaladores/e-declarador/
 */
export interface SugerenciaCertificado {
  tipo: string;
  especialidad: string;
  descripcion?: string;
}

/** Lista corta de partida: el tipo es texto libre y se puede escribir otro. */
export const TIPOS_CERTIFICADO: readonly SugerenciaCertificado[] = [
  { tipo: "TE1", especialidad: "Electricidad", descripcion: "Declaración de instalaciones eléctricas interiores" },
  { tipo: "TC6", especialidad: "Gas", descripcion: "Declaración de instalaciones interiores de gas" },
  { tipo: "Dotación de agua y alcantarillado", especialidad: "Agua potable y alcantarillado" },
  { tipo: "Ascensores", especialidad: "Ascensores" },
];

export interface CertificadoObra {
  id: string;
  proyectoId: string;
  organizationId: string;
  tipo: string;
  especialidad: string;
  /** N° de certificado o folio. */
  numero?: string;
  /** Instalador o entidad que lo entrega. */
  emisor?: string;
  fechaEmision?: string; // YYYY-MM-DD
  fechaVencimiento?: string; // YYYY-MM-DD
  partidaId?: string;
  /** Código y nombre de la partida al momento de elegirla. */
  partidaNombre?: string;
  creadoPor: string;
  creadoEn: string; // ISO
  actualizadoEn: string; // ISO
}

export type DatosCertificado = Pick<
  CertificadoObra,
  | "tipo"
  | "especialidad"
  | "numero"
  | "emisor"
  | "fechaEmision"
  | "fechaVencimiento"
  | "partidaId"
  | "partidaNombre"
>;

export type EstadoCertificado = "pendiente" | "vigente" | "por_vencer" | "vencido";

export const NOMBRE_ESTADO_CERTIFICADO: Record<EstadoCertificado, string> = {
  pendiente: "Pendiente",
  vigente: "Vigente",
  por_vencer: "Por vencer",
  vencido: "Vencido",
};

export const DIAS_AVISO_CERTIFICADO = 30;

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Día calendario como número (UTC, sin horas); null si la fecha no existe. */
function dia(fecha: string | undefined): number | null {
  const m = FECHA.exec(fecha ?? "");
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === fecha ? d.getTime() / 86_400_000 : null;
}

/**
 * Sin número o sin fecha de emisión todavía no hay certificado: «pendiente».
 * El día del vencimiento aún está vigente (por vencer). `hoy` en YYYY-MM-DD.
 */
export function estadoCertificado(
  c: Pick<CertificadoObra, "numero" | "fechaEmision" | "fechaVencimiento">,
  hoy: string,
): EstadoCertificado {
  if (!c.numero?.trim() || dia(c.fechaEmision) === null) return "pendiente";
  const vence = dia(c.fechaVencimiento);
  const h = dia(hoy);
  if (vence === null || h === null) return "vigente";
  if (vence < h) return "vencido";
  return vence - h <= DIAS_AVISO_CERTIFICADO ? "por_vencer" : "vigente";
}

export function validarCertificado(
  c: Partial<DatosCertificado>,
  hoy: string,
): Partial<Record<keyof DatosCertificado, string>> {
  const e: Partial<Record<keyof DatosCertificado, string>> = {};
  if (!c.tipo?.trim()) e.tipo = "Indica el tipo de certificado.";
  if (!c.especialidad?.trim()) e.especialidad = "Indica la especialidad.";
  if (c.fechaEmision) {
    if (dia(c.fechaEmision) === null) e.fechaEmision = "Fecha de emisión inválida.";
    else if (c.fechaEmision > hoy) e.fechaEmision = "La emisión no puede ser una fecha futura.";
  }
  if (c.fechaVencimiento) {
    if (dia(c.fechaVencimiento) === null) e.fechaVencimiento = "Fecha de vencimiento inválida.";
    else if (c.fechaEmision && c.fechaVencimiento < c.fechaEmision)
      e.fechaVencimiento = "No puede ser anterior a la emisión.";
  }
  return e;
}

const PESO: Record<EstadoCertificado, number> = { vencido: 0, por_vencer: 1, pendiente: 2, vigente: 3 };

/** Primero lo que hay que atender; a igual estado, por especialidad y tipo. */
export function ordenarCertificados<T extends CertificadoObra>(lista: readonly T[], hoy: string): T[] {
  return [...lista].sort(
    (a, b) =>
      PESO[estadoCertificado(a, hoy)] - PESO[estadoCertificado(b, hoy)] ||
      `${a.especialidad} ${a.tipo}`.localeCompare(`${b.especialidad} ${b.tipo}`, "es"),
  );
}
