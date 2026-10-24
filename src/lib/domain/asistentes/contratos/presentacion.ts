/**
 * Texto de presentación (UI y PDF) del Revisor de contratos. Puro y probado:
 * la pantalla y el informe dicen lo mismo porque leen de aquí.
 *
 * Reglas de honestidad: nunca se muestra un monto sin su unidad, una unidad
 * "no determinada" se dice tal cual, y una cita no verificada lleva su razón.
 */
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { ETIQUETA_ROL, type RolDocumento } from "./constantes";
import type {
  BasePenalidad,
  EstadoImpacto,
  ImpactoPenalidad,
  ParametroPenalidad,
  Periodicidad,
  UnidadMonetaria,
} from "./penalidades";
import type { CitaGuardada, DocumentoRevision } from "./tipos";

const nf = (n: number, max = 2) =>
  n.toLocaleString("es-CL", { maximumFractionDigits: max });

/** "$1.234.567" · "1.500 UF" · "12,5 UTM" · "US$ 1.200". Sin unidad conocida: la cifra con la leyenda. */
export function formatearMonto(
  valor: number | null | undefined,
  unidad: UnidadMonetaria | "no_determinada" | null,
): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor))
    return "—";
  switch (unidad) {
    case "CLP":
      return `${formatCLPCanonical(Math.round(valor))}`;
    case "UF":
      return `${nf(valor)} UF`;
    case "UTM":
      return `${nf(valor)} UTM`;
    case "USD":
      return `US$ ${nf(valor)}`;
    default:
      return `${nf(valor)} (unidad no determinada)`;
  }
}

export function formatearPorcentaje(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor))
    return "—";
  return `${nf(valor, 4)} %`;
}

export const ETIQUETA_ESTADO_IMPACTO: Record<EstadoImpacto, string> = {
  calculado: "Calculado",
  parcial: "Calculado en parte",
  unidad_no_determinada: "Unidad no determinada",
  datos_insuficientes: "Datos insuficientes",
  datos_invalidos: "Datos no válidos",
};

const ETIQUETA_PERIODICIDAD: Record<Periodicidad, string> = {
  diaria: "por cada día de atraso",
  semanal: "por cada semana de atraso",
  mensual: "por cada mes de atraso",
  por_evento: "por cada evento",
  no_determinada: "periodicidad no determinada",
};

const ETIQUETA_BASE: Record<BasePenalidad, string> = {
  monto_contrato: "del monto del contrato",
  monto_indicado: "del monto indicado en la cláusula",
  no_determinada: "de una base no determinada",
};

/** Una línea con los parámetros que EXTRAJO el modelo (tal como están escritos). */
export function describirParametros(p: ParametroPenalidad): string {
  const partes: string[] = [];
  if (p.modalidad === "tasa_sobre_base") {
    partes.push(
      `${p.tasa?.texto || "tasa no extraída"} ${ETIQUETA_BASE[p.base]}${p.montoBase ? ` (${p.montoBase.texto})` : ""}`,
    );
  } else if (p.modalidad === "monto_fijo_por_periodo") {
    partes.push(p.montoPeriodo?.texto || "monto no extraído");
  } else {
    partes.push(
      `multa única ${p.tasa ? `de ${p.tasa.texto} ${ETIQUETA_BASE[p.base]}` : (p.montoPeriodo?.texto ?? "")}`.trim(),
    );
  }
  if (p.modalidad !== "monto_unico")
    partes.push(ETIQUETA_PERIODICIDAD[p.periodicidad]);
  if (p.tipoDias !== "no_determinado" && p.modalidad !== "monto_unico") {
    partes.push(p.tipoDias === "corridos" ? "días corridos" : "días hábiles");
  }
  partes.push(p.tope?.texto ? `tope: ${p.tope.texto}` : "sin tope declarado");
  return partes.join(" · ");
}

