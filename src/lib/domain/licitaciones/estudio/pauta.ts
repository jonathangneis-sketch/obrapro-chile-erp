/**
 * Pauta de evaluación de una licitación.
 *
 * Cada licitación define en sus bases sus propios criterios, ponderaciones y
 * fórmulas: no existe una «fórmula estándar ChileCompra». Este módulo NO trae
 * valores por defecto: el usuario (o el análisis de bases) transcribe la pauta
 * tal como viene y el motor la aplica sin agregar supuestos.
 *
 * Fórmulas soportadas (las de uso habitual en bases chilenas; cuál aplica lo
 * dicen las bases):
 *  - PROPORCIONAL: menor es mejor → mejor ÷ valor; mayor es mejor → valor ÷ mejor.
 *    Es la conocida «precio mínimo ofertado ÷ precio de la oferta».
 *  - LINEAL: interpola entre la peor y la mejor oferta admisible.
 *  - TRAMOS: tabla de tramos (sobre el valor o sobre la razón con una
 *    referencia, p. ej. el presupuesto oficial).
 *  - MANUAL: la comisión asigna la nota (criterios técnicos); se ingresa la
 *    nota directamente.
 */

export type Sentido = "MENOR_ES_MEJOR" | "MAYOR_ES_MEJOR";
export type FormulaCriterio = "PROPORCIONAL" | "LINEAL" | "TRAMOS" | "MANUAL";

export interface Tramo {
  /** Límite inferior, inclusive. */
  desde: number;
  /** Límite superior, exclusivo (usar Infinity para abierto). */
  hasta: number;
  /** Nota en la escala del criterio. */
  nota: number;
}

export interface CriterioPauta {
  id: string;
  nombre: string;
  /** Ponderación en % (la pauta completa debe sumar 100). */
  ponderacion: number;
  formula: FormulaCriterio;
  /** Requerido salvo en MANUAL. */
  sentido?: Sentido;
  /** Nota máxima de la escala que usan las bases (100, 10, 7…). */
  notaMaxima: number;
  tramos?: Tramo[];
  /** En TRAMOS: los tramos se aplican al valor o a valor ÷ referencia. */
  baseTramos?: "VALOR" | "RAZON_REFERENCIA";
  referencia?: number;
  /** Marca el criterio de precio (lo usa la estrategia de precio). */
  esPrecio?: boolean;
}

export interface Pauta {
  criterios: CriterioPauta[];
}

/** Valores de una oferta por criterio. En MANUAL el valor ES la nota. */
export interface Oferta {
  id: string;
  nombre?: string;
  valores: Record<string, number>;
}

export interface NotaCriterio {
  criterioId: string;
  nota: number;
  /** Aporte al puntaje total (0–ponderación). */
  aporte: number;
}

export interface ResultadoOferta {
  ofertaId: string;
  notas: NotaCriterio[];
  /** Puntaje total sobre 100. */
  total: number;
  lugar: number;
}

export interface ProblemaPauta {
  criterioId?: string;
  mensaje: string;
}

const EPS = 1e-9;

