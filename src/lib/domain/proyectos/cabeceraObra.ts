/**
 * Datos de cabecera de una obra ya creada: contrato, fechas y presupuesto.
 *
 * Una obra que nace de una licitación o propuesta llega solo con nombre, monto
 * y mandante. Sin poder completarla, el plazo decía «Sin fechas» para siempre y
 * el costo se comparaba contra un presupuesto que nadie podía corregir.
 *
 * Reglas puras, compartidas por el formulario y `PATCH /api/projects/[id]`.
 */
import { esFechaISOReal } from "@/lib/domain/finanzas/cobroEdp";
import { estadoConsumeCupo } from "./cupoProyectos";
import { sumarDiasISO } from "./nuevoProyecto";

/** Quién la corrige: los mismos roles que archivan una obra. */
export const ROLES_CABECERA_OBRA = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"] as const;

export const ESTADOS_EDITABLES = {
  EN_ESTUDIO: "En estudio",
  ADJUDICADO: "Adjudicada",
  ACTIVO: "En ejecución",
  PAUSADO: "Detenida",
} as const;

export interface CabeceraObra {
  nombre: string;
  mandante: string;
  estado: keyof typeof ESTADOS_EDITABLES;
  /** YYYY-MM-DD o "" si aún no se conoce. */
  fechaInicio: string;
  plazoDias: number;
  /** Precio del contrato sin IVA, en la moneda de la obra. */
  presupuestoVenta: number;
  /** Lo máximo que la empresa quiere gastar en costo directo; 0 = sin meta. */
  presupuestoMeta: number;
}

const esMonto = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** Valida lo recibido y deja solo los campos conocidos. El error está escrito para el usuario. */
export function validarCabeceraObra(entrada: unknown): { ok: true; datos: CabeceraObra } | { ok: false; error: string } {
  const e = (entrada && typeof entrada === "object" ? entrada : {}) as Record<string, unknown>;
  const nombre = typeof e.nombre === "string" ? e.nombre.trim().slice(0, 500) : "";
  const mandante = typeof e.mandante === "string" ? e.mandante.trim().slice(0, 200) : "";
  if (!nombre) return { ok: false, error: "Ponle un nombre a la obra." };
  if (!mandante) return { ok: false, error: "Indica el mandante (cliente) de la obra." };
  if (typeof e.estado !== "string" || !Object.hasOwn(ESTADOS_EDITABLES, e.estado)) {
    return { ok: false, error: "Elige el estado de la obra." };
  }
  if (e.fechaInicio !== "" && !esFechaISOReal(e.fechaInicio)) {
    return { ok: false, error: "La fecha de inicio no es válida." };
  }
  if (!esMonto(e.plazoDias) || !Number.isInteger(e.plazoDias) || e.plazoDias > 10_000) {
    return { ok: false, error: "El plazo debe ser un número entero de días." };
  }
  if (!esMonto(e.presupuestoVenta)) return { ok: false, error: "El precio del contrato debe ser un número mayor o igual a cero." };
  if (!esMonto(e.presupuestoMeta)) return { ok: false, error: "La meta de costo debe ser un número mayor o igual a cero." };
  return {
    ok: true,
    datos: {
      nombre,
      mandante,
      estado: e.estado as CabeceraObra["estado"],
      fechaInicio: e.fechaInicio as string,
      plazoDias: e.plazoDias,
      presupuestoVenta: e.presupuestoVenta,
      presupuestoMeta: e.presupuestoMeta,
    },
  };
}

/** Una obra archivada o terminada se reabre primero: reabrir ocupa un lugar del plan. */
export function motivoNoEditable(actual: { estado?: unknown; fase?: unknown }): string | null {
  return estadoConsumeCupo(actual.estado, actual.fase)
    ? null
    : "La obra está archivada o terminada. Reábrela antes de cambiar sus datos.";
}

/**
 * Campos que se guardan. El término se recalcula con inicio y plazo: dejar el
 * antiguo mostraría una entrega que ya no corresponde. `null` = borrar el campo.
 */
export function cambiosDeCabecera(d: CabeceraObra): Record<string, string | number | null> {
  return {
    nombre: d.nombre,
    mandante: d.mandante,
    estado: d.estado,
    fechaInicio: d.fechaInicio || null,
    fechaEntregaTerreno: d.fechaInicio || null,
    plazoDias: d.plazoDias,
    fechaEntregaEstimada: (d.fechaInicio && sumarDiasISO(d.fechaInicio, d.plazoDias)) || null,
    fechaTermino: null,
    presupuestoVenta: d.presupuestoVenta,
    presupuestoMeta: d.presupuestoMeta > 0 ? d.presupuestoMeta : null,
  };
}
