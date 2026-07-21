/**
 * ObraPro Chile — Helper de impresión para Órdenes de Compra
 * Separado en .ts (no .tsx) para evitar conflictos con el parser JSX.
 */

import type { OrdenCompra } from "@/types/abastecimiento";
import { ESTADO_OC_LABELS } from "@/types/abastecimiento";
import { formatearMonto } from "@/lib/services/abastecimientoService";

export function buildOCPrintHTML(oc: OrdenCompra): string {
  const itemRows = oc.items
    .map((it) => {
      const cols = [
        it.descripcion,
        it.unidad,
        String(it.cantidad),
        formatearMonto(it.precioUnitario, oc.moneda),
        it.descuento + "%",
        formatearMonto(it.total, oc.moneda),
      ]
        .map((c) => "<td>" + c + "</td>")
        .join("");
      return "<tr>" + cols + "</tr>";
    })
    .join("");

  const css = [
    "body{font-family:Arial,sans-serif;font-size:12px;padding:20px}",
    "h1{font-size:16px}",
    "table{width:100%;border-collapse:collapse}",
    "th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}",
    "th{background:#f5f5f5}",
    "tfoot td{font-weight:bold}",
  ].join("");

  const header = [
    "<h1>Orden de Compra " + oc.numero + "</h1>",
    "<p><strong>Proveedor:</strong> " + oc.proveedorNombre + "</p>",
    "<p><strong>Estado:</strong> " + ESTADO_OC_LABELS[oc.estado],
    " | <strong>Moneda:</strong> " + oc.moneda + "</p>",
  ].join("");

  const thead =
    "<thead><tr>" +
    ["Descripción", "Unidad", "Cantidad", "P. Unitario", "Desc.", "Total"]
      .map((h) => "<th>" + h + "</th>")
      .join("") +
    "</tr></thead>";

  const tfoot = [
    "<tfoot>",
    '<tr><td colspan="5">Subtotal</td><td>' +
      formatearMonto(oc.subtotal, oc.moneda) +
      "</td></tr>",
    '<tr><td colspan="5">IVA 19%</td><td>' +
      formatearMonto(oc.iva, oc.moneda) +
      "</td></tr>",
    '<tr><td colspan="5">TOTAL</td><td>' +
      formatearMonto(oc.total, oc.moneda) +
      "</td></tr>",
    "</tfoot>",
  ].join("");

  const table =
    "<table>" + thead + "<tbody>" + itemRows + "</tbody>" + tfoot + "</table>";

  const obs = oc.observaciones
    ? '<p style="margin-top:20px">' + oc.observaciones + "</p>"
    : "";

  return [
    "<!DOCTYPE html>",
    "<html><head>",
    '<meta charset="utf-8">',
    "<title>OC " + oc.numero + "</title>",
    "<style>" + css + "</style>",
    "</head><body>",
    header,
    table,
    obs,
    "</body></html>",
  ].join("\n");
}

export function printOC(oc: OrdenCompra): void {
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(buildOCPrintHTML(oc));
  win.document.close();
  win.print();
}
