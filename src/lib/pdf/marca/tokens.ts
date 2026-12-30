import { formatCLP, formatFechaConOpciones } from "@/lib/formato";

/**
 * OBRAPRO CHILE — Identidad visual de los documentos PDF
 *
 * Misma identidad que el ERP (tema por defecto de globals.css): papel claro,
 * tinta negra, naranja ObraPro como único acento, títulos en Sora, textos en
 * Inter y cifras/etiquetas en JetBrains Mono. Esquinas rectas y líneas firmes,
 * sin degradados ni sombras: un documento se imprime y se fotocopia, y tiene
 * que seguir leyéndose en blanco y negro.
 *
 * Todo documento exportable (react-pdf o jsPDF) toma sus colores de aquí.
 */

export const COLOR_DOC = {
  /** Tinta: textos principales, líneas fuertes, bloque destacado. */
  tinta: "#0A0A0A",
  /** Texto secundario (etiquetas, notas). Contraste AA sobre blanco. */
  gris: "#55554F",
  /** Texto terciario (pie de página). */
  grisClaro: "#86867F",
  /** Líneas finas entre filas. */
  linea: "#DCDCD5",
  /** Fondo de paneles y cabeceras de tabla (papel ObraPro). */
  papel: "#F4F4F0",
  blanco: "#FFFFFF",
  /** Naranja ObraPro (--primary del tema por defecto). */
  naranja: "#F97316",
  /** Montos que se restan. */
  negativo: "#B42318",
  /** Confirmaciones (firmado, aprobado). */
  positivo: "#067647",
  /** Fondo de avisos legales. */
  avisoFondo: "#FFF4EC",
} as const;

/** Igual que COLOR_DOC pero en RGB, para jsPDF. */
export function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export const FUENTE = {
  titulo: "Sora",
  texto: "Inter",
  mono: "JetBrains Mono",
} as const;

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "$1.207.709" — pesos chilenos sin decimales. Negativos con signo menos. */
export function fmtCLP(n: number | null | undefined): string {
  return formatCLP(n);
}

/** "2026-10" → "Octubre 2026". */
export function periodoEnPalabras(periodo: string | undefined): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo || "");
  if (!m) return periodo || "—";
  const mes = MESES[Number(m[2]) - 1];
  return mes
    ? `${mes[0].toUpperCase()}${mes.slice(1)} ${m[1]}`
    : periodo || "—";
}

/**
 * Fecha "DD-MM-AAAA" desde "YYYY-MM-DD", Date o Timestamp de Firestore.
 * Los ISO de solo fecha se formatean sin pasar por Date (evita el corrimiento
 * de zona horaria); el resto se muestra en hora de Chile.
 */
export function fmtFechaDoc(valor: unknown): string {
  if (!valor) return "Sin registro";
  if (typeof valor === "string") {
    // Una fecha pura (o guardada como medianoche UTC, que es como se guardan
    // las fechas sin hora) se lee tal cual. Un ISO con hora real está en UTC:
    // cortarlo daba el día siguiente para lo firmado después de las 20-21 h.
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/.exec(valor);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  }
  const ts = valor as { toDate?: () => Date };
  const fecha = typeof ts.toDate === "function" ? ts.toDate() : valor;
  return formatFechaConOpciones(fecha as Date | string | number, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** "8 de octubre de 2026" — para textos corridos (cartas, certificados). */
export function fechaLarga(valor: unknown): string {
  const corta = fmtFechaDoc(valor);
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(corta);
  if (!m) return corta;
  return `${Number(m[1])} de ${MESES[Number(m[2]) - 1]} de ${m[3]}`;
}

// ─── Montos en palabras ─────────────────────────────────────────────────────

const UNIDADES = [
  "",
  "un",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
  "veintiún",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];
const DECENAS = [
  "",
  "",
  "",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
];
const CENTENAS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
];

function menorDeMil(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cien";
  const c = Math.floor(n / 100);
  const r = n % 100;
  let resto = "";
  if (r < 30) resto = UNIDADES[r];
  else {
    const d = Math.floor(r / 10);
    const u = r % 10;
    resto = DECENAS[d] + (u ? ` y ${UNIDADES[u]}` : "");
  }
  return [CENTENAS[c], resto].filter(Boolean).join(" ");
}

/**
 * Monto en palabras, como se escribe en liquidaciones, finiquitos y cheques:
 * 1207709 → "un millón doscientos siete mil setecientos nueve pesos".
 */
export function montoEnPalabras(monto: number): string {
  const n = Math.round(Math.abs(monto));
  if (n === 0) return "cero pesos";
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  const partes: string[] = [];
  if (millones)
    partes.push(
      millones === 1 ? "un millón" : `${menorDeMil(millones)} millones`,
    );
  if (miles) partes.push(miles === 1 ? "mil" : `${menorDeMil(miles)} mil`);
  if (resto) partes.push(menorDeMil(resto));
  // "un millón de pesos" / "dos millones de pesos" cuando no hay miles ni unidades.
  const de = !miles && !resto && millones ? " de" : "";
  return `${partes.join(" ")}${de} pesos`;
}
