import { montoPartida, type PartidaPresupuesto } from "./tipos";

/**
 * Auditor del presupuesto: detecta errores objetivos antes de ofertar o cobrar.
 * Solo reglas verificables con los propios datos (aritmética, duplicados,
 * rangos). No afirma nada normativo ni juzga si un precio es "de mercado".
 */
export type Severidad = "ERROR" | "ADVERTENCIA";

export type ReglaAuditoria =
  | "CODIGO_DUPLICADO"
  | "PRECIO_NO_POSITIVO"
  | "CANTIDAD_NO_POSITIVA"
  | "SUBTOTAL_INCONSISTENTE"
  | "UNIDAD_VACIA"
  | "AVANCE_FUERA_DE_RANGO"
  | "EJECUTADO_SOBRE_CONTRATADO"
  | "MISMA_PARTIDA_PRECIOS_DISTINTOS";

export interface HallazgoAuditoria {
  regla: ReglaAuditoria;
  severidad: Severidad;
  partidaId: string;
  codigo: string;
  mensaje: string;
}

export interface ResultadoAuditoria {
  hallazgos: HallazgoAuditoria[];
  errores: number;
  advertencias: number;
  partidasConHallazgos: number;
}

const TOLERANCIA_CLP = 1;

// Las partidas importadas o antiguas pueden no traer descripción, unidad o código.
const normalizar = (s: string | undefined): string =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const fmt = (n: number): string => Math.round(n).toLocaleString("es-CL");

export function auditarPresupuesto(partidas: PartidaPresupuesto[]): ResultadoAuditoria {
  const hallazgos: HallazgoAuditoria[] = [];
  const push = (
    p: PartidaPresupuesto,
    regla: ReglaAuditoria,
    severidad: Severidad,
    mensaje: string,
  ) => hallazgos.push({ regla, severidad, partidaId: p.id, codigo: p.codigo, mensaje });

  const porCodigo = new Map<string, PartidaPresupuesto[]>();
  const porDescripcion = new Map<string, PartidaPresupuesto[]>();

  for (const p of partidas) {
    const cod = (p.codigo ?? "").trim();
    if (cod) porCodigo.set(cod, [...(porCodigo.get(cod) ?? []), p]);
    const clave = `${normalizar(p.descripcion)}|${normalizar(p.unidad)}`;
    if (normalizar(p.descripcion)) porDescripcion.set(clave, [...(porDescripcion.get(clave) ?? []), p]);

    if (!(p.precioUnitario > 0)) {
      push(p, "PRECIO_NO_POSITIVO", "ERROR", "El precio unitario es cero, negativo o no es un número.");
    }
    if (!(p.cantidad > 0)) {
      push(p, "CANTIDAD_NO_POSITIVA", "ERROR", "La cantidad es cero, negativa o no es un número.");
    }
    if (Number.isFinite(p.cantidad) && Number.isFinite(p.precioUnitario)) {
      const esperado = p.cantidad * p.precioUnitario;
      const monto = montoPartida(p);
      if (Math.abs(monto - esperado) > TOLERANCIA_CLP) {
        push(
          p,
          "SUBTOTAL_INCONSISTENTE",
          "ERROR",
          `El subtotal ($${fmt(monto)}) no coincide con cantidad × precio ($${fmt(esperado)}).`,
        );
      }
    }
    if (!p.unidad || !p.unidad.trim()) {
      push(p, "UNIDAD_VACIA", "ADVERTENCIA", "La partida no tiene unidad de medida.");
    }
    if (p.avancePct !== undefined && (!Number.isFinite(p.avancePct) || p.avancePct < 0 || p.avancePct > 100)) {
      push(p, "AVANCE_FUERA_DE_RANGO", "ERROR", `El avance (${p.avancePct}) debe estar entre 0 y 100.`);
    }
    if (
      p.cantidadEjecutada !== undefined &&
      Number.isFinite(p.cantidadEjecutada) &&
      p.cantidad > 0 &&
      p.cantidadEjecutada > p.cantidad + 1e-9
    ) {
      push(
        p,
        "EJECUTADO_SOBRE_CONTRATADO",
        "ADVERTENCIA",
        `Lo ejecutado (${p.cantidadEjecutada}) supera lo contratado (${p.cantidad}): falta un aumento de obra o hay un error de metrado.`,
      );
    }
  }

  for (const [cod, grupo] of porCodigo) {
    if (grupo.length > 1) {
      for (const p of grupo) {
        push(p, "CODIGO_DUPLICADO", "ERROR", `El código ${cod} se repite en ${grupo.length} partidas.`);
      }
    }
  }

  for (const grupo of porDescripcion.values()) {
    if (grupo.length < 2) continue;
    const precios = new Set(grupo.map((p) => p.precioUnitario));
    if (precios.size > 1) {
      const lista = [...precios].sort((a, b) => a - b).map((n) => `$${fmt(n)}`).join(" / ");
      for (const p of grupo) {
        push(
          p,
          "MISMA_PARTIDA_PRECIOS_DISTINTOS",
          "ADVERTENCIA",
          `Hay ${grupo.length} partidas con la misma descripción y unidad pero distinto precio (${lista}).`,
        );
      }
    }
  }

  hallazgos.sort(
    (a, b) =>
      (a.severidad === b.severidad ? 0 : a.severidad === "ERROR" ? -1 : 1) ||
      (a.codigo ?? "").localeCompare(b.codigo ?? ""),
  );
  return {
    hallazgos,
    errores: hallazgos.filter((h) => h.severidad === "ERROR").length,
    advertencias: hallazgos.filter((h) => h.severidad === "ADVERTENCIA").length,
    partidasConHallazgos: new Set(hallazgos.map((h) => h.partidaId)).size,
  };
}