export function validarPauta(p: Pauta): ProblemaPauta[] {
  const out: ProblemaPauta[] = [];
  if (p.criterios.length === 0) out.push({ mensaje: "La pauta no tiene criterios." });
  const suma = p.criterios.reduce((s, c) => s + c.ponderacion, 0);
  if (Math.abs(suma - 100) > 1e-6) out.push({ mensaje: `Las ponderaciones suman ${suma} %, deben sumar 100 %.` });
  const ids = new Set<string>();
  for (const c of p.criterios) {
    if (ids.has(c.id)) out.push({ criterioId: c.id, mensaje: `Criterio repetido: ${c.id}.` });
    ids.add(c.id);
    if (!(c.ponderacion > 0)) out.push({ criterioId: c.id, mensaje: `«${c.nombre}» no tiene ponderación positiva.` });
    if (!(c.notaMaxima > 0)) out.push({ criterioId: c.id, mensaje: `«${c.nombre}» no tiene nota máxima.` });
    if (c.formula !== "MANUAL" && !c.sentido)
      out.push({ criterioId: c.id, mensaje: `«${c.nombre}» necesita indicar si menor o mayor es mejor.` });
    if (c.formula === "TRAMOS") {
      const t = [...(c.tramos ?? [])].sort((a, b) => a.desde - b.desde);
      if (t.length === 0) out.push({ criterioId: c.id, mensaje: `«${c.nombre}» usa tramos pero no tiene ninguno.` });
      for (let i = 1; i < t.length; i++)
        if (t[i].desde < t[i - 1].hasta - EPS)
          out.push({ criterioId: c.id, mensaje: `«${c.nombre}» tiene tramos superpuestos.` });
      for (const x of t)
        if (x.nota < 0 || x.nota > c.notaMaxima)
          out.push({ criterioId: c.id, mensaje: `«${c.nombre}» tiene un tramo con nota fuera de escala.` });
      if (c.baseTramos === "RAZON_REFERENCIA" && !(c.referencia && c.referencia > 0))
        out.push({ criterioId: c.id, mensaje: `«${c.nombre}» usa razón con referencia pero no tiene referencia.` });
    }
  }
  if (p.criterios.filter((c) => c.esPrecio).length > 1)
    out.push({ mensaje: "Hay más de un criterio marcado como precio." });
  return out;
}

function notaTramos(c: CriterioPauta, v: number): number {
  const x = c.baseTramos === "RAZON_REFERENCIA" ? v / (c.referencia as number) : v;
  const t = (c.tramos ?? []).find((tr) => x >= tr.desde - EPS && x < tr.hasta);
  return t ? t.nota : 0;
}

/** Nota de un criterio para una oferta, dadas todas las ofertas admisibles. */
export function notaCriterio(c: CriterioPauta, valor: number, todos: number[]): number {
  if (!Number.isFinite(valor)) return 0;
  switch (c.formula) {
    case "MANUAL":
      return Math.max(0, Math.min(c.notaMaxima, valor));
    case "TRAMOS":
      return notaTramos(c, valor);
    case "PROPORCIONAL": {
      const validos = todos.filter((v) => Number.isFinite(v) && v > 0);
      if (!(valor > 0) || validos.length === 0) return 0;
      const r = c.sentido === "MENOR_ES_MEJOR" ? Math.min(...validos) / valor : valor / Math.max(...validos);
      return c.notaMaxima * Math.min(1, r);
    }
    case "LINEAL": {
      const validos = todos.filter((v) => Number.isFinite(v));
      const mejor = c.sentido === "MENOR_ES_MEJOR" ? Math.min(...validos) : Math.max(...validos);
      const peor = c.sentido === "MENOR_ES_MEJOR" ? Math.max(...validos) : Math.min(...validos);
      if (Math.abs(peor - mejor) < EPS) return c.notaMaxima;
      return c.notaMaxima * Math.max(0, Math.min(1, (peor - valor) / (peor - mejor)));
    }
  }
}

/** Evalúa todas las ofertas con la pauta y las ordena. Empates comparten lugar. */
export function evaluarOfertas(p: Pauta, ofertas: Oferta[]): ResultadoOferta[] {
  const res = ofertas.map((o) => {
    const notas = p.criterios.map((c) => {
      const todos = ofertas.map((x) => x.valores[c.id]);
      const nota = notaCriterio(c, o.valores[c.id], todos);
      return { criterioId: c.id, nota, aporte: (c.ponderacion * nota) / c.notaMaxima };
    });
    return { ofertaId: o.id, notas, total: notas.reduce((s, n) => s + n.aporte, 0), lugar: 0 };
  });
  const orden = [...res].sort((a, b) => b.total - a.total);
  for (const r of res) r.lugar = 1 + orden.filter((x) => x.total > r.total + 1e-9).length;
  return res;
}
