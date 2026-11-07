/**
 * 3-Way Match: Factura ↔ Orden de Compra ↔ Recepción
 *
 * Patrón estándar de control financiero en compras. Valida que lo que dice la
 * factura del proveedor coincida con lo que se pidió (OC) y con lo que
 * efectivamente se recibió en bodega (recepción). Las discrepancias pueden
 * ser legítimas (descuentos por pronto pago, diferencias de redondeo) o
 * señales de error/fraude.
 *
 * Tres dimensiones de validación:
 *   1. EXISTENCIA: ¿La factura referencia una OC real? ¿La OC está en estado
 *      que admite facturación (RECEPCIONADA o RECEPCIONADA_PARCIAL)?
 *   2. CANTIDAD: ¿Se facturó más de lo recibido?
 *   3. MONTO: ¿El monto de la factura está dentro de la tolerancia respecto
 *      al monto de la OC o de lo recibido?
 *
 * El resultado NO bloquea la creación de la factura (la factura puede existir
 * sin OC — servicios, subcontratos, etc.). Es una ALERTA que el service
 * expone y la UI puede mostrar antes de que alguien apruebe el pago.
 */

import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";
import type { OrdenCompra, ItemOC } from "@/types/abastecimiento";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";

// ── Tipos de resultado ──────────────────────────────────────────────────────

export type ThreeWayMatchSeverity = "ok" | "warning" | "error";

export interface ThreeWayMatchIssue {
  /** Dimensión afectada */
  dimension: "existencia" | "cantidad" | "monto";
  severity: ThreeWayMatchSeverity;
  /** Mensaje legible para la UI */
  mensaje: string;
  /** Datos numéricos para drill-down (opcional) */
  esperado?: number;
  real?: number;
}

export interface ThreeWayMatchResult {
  /** true si todos los checks pasan sin error */
  valido: boolean;
  /** Severidad más alta encontrada */
  severidadMaxima: ThreeWayMatchSeverity;
  /** Detalle de cada check */
  issues: ThreeWayMatchIssue[];
  /** Monto total de la OC (para referencia en la UI) */
  montoOC?: number;
  /** Monto total recibido según las cantidades × precios de la OC */
  montoRecibido?: number;
  /** Monto de la factura */
  montoFactura: number;
}

// ── Configuración ───────────────────────────────────────────────────────────

/**
 * Tolerancia de monto (porcentaje). Si la diferencia entre el monto de la
 * factura y el monto esperado (OC o recepción) es menor a este porcentaje,
 * se considera un WARNING (redondeo, ajuste menor). Si excede, es un ERROR.
 *
 * 2% es el estándar de la industria en construcción; cubre diferencias de
 * redondeo de IVA, fletes menores incluidos en factura, etc.
 */
const TOLERANCIA_MONTO_PCT = 0.02;

// ── Validación principal ────────────────────────────────────────────────────

/**
 * Ejecuta el 3-way match para una factura contra su OC.
 *
 * @param factura La factura recibida (CxP) a validar.
 * @param oc La Orden de Compra referenciada (puede ser null si `factura.ocId`
 *           no apunta a ninguna OC real).
 * @returns Resultado del match con issues y severidad.
 */
