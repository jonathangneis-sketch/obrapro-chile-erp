/**
 * Protecciones declaradas del tablero — marca, modelo, poder de ruptura (Icu) y
 * curva — para el unilineal (RIC N°18 6.3.15.3), el DXF y la memoria.
 *
 * Módulo PURO. Regla de honestidad: marca, modelo e Icu los declara el
 * proyectista; el sistema no los supone. Lo que falta se rotula «por declarar»
 * y se informa como pendiente. La curva sí tiene un valor de partida (B en
 * alumbrado, C en el resto) pero es editable y se rotula como tal.
 */

export type CurvaDisparo = "B" | "C" | "D";

export const CURVAS_DISPARO: readonly CurvaDisparo[] = ["B", "C", "D"];

export interface ProteccionDeclarada {
  marca: string;
  modelo: string;
  /** Poder de ruptura Icu en kA, tal como lo escribió el proyectista. */
  icuKA: string;
  curva: CurvaDisparo;
}

/** Lo que guarda el estado: todo texto libre salvo la curva, que puede faltar. */
export interface ProteccionGuardada {
  marca?: string;
  modelo?: string;
  icuKA?: string;
  curva?: string;
}

export const POR_DECLARAR = "por declarar";

export function curvaPorDefecto(esAlumbrado: boolean): CurvaDisparo {
  return esAlumbrado ? "B" : "C";
}

function esCurva(v: unknown): v is CurvaDisparo {
  return v === "B" || v === "C" || v === "D";
}

/** Icu en kA como número finito > 0; cualquier otra cosa es «sin declarar». */
export function icuNumerico(valor: string | undefined | null): number | null {
  if (valor === undefined || valor === null) return null;
  const n = parseFloat(String(valor).trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function normalizarProteccion(
  raw: ProteccionGuardada | undefined | null,
  esAlumbrado: boolean,
): ProteccionDeclarada {
  const r = raw ?? {};
  return {
    marca: (r.marca ?? "").trim(),
    modelo: (r.modelo ?? "").trim(),
    icuKA: (r.icuKA ?? "").trim(),
    curva: esCurva(r.curva) ? r.curva : curvaPorDefecto(esAlumbrado),
  };
}

export const tieneMarcaModelo = (p: ProteccionDeclarada): boolean =>
  p.marca !== "" && p.modelo !== "";

export const tieneIcu = (p: ProteccionDeclarada): boolean =>
  icuNumerico(p.icuKA) !== null;

export const proteccionCompleta = (p: ProteccionDeclarada): boolean =>
  tieneMarcaModelo(p) && tieneIcu(p);

/** «Marca Modelo» o «marca/modelo por declarar». */
export function etiquetaMarcaModelo(p: ProteccionDeclarada): string {
  if (tieneMarcaModelo(p)) return `${p.marca} ${p.modelo}`;
  if (p.marca || p.modelo)
    return `${p.marca || p.modelo} (falta ${p.marca ? "modelo" : "marca"})`;
  return `marca/modelo ${POR_DECLARAR}`;
}

/** «Icu 6 kA» o «Icu por declarar». */
export function etiquetaIcu(p: ProteccionDeclarada): string {
  const n = icuNumerico(p.icuKA);
  return n === null
    ? `Icu ${POR_DECLARAR}`
    : `Icu ${n.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kA`;
}

/** Versión corta para columnas angostas del SVG: «Marca Modelo» (truncada) o «sin marca/modelo». */
export function etiquetaMarcaModeloCorta(
  p: ProteccionDeclarada,
  max = 16,
): string {
  if (!tieneMarcaModelo(p)) return "sin marca/modelo";
  const t = `${p.marca} ${p.modelo}`;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Versión corta: «C · 6 kA» o «C · Icu s/d» (s/d = sin declarar). */
export function etiquetaCurvaIcuCorta(p: ProteccionDeclarada): string {
  const n = icuNumerico(p.icuKA);
  return n === null
    ? `${p.curva} · Icu s/d`
    : `${p.curva} · ${n.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kA`;
}

/** «C · Icu 6 kA» (curva y poder de ruptura en una línea). */
export const etiquetaCurvaIcu = (p: ProteccionDeclarada): string =>
  `${p.curva} · ${etiquetaIcu(p)}`;

export interface ProteccionConNombre {
  nombre: string;
  proteccion: ProteccionDeclarada;
  esGeneral?: boolean;
}

/** Textos de pendiente (uno por protección incompleta, vacío si todo está declarado). */
export function pendientesProtecciones(
  items: readonly ProteccionConNombre[],
): string[] {
  const out: string[] = [];
  for (const it of items) {
    const falta: string[] = [];
    if (!tieneMarcaModelo(it.proteccion)) falta.push("marca y modelo");
    if (!tieneIcu(it.proteccion)) falta.push("Icu");
    if (falta.length > 0) {
      out.push(
        `${it.esGeneral ? "Protección general" : it.nombre}: falta ${falta.join(" e ")}`,
      );
    }
  }
  return out;
}

/**
 * Aviso de coordinación mínimo y verificable sin inventar la Icc: si el Icu
 * declarado de un circuito es menor que el de la general, el circuito queda
 * como el eslabón débil (RIC N°02 lo trata en cortocircuito). Devuelve los
 * nombres de esos circuitos; vacío si no hay general o Icu declarados.
 */
export function circuitosConIcuMenorQueGeneral(
  general: ProteccionDeclarada,
  circuitos: readonly ProteccionConNombre[],
): string[] {
  const g = icuNumerico(general.icuKA);
  if (g === null) return [];
  return circuitos
    .filter((c) => {
      const n = icuNumerico(c.proteccion.icuKA);
      return n !== null && n < g;
    })
    .map((c) => c.nombre);
}
