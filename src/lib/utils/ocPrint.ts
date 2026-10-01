/**
 * ObraPro Chile — Helper de impresión para Órdenes de Compra
 * Separado en .ts (no .tsx) para evitar conflictos con el parser JSX.
 */

import type { OrdenCompra } from "@/types/abastecimiento";
import { ESTADO_OC_LABELS } from "@/types/abastecimiento";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import { formatFechaCL } from "@/lib/utils/fechaChile";

/**
 * Escapa texto de usuario antes de interpolarlo en el HTML de impresión:
 * descripciones, proveedor y observaciones son texto libre (y pueden venir de
 * una oferta de proveedor), y `document.write` los ejecutaría como HTML.
 */
export function escapeHtml(valor: unknown): string {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildOCPrintHTML(oc: OrdenCompra, nombreProyecto?: string): string {
  const itemRows = oc.items
    .map((it) => {
      const cols = [
        it.descripcion,
        it.unidad,
        String(it.cantidad),
        formatearMonto(it.precioUnitario, oc.moneda),
        (it.descuento ?? 0) + "%",
        formatearMonto(it.total, oc.moneda),
      ]
        .map((c) => "<td>" + escapeHtml(c) + "</td>")
        .join("");
      return "<tr>" + cols + "</tr>";
    })
    .join("");

  // Hoja de impresión: documento aparte, sin acceso a las variables CSS del
  // tema, y siempre sobre papel blanco, por eso los colores son literales.
  const css = [
    "body{font-family:Arial,sans-serif;font-size:12px;padding:20px}",
    "h1{font-size:16px}",
    "table{width:100%;border-collapse:collapse}",
    "th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}",
    "th{background:#f5f5f5}",
    "tfoot td{font-weight:bold}",
  ].join("");

  const header = [
    "<h1>Orden de Compra " + escapeHtml(oc.numero) + "</h1>",
    "<p><strong>Proveedor:</strong> " + escapeHtml(oc.proveedorNombre) + "</p>",
    nombreProyecto
      ? "<p><strong>Proyecto:</strong> " + escapeHtml(nombreProyecto) + "</p>"
      : "",
    "<p><strong>Emitida:</strong> " + escapeHtml(formatFechaCL(oc.creadoEn)),
    " | <strong>Entrega esperada:</strong> " + escapeHtml(formatFechaCL(oc.fechaEntregaEsperada)) + "</p>",
    "<p><strong>Condiciones de pago:</strong> " + escapeHtml(oc.condicionesPago || "—"),
    " | <strong>Estado:</strong> " + escapeHtml(ESTADO_OC_LABELS[oc.estado] ?? oc.estado),
    " | <strong>Moneda:</strong> " + escapeHtml(oc.moneda) + "</p>",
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
    ? '<p style="margin-top:20px"><strong>Observaciones:</strong> ' + escapeHtml(oc.observaciones) + "</p>"
    : "";

  return [
    "<!DOCTYPE html>",
    "<html><head>",
    '<meta charset="utf-8">',
    "<title>OC " + escapeHtml(oc.numero) + "</title>",
    "<style>" + css + "</style>",
    "</head><body>",
    header,
    table,
    obs,
    "</body></html>",
  ].join("\n");
}

/** Abre la OC para imprimir. Devuelve false si el navegador bloqueó la ventana. */
export function printOC(oc: OrdenCompra, nombreProyecto?: string): boolean {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(buildOCPrintHTML(oc, nombreProyecto));
  win.document.close();
  win.print();
  return true;
}
