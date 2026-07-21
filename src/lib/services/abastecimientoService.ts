/**
 * ObraPro Chile — Servicio: Abastecimiento (stateless, puro)
 */

import type {
  ItemOC,
  TotalesOC,
  EstadoOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";

// ── Cálculos OC ───────────────────────────────────────────────────────────────

export function calcularItemOC(
  cantidad: number,
  precioUnitario: number,
  descuento: number,
): number {
  return Math.round(cantidad * precioUnitario * (1 - descuento / 100));
}

export function calcularTotalesOC(items: ItemOC[]): TotalesOC {
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const iva = Math.round(subtotal * 0.19);
  return { subtotal, iva, total: subtotal + iva };
}

// ── Numeración OC ─────────────────────────────────────────────────────────────

export function generarNumeroOC(ultimo: number, year?: number): string {
  const y = year ?? new Date().getFullYear();
  return `OC-${y}-${String(ultimo).padStart(4, "0")}`;
}

// ── Validación RUT chileno (módulo 11) ────────────────────────────────────────

export function validarRUT(rut: string): boolean {
  if (!rut) return false;
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return false;
  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^\d+$/.test(cuerpo)) return false;

  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * multiplo;
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }
  const resto = suma % 11;
  const dvEsperado = resto === 1 ? "K" : resto === 0 ? "0" : String(11 - resto);
  return dv === dvEsperado;
}

/** Formatea RUT a 12.345.678-9 */
export function formatearRUT(rut: string): string {
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return rut;
  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + dv;
}

// ── Permisos ──────────────────────────────────────────────────────────────────

export function puedeAprobar(rol: string): boolean {
  return rol === "owner" || rol === "editor";
}

export function puedeAnular(rol: string): boolean {
  return rol === "owner";
}

export function transicionesValidas(estado: EstadoOC, rol: string): EstadoOC[] {
  const transiciones = TRANSICIONES_OC[estado] ?? [];
  // Solo owner puede anular
  return transiciones.filter((t) => t !== "ANULADA" || puedeAnular(rol));
}

// ── Evaluación proveedor ──────────────────────────────────────────────────────

export function calcularEvaluacionProveedor(evaluaciones: number[]): number {
  if (evaluaciones.length === 0) return 0;
  const sum = evaluaciones.reduce((a, b) => a + b, 0);
  return Math.round((sum / evaluaciones.length) * 10) / 10;
}

// ── Formateo de montos ────────────────────────────────────────────────────────

export function formatearMonto(
  monto: number,
  moneda: MonedaOC = "CLP",
): string {
  if (moneda === "CLP") {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    }).format(monto);
  }
  if (moneda === "UF") {
    return `UF ${new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(monto)}`;
  }
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "USD",
  }).format(monto);
}

// ── Triggers de Cascada (Zero Double-Entry) ───────────────────────────────────

/**
 * Cuando se APRUEBA una Orden de Compra, el sistema:
 * 1. Genera la recepción esperada en Bodega.
 * 2. Inyecta el costo comprometido en el Presupuesto Maestro.
 */
export async function procesarAprobacionCascade(
  ocId: string,
  proyectoId: string,
  totales: TotalesOC,
  items: ItemOC[],
): Promise<void> {
  // Simulamos el impacto arquitectónico para el MVP:
  console.log(
    `[TRIGGER OMNIBAR] OC ${ocId} aprobada. Inyectando $${totales.total} al Presupuesto del Proyecto ${proyectoId}...`,
  );
  console.log(
    `[TRIGGER OMNIBAR] Generando ${items.length} ítems en Bodega en estado 'ESPERANDO_RECEPCION'...`,
  );

  // En un entorno de producción real, aquí se llama a bodegaRepository.crearRecepcionEsperada()
  // y a presupuestoMaestroRepository.agregarCostoComprometido().
}