/** Líneas de resultado del cálculo (cada una dice qué es y en qué unidad). */
export function describirImpacto(i: ImpactoPenalidad): string[] {
  const l: string[] = [];
  if (i.estado === "unidad_no_determinada" && i.unidad === null) {
    l.push(
      "Unidad no determinada: el texto no deja claro si el monto está en pesos, UF u otra unidad. No se calcula en dinero.",
    );
  }
  if (
    i.montoPorPeriodo !== null &&
    i.unidad !== null &&
    i.periodoDias !== null
  ) {
    l.push(
      `Multa por período: ${formatearMonto(i.montoPorPeriodo, i.unidad)}${i.porcentajePorPeriodo !== null ? ` (${formatearPorcentaje(i.porcentajePorPeriodo)} de la base)` : ""}.`,
    );
  } else if (i.porcentajePorPeriodo !== null) {
    l.push(
      `Multa por período: ${formatearPorcentaje(i.porcentajePorPeriodo)} de la base (monto no calculable con los datos disponibles).`,
    );
  }
  if (i.topeMonto !== null && i.unidad !== null) {
    l.push(
      `Tope: ${formatearMonto(i.topeMonto, i.unidad)}${i.topeEquivalenteCLP !== null && i.unidad !== "CLP" ? ` (≈ ${formatearMonto(i.topeEquivalenteCLP, "CLP")} referencial)` : ""}.`,
    );
  } else if (i.topePorcentaje !== null) {
    l.push(`Tope: ${formatearPorcentaje(i.topePorcentaje)} de la base.`);
  }
  if (i.diasHastaTope !== null) {
    const tipo =
      i.tipoDias === "corridos"
        ? " corridos"
        : i.tipoDias === "habiles"
          ? " hábiles"
          : "";
    l.push(
      `Llega al tope a los ${nf(i.diasHastaTope, 0)} días${tipo} de atraso${i.topeComoPorcentajePlazo !== null ? ` (${formatearPorcentaje(i.topeComoPorcentajePlazo)} del plazo contractual)` : ""}.`,
    );
  }
  l.push(...i.notas);
  return l;
}

/** Razón por la que una cita no se pudo verificar (vacío si está verificada). */
export function razonNoVerificada(
  c: Pick<CitaGuardada, "verificada" | "motivo" | "paginaEncontrada">,
): string | null {
  if (c.verificada) return null;
  switch (c.motivo) {
    case "vacia":
      return "El asistente no entregó un extracto.";
    case "trivial":
      return "El extracto es demasiado corto para comprobarlo (menos de 4 palabras).";
    case "documento_inexistente":
      return "El documento citado no existe en esta revisión.";
    case "pagina_inexistente":
      return "La página citada no existe en el documento.";
    case "otra_pagina":
      return c.paginaEncontrada
        ? `El texto existe, pero en la página ${c.paginaEncontrada}, no en la citada.`
        : "El texto existe, pero en otra página que la citada.";
    case "negacion_omitida":
      return "El extracto corta una negación («no», «sin»): puede cambiar el sentido.";
    case "no_aparece":
      return "El texto citado no aparece en esa página del documento.";
    default:
      return "El servidor no pudo comprobar la cita en el documento.";
  }
}

/** Texto que se muestra como cita: el extracto REAL del documento si está verificada; si no, lo que citó el asistente. */
export function textoDeCitaParaMostrar(
  c: Pick<CitaGuardada, "verificada" | "extracto" | "cita">,
): string {
  return c.verificada && c.extracto ? c.extracto : c.cita;
}

/** "Bases · Bases_obra.pdf, p. 12". Las secciones de un texto sin páginas se llaman «sección». */
export function ubicacionCita(
  c: Pick<CitaGuardada, "documento" | "pagina" | "documentoId">,
  documentos?: ReadonlyArray<Pick<DocumentoRevision, "id" | "origen" | "rol">>,
): string {
  const d = documentos?.find((x) => x.id === c.documentoId);
  const rol = d ? `${ETIQUETA_ROL[d.rol as RolDocumento]} · ` : "";
  return `${rol}${c.documento}, ${d?.origen === "texto" ? "sección" : "p."} ${c.pagina}`;
}

export function nombreArchivoInforme(
  titulo: string,
  fecha: Date = new Date(),
): string {
  const t = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return `Revision_contrato_${fecha.toISOString().slice(0, 10)}${t ? `_${t}` : ""}.pdf`;
}

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Ubica `extracto` dentro del texto de la página (tolerando saltos de línea y
 * espacios distintos) para resaltarlo. `null` si no aparece tal cual: la UI
 * muestra entonces la página sin resaltar, nunca un resaltado inventado.
 */
export function localizarExtracto(
  texto: string,
  extracto: string,
): { inicio: number; fin: number } | null {
  const palabras = extracto
    .replace(/…$/, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (palabras.length === 0) return null;
  try {
    const m = new RegExp(palabras.map(escaparRegex).join("\\s+"), "i").exec(
      texto,
    );
    return m ? { inicio: m.index, fin: m.index + m[0].length } : null;
  } catch {
    return null;
  }
}
