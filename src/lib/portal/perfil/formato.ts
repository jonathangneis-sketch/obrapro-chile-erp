/** Textos legibles para los datos de la ficha. Funciones puras. */

/** «CAPITAL» o «capital_cuprum» → «Capital», «Capital cuprum». */
export function capitalizar(valor: string | null | undefined): string {
  const s = (valor ?? "").trim();
  if (!s) return "";
  const limpio = s.replace(/_/g, " ").toLowerCase();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

const TIPO_CONTRATO: Record<string, string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo fijo",
  por_faena: "Por obra o faena",
  subcontrato: "Subcontrato",
};

export function etiquetaTipoContrato(valor: string | null | undefined): string {
  if (!valor) return "";
  return TIPO_CONTRATO[valor] ?? capitalizar(valor);
}

const SALUD: Record<string, string> = { fonasa: "Fonasa", isapre: "Isapre" };

export function etiquetaSalud(valor: string | null | undefined): string {
  if (!valor) return "";
  return SALUD[valor.toLowerCase()] ?? capitalizar(valor);
}

const ESTADO_CIVIL: Record<string, string> = {
  soltero: "Soltero/a",
  casado: "Casado/a",
  viudo: "Viudo/a",
  divorciado: "Divorciado/a",
  conviviente_civil: "Conviviente civil",
};

export function etiquetaEstadoCivil(valor: string | null | undefined): string {
  if (!valor) return "";
  return ESTADO_CIVIL[valor] ?? capitalizar(valor);
}

const JORNADA: Record<string, string> = {
  ordinaria: "Ordinaria",
  parcial: "Parcial",
  excepcional: "Excepcional",
  exenta: "Exenta de control horario",
};

export function etiquetaJornada(valor: string | null | undefined): string {
  if (!valor) return "";
  return JORNADA[valor] ?? capitalizar(valor);
}

/** Texto para un número de teléfono que se puede tocar: deja solo dígitos y «+». */
export function marcarTelefono(valor: string): string {
  return valor.replace(/[^\d+]/g, "");
}