export function validarThreeWayMatch(
  factura: FacturaFinanzas,
  oc: OrdenCompra | null,
): ThreeWayMatchResult {
  const issues: ThreeWayMatchIssue[] = [];

  // ── 1. EXISTENCIA ─────────────────────────────────────────────────────
  if (!factura.ocId) {
    // Factura sin OC — legítimo (servicios, subcontratos) pero se informa.
    return {
      valido: true,
      severidadMaxima: "ok",
      issues: [
        {
          dimension: "existencia",
          severity: "ok",
          mensaje:
            "Factura sin OC asociada (servicio/subcontrato). No aplica 3-way match.",
        },
      ],
      montoFactura: factura.monto,
    };
  }

  if (!oc) {
    issues.push({
      dimension: "existencia",
      severity: "error",
      mensaje: `La factura referencia la OC "${factura.ocId}" pero no se encontró en el sistema.`,
    });
    return {
      valido: false,
      severidadMaxima: "error",
      issues,
      montoFactura: factura.monto,
    };
  }

  // Estado de la OC: solo RECEPCIONADA, RECEPCIONADA_PARCIAL o ENVIADA son válidos
  const estadosValidos = [
    "RECEPCIONADA",
    "RECEPCIONADA_PARCIAL",
    "ENVIADA",
    "APROBADA",
  ];
  if (!estadosValidos.includes(oc.estado)) {
    issues.push({
      dimension: "existencia",
      severity: "error",
      mensaje: `La OC ${oc.numero} está en estado "${oc.estado}" — no admite facturación.`,
    });
  }

  if (oc.estado === "ANULADA") {
    issues.push({
      dimension: "existencia",
      severity: "error",
      mensaje: `La OC ${oc.numero} está ANULADA. No se puede facturar contra una OC anulada.`,
    });
    return {
      valido: false,
      severidadMaxima: "error",
      issues,
      montoFactura: factura.monto,
    };
  }

  // ── 2. CANTIDAD — ¿Se recibió lo suficiente? ──────────────────────────
  const itemsSinRecepcion: string[] = [];
  let montoRecibido = 0;

  for (const item of oc.items) {
    const recibido = item.cantidadRecibidaAcumulada ?? 0;
    const precioEfectivo =
      item.precioUnitario * (1 - (item.descuento || 0) / 100);

    montoRecibido += recibido * precioEfectivo;

    if (recibido === 0) {
      itemsSinRecepcion.push(item.descripcion);
    }
  }

  if (itemsSinRecepcion.length === oc.items.length) {
    issues.push({
      dimension: "cantidad",
      severity: "error",
      mensaje: `Ningún ítem de la OC ${oc.numero} ha sido recibido. La factura llega antes de la recepción.`,
    });
  } else if (itemsSinRecepcion.length > 0) {
    issues.push({
      dimension: "cantidad",
      severity: "warning",
      mensaje: `${itemsSinRecepcion.length} de ${oc.items.length} ítems de la OC ${oc.numero} aún no se reciben: ${itemsSinRecepcion.slice(0, 3).join(", ")}${itemsSinRecepcion.length > 3 ? "…" : ""}.`,
    });
  }

  // ── 3. MONTO — ¿La factura coincide con lo pedido/recibido? ───────────
  const montoOC = oc.total; // incluye IVA
  const montoFactura = factura.monto;

  // 3a. Factura vs OC total
  const diffVsOC = Math.abs(montoFactura - montoOC);
  const pctDiffVsOC = montoOC > 0 ? diffVsOC / montoOC : 0;

  if (montoFactura > montoOC && pctDiffVsOC > TOLERANCIA_MONTO_PCT) {
    issues.push({
      dimension: "monto",
      severity: "error",
      mensaje:
        `El monto de la factura (${formatCLPCanonical(montoFactura)}) ` +
        `excede el total de la OC ${oc.numero} (${formatCLPCanonical(montoOC)}) ` +
        `en un ${(pctDiffVsOC * 100).toFixed(1)}%.`,
      esperado: montoOC,
      real: montoFactura,
    });
  } else if (pctDiffVsOC > TOLERANCIA_MONTO_PCT) {
    // Factura menor a la OC en más del 2% — puede ser recepción parcial, legítimo
    issues.push({
      dimension: "monto",
      severity: "warning",
      mensaje:
        `El monto de la factura (${formatCLPCanonical(montoFactura)}) ` +
        `difiere del total de la OC ${oc.numero} (${formatCLPCanonical(montoOC)}) ` +
        `en un ${(pctDiffVsOC * 100).toFixed(1)}%. Puede ser recepción parcial.`,
      esperado: montoOC,
      real: montoFactura,
    });
  }

  // 3b. Factura vs monto recibido (si hay recepciones)
  if (montoRecibido > 0) {
    // Agregar IVA al monto recibido (los precios unitarios de la OC son netos)
    const montoRecibidoConIVA = Math.round(montoRecibido * IVA_DIVISOR_BRUTO);
    const diffVsRecibido = Math.abs(montoFactura - montoRecibidoConIVA);
    const pctDiffVsRecibido =
      montoRecibidoConIVA > 0 ? diffVsRecibido / montoRecibidoConIVA : 0;

    if (
      montoFactura > montoRecibidoConIVA &&
      pctDiffVsRecibido > TOLERANCIA_MONTO_PCT
    ) {
      issues.push({
        dimension: "monto",
        severity: "error",
        mensaje:
          `El monto de la factura (${formatCLPCanonical(montoFactura)}) excede ` +
          `lo efectivamente recibido (${formatCLPCanonical(montoRecibidoConIVA)} con IVA) ` +
          `en un ${(pctDiffVsRecibido * 100).toFixed(1)}%.`,
        esperado: montoRecibidoConIVA,
        real: montoFactura,
      });
    }
  }

  // ── Resultado ─────────────────────────────────────────────────────────
  if (issues.length === 0) {
    issues.push({
      dimension: "monto",
      severity: "ok",
      mensaje: `3-way match OK — Factura (${formatCLPCanonical(montoFactura)}) coincide con OC ${oc.numero}.`,
    });
  }

  const severidadMaxima = issues.some((i) => i.severity === "error")
    ? "error"
    : issues.some((i) => i.severity === "warning")
      ? "warning"
      : "ok";

  return {
    valido: severidadMaxima !== "error",
    severidadMaxima,
    issues,
    montoOC,
    montoRecibido: Math.round(montoRecibido * IVA_DIVISOR_BRUTO),
    montoFactura,
  };
}

/**
 * Valida un lote de facturas contra sus OCs. Útil para la vista de CxP
 * que muestra el badge de match en cada fila.
 */
export function validarThreeWayMatchBatch(
  facturas: FacturaFinanzas[],
  ocs: Map<string, OrdenCompra>,
): Map<string, ThreeWayMatchResult> {
  const resultados = new Map<string, ThreeWayMatchResult>();
  for (const factura of facturas) {
    const oc = factura.ocId ? (ocs.get(factura.ocId) ?? null) : null;
    resultados.set(factura.id, validarThreeWayMatch(factura, oc));
  }
  return resultados;
}
