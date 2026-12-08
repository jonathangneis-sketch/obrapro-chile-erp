/**
 * ObraPro Chile — CORE CALCULATION ENGINE v2.2 (Hardened & Extended)
 */

import {
  APUItem,
  Presupuesto,
  AuditLogEntry,
  CalculationError,
  TechnicalMemo,
} from "@/types/presupuestos";

import { CALCULATION_LIMITS } from "@/lib/kernel/constants/limits";
import { insumosDB } from "../data/ondacDB";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
} from "@/lib/domain/economia";

// Helper function for SHA-256 hash using Web Crypto API (supported on client & server)
async function sha256(message: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await globalThis.crypto.subtle.digest(
    "SHA-256",
    msgBuffer,
  );
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------------------
// CAPA DE VALIDACIÓN
// ---------------------------------------------------------------------------

export const Validators = {
  validateAPUItem(item: APUItem): void {
    if (!item.descripcion?.trim()) {
      throw new CalculationError(
        "CAMPO_REQUERIDO",
        "descripcion",
        "El ítem de APU requiere descripción.",
      );
    }

    if (item.cantidad <= 0 || item.cantidad > CALCULATION_LIMITS.CANTIDAD_MAX) {
      throw new CalculationError(
        "CANTIDAD_INVALIDA",
        "cantidad",
        `Cantidad fuera de rango (0 - ${CALCULATION_LIMITS.CANTIDAD_MAX.toLocaleString()}).`,
      );
    }
  },
};

export interface APUCalculationResult {
  itemId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioMaterial: number;
  precioManoObra: number;
  precioEquipo: number;
  precioUnitario: number;
  costoDirecto: number;
}

export class CalculationEngine {
  /**
   * Calcula automáticamente el costo unitario y total de una partida del catálogo ONDAC.
   * La fórmula calcula el costo directo puro.
   */
  public static calcularPartidaAutomatica(
    itemId: string,
    cantidad: number,
  ): APUCalculationResult | null {
    const item = insumosDB.find((x) => x.id === itemId);
    if (!item) return null;

    let precioMaterial = 0;
    let precioManoObra = 0;
    let precioEquipo = 0;

    if (item.tipoInsumo === 1) {
      precioManoObra = item.precioBase * (1 + (item.leyesSociales || 0));
    } else if (item.tipoInsumo === 2) {
      precioEquipo = item.precioBase * (1 + (item.desgasteHerramientas || 0));
    } else if (item.tipoInsumo === 3) {
      precioMaterial = item.precioBase * (1 + (item.porcentajeMerma || 0));
    }

    // Costo unitario
    const precioUnitario = precioMaterial + precioManoObra + precioEquipo;
    const costoDirecto = precioUnitario * cantidad;

    return {
      itemId: item.id,
      codigo: item.codigo,
      descripcion: item.descripcion,
      unidad: item.unidad,
      cantidad,
      precioMaterial,
      precioManoObra,
      precioEquipo,
      precioUnitario: Math.round(precioUnitario),
      costoDirecto: Math.round(costoDirecto),
    };
  }

  /**
   * Calcula los totales de un presupuesto y redondea montos según la normativa de facturación.
   */
  public static calculateBudget(presupuesto: Presupuesto): Presupuesto {
    if (!presupuesto) {
      throw new Error("Presupuesto no proveído");
    }

    const itemsCalculados = (presupuesto.items || []).map((item) => {
      const cantidad = item.cantidad || 0;
      const precioUnitario = item.precioUnitario || 0;
      const total = Math.round(cantidad * precioUnitario);
      return {
        ...item,
        cantidad,
        precioUnitario,
        total,
      };
    });

    const costoDirecto = itemsCalculados.reduce(
      (sum, item) => sum + item.total,
      0,
    );

    // Cierre financiero DELEGADO al motor unificado (NCh 1156, dominio economía).
    // Bases configurables: usa las del snapshot del presupuesto si existen;
    // de lo contrario, default trazable (todos los % sobre CD).
    const bases = presupuesto.basesCalculo;
    const cierre = calcularCierreFinanciero(costoDirecto, {
      ...CONFIGURACION_ECONOMICA_DEFAULT,
      gastosGenerales: {
        pct: presupuesto.porcentajes?.gastosGenerales ?? 0,
        base: "CD",
      },
      imprevistos: {
        pct: presupuesto.porcentajes?.imprevistos ?? 0,
        base: bases?.imprevistos ?? "CD",
      },
      utilidad: {
        pct: presupuesto.porcentajes?.utilidad ?? 0,
        base: bases?.utilidad ?? "CD",
      },
      ivaPct: presupuesto.porcentajes?.iva ?? 19,
      razon: "Cálculo de presupuesto (CalculationEngine.calculateBudget)",
    });

    return {
      ...presupuesto,
      items: itemsCalculados,
      totales: {
        costoDirecto: cierre.costoDirecto,
        montoGastosGenerales: cierre.gastosGenerales.monto,
        montoUtilidad: cierre.utilidad.monto,
        montoImprevistos: cierre.imprevistos.monto,
        totalNeto: cierre.subtotalNeto,
        montoIva: cierre.montoIva,
        totalBruto: cierre.totalPresupuesto,
      },
      configuracionAplicada: cierre.configuracionAplicada,
    };
  }

  /**
   * Genera una entrada de registro de auditoría firmada criptográficamente.
   */
  public static async generateAuditLog(
    action: string,
    userId: string,
    reason: string,
  ): Promise<AuditLogEntry> {
    const timestamp = new Date().toISOString();
    const payload = `${action}|${userId}|${timestamp}|${reason}`;
    const integrityHash = await sha256(payload);

    return {
      id: crypto.randomUUID(),
      timestamp,
      userId,
      action,
      reason,
      integrityHash,
    };
  }

  /**
   * Genera un memorándum técnico normativo.
   */
  public static async generateTechnicalMemo(
    tipo: TechnicalMemo["tipo"],
    datos: Record<string, string | number>,
    _userId: string,
  ): Promise<TechnicalMemo> {
    void _userId;
    const timestamp = new Date().toISOString();
    const hash = await sha256(`${tipo}|${JSON.stringify(datos)}|${timestamp}`);

    const titles: Record<string, string> = {
      RIC_ELECTRICO: "Memoria Técnica Eléctrica (RIC)",
      RIDDA_SANITARIO: "Memoria Técnica Sanitaria (RIDDA)",
      TC6_GAS: "Memoria Técnica de Gas (TC6)",
      OGUC_TERMICO: "Memoria Técnica Térmica (OGUC)",
    };

    /**
     * ⚠ CORREGIDO 07-ago-2026 — este método devolvía como conclusión fija
     * "Diseño cumple con normativa vigente." y como resumen "Validación
     * normativa realizada por Motor de Cálculo ObraPro".
     *
     * Ninguna de las dos afirmaciones podía ser cierta: la función recibe
     * `tipo`, `datos` y `_userId` — NO recibe ningún resultado de validación,
     * ni llama a ningún motor de especialidad. Emitía un veredicto de
     * cumplimiento sobre datos que nunca miró, y ese texto termina impreso en
     * la memoria técnica que el proyectista presenta.
     *
     * El hash SHA-256 sí es real (se calcula arriba), pero prueba que el
     * documento no fue alterado después de generarse — no que su contenido
     * sea normativamente correcto. Son cosas distintas y la conclusión las
     * mezclaba.
     *
     * Nota: no se encontró ningún llamador de este método en `src/`
     * (verificado 07-ago-2026). Se corrige igual para que no se reactive con
     * la afirmación falsa incorporada.
     */
    return {
      id: crypto.randomUUID(),
      tipo,
      titulo: titles[tipo] || "Memoria Técnica",
      resumenEjecutivo:
        "Documento generado por ObraPro con los datos técnicos ingresados. " +
        "No incluye una verificación normativa automática.",
      datosTecnicos: datos,
      conclusiones: [
        "Los datos técnicos de este documento requieren revisión y firma de un profesional habilitado antes de su presentación.",
        "Hash SHA-256 incorporado: permite detectar alteraciones posteriores del documento (no acredita cumplimiento normativo).",
      ],
      generadoEn: timestamp,
      integrityHash: hash,
    };
  }
}
