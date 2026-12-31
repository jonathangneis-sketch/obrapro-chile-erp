import { neutralizarFormula } from "@/lib/export/celdaSegura";
import type { LibroResumen } from "@/types/finanzas";

const ETIQUETA_TIPO: Record<string, string> = {
  factura: "Factura",
  nota_credito: "Nota de Crédito",
  nota_debito: "Nota de Débito",
  boleta: "Boleta",
};

/** Escapa un valor para CSV (RFC 4180): comillas dobles y separadores. */
function celda(v: string | number): string {
  const t = String(neutralizarFormula(v));
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/**
 * Serializa un libro a CSV con `;` como separador (Excel en configuración
 * regional chilena abre `;` y no `,`). Las notas de crédito salen con montos
 * NEGATIVOS, igual que se suman en los totales del libro.
 */
export function libroToCsv(libro: LibroResumen): string {
  const filas: (string | number)[][] = [
    ["Tipo doc.", "Folio", "Fecha", "RUT", "Razón social", "Exento", "Neto", "IVA", "Total"],
  ];
  for (const l of libro.lineas) {
    const s = l.esAnulacion ? -1 : 1;
    filas.push([
      ETIQUETA_TIPO[l.tipoDocumento] ?? l.tipoDocumento,
      l.folio,
      l.fechaEmision,
      l.rutContraparte,
      l.razonSocial,
      l.montoExento * s,
      l.montoNeto * s,
      l.montoIva * s,
      l.montoTotal * s,
    ]);
  }
  filas.push([
    "TOTAL", "", "", "", `${libro.cantidadDocumentos} documentos`,
    libro.totalExento, libro.totalNeto, libro.totalIva, libro.totalGeneral,
  ]);
  return "﻿" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
}
