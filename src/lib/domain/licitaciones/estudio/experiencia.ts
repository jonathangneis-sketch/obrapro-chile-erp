/**
 * Experiencia acreditable de la empresa frente al requisito de las bases.
 *
 * Cruza las obras ejecutadas (proyectos de la empresa) con la exigencia típica
 * «N obras de monto ≥ X en los últimos Y años». Los umbrales los entrega quien
 * estudia la licitación (salen de las bases): no hay valores por defecto.
 *
 * Esto dice qué obras *podrían* acreditar según lo que el ERP sabe; la
 * acreditación real exige los certificados del mandante o las actas de
 * recepción, que este módulo no emite ni reemplaza.
 */

export interface ObraEjecutada {
  id: string;
  nombre: string;
  estado: string;
  mandante?: string;
  /** Monto del contrato, en la moneda indicada. */
  monto?: number;
  moneda?: "CLP" | "UF";
  /** Fecha de término o recepción (ISO). */
  fechaTermino?: string;
  tipoProyecto?: string;
}

export interface RequisitoExperiencia {
  /** Cantidad mínima de obras que exigen las bases. */
  minObras: number;
  /** Monto mínimo de cada obra, CLP. */
  montoMinimoPorObra?: number;
  /** Monto mínimo acumulado de las obras que acreditan, CLP. */
  montoMinimoAcumulado?: number;
  /** Solo cuentan obras terminadas dentro de esta cantidad de años antes de la fecha de referencia. */
  ventanaAnios?: number;
  /** Tipos de obra que valen (vacío = cualquiera). */
  tiposProyecto?: string[];
}

export type MotivoExclusion =
  | "NO_RECEPCIONADA"
  | "SIN_MONTO"
  | "MONTO_EN_UF"
  | "MONTO_BAJO_EL_MINIMO"
  | "SIN_FECHA_DE_TERMINO"
  | "FUERA_DE_LA_VENTANA"
  | "TIPO_DISTINTO";

export const TEXTO_EXCLUSION: Record<MotivoExclusion, string> = {
  NO_RECEPCIONADA: "La obra no está finalizada.",
  SIN_MONTO: "No tiene monto de contrato registrado.",
  MONTO_EN_UF: "El monto está en UF: conviértelo a pesos al valor que indiquen las bases antes de compararlo.",
  MONTO_BAJO_EL_MINIMO: "Su monto es menor que el mínimo por obra.",
  SIN_FECHA_DE_TERMINO: "No tiene fecha de término o recepción registrada.",
  FUERA_DE_LA_VENTANA: "Terminó fuera de la ventana de años que exigen las bases.",
  TIPO_DISTINTO: "Su tipo de obra no está entre los que valen.",
};

export interface ResultadoExperiencia {
  elegibles: ObraEjecutada[];
  excluidas: { obra: ObraEjecutada; motivo: MotivoExclusion }[];
  /** Suma de montos de las elegibles (solo en pesos). */
  acumulado: number;
  cumple: boolean;
  faltanObras: number;
  /** Monto que falta para el acumulado exigido (0 si no se exige o ya se cumple). */
  faltaMonto: number;
  errores: string[];
}

const ESTADOS_ACREDITABLES = new Set(["FINALIZADO", "HISTORICO"]);

function restarAnios(iso: string, anios: number): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - anios);
  return d.toISOString().slice(0, 10);
}

export function evaluarExperiencia(obras: ObraEjecutada[], req: RequisitoExperiencia, fechaReferencia: string): ResultadoExperiencia {
  const errores: string[] = [];
  if (!Number.isInteger(req.minObras) || req.minObras < 0) errores.push("La cantidad mínima de obras debe ser un entero mayor o igual a cero.");
  for (const [k, v] of [["monto mínimo por obra", req.montoMinimoPorObra], ["monto mínimo acumulado", req.montoMinimoAcumulado], ["ventana de años", req.ventanaAnios]] as const)
    if (v !== undefined && !(Number.isFinite(v) && v >= 0)) errores.push(`El ${k} no puede ser negativo.`);
  if (!/^\d{4}-\d{2}-\d{2}/.test(fechaReferencia)) errores.push("Falta una fecha de referencia válida (el cierre de la licitación).");
  if (errores.length > 0) return { elegibles: [], excluidas: [], acumulado: 0, cumple: false, faltanObras: Math.max(0, req.minObras || 0), faltaMonto: 0, errores };

  const desde = req.ventanaAnios !== undefined ? restarAnios(fechaReferencia, req.ventanaAnios) : undefined;
  const tipos = (req.tiposProyecto ?? []).map((t) => t.toLowerCase());
  const elegibles: ObraEjecutada[] = [];
  const excluidas: ResultadoExperiencia["excluidas"] = [];
  for (const o of obras) {
    const excluir = (motivo: MotivoExclusion) => excluidas.push({ obra: o, motivo });
    if (!ESTADOS_ACREDITABLES.has(o.estado)) excluir("NO_RECEPCIONADA");
    else if (tipos.length > 0 && !tipos.includes((o.tipoProyecto ?? "").toLowerCase())) excluir("TIPO_DISTINTO");
    else if (o.monto === undefined || !Number.isFinite(o.monto) || o.monto <= 0) excluir("SIN_MONTO");
    else if (o.moneda === "UF") excluir("MONTO_EN_UF");
    else if (req.montoMinimoPorObra !== undefined && o.monto < req.montoMinimoPorObra) excluir("MONTO_BAJO_EL_MINIMO");
    else if (desde !== undefined && !o.fechaTermino) excluir("SIN_FECHA_DE_TERMINO");
    else if (desde !== undefined && o.fechaTermino!.slice(0, 10) < desde) excluir("FUERA_DE_LA_VENTANA");
    else elegibles.push(o);
  }
  elegibles.sort((a, b) => (b.monto ?? 0) - (a.monto ?? 0));
  const acumulado = elegibles.reduce((s, o) => s + (o.monto ?? 0), 0);
  const faltanObras = Math.max(0, req.minObras - elegibles.length);
  const faltaMonto = req.montoMinimoAcumulado === undefined ? 0 : Math.max(0, req.montoMinimoAcumulado - acumulado);
  return { elegibles, excluidas, acumulado, cumple: faltanObras === 0 && faltaMonto === 0, faltanObras, faltaMonto, errores: [] };
}
