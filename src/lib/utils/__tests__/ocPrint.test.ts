import { describe, it, expect } from "vitest";
import { escapeHtml, buildOCPrintHTML } from "../ocPrint";
import type { OrdenCompra } from "@/types/abastecimiento";

describe("escapeHtml", () => {
  it("escapa caracteres peligrosos", () => {
    expect(escapeHtml(`<img src=x onerror="a()">&'`)).toBe(
      "&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;",
    );
  });
  it("tolera null y undefined", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("buildOCPrintHTML", () => {
  it("no deja pasar HTML inyectado desde descripciones", () => {
    const oc = {
      id: "1",
      numero: "OC-2026-0001",
      proveedorNombre: "<script>alert(1)</script>",
      moneda: "CLP",
      estado: "APROBADA",
      items: [
        { id: "i", descripcion: "<b onclick=x>Cemento</b>", unidad: "sc", cantidad: 1, precioUnitario: 100, descuento: 0, total: 100 },
      ],
      subtotal: 100,
      iva: 19,
      total: 119,
    } as unknown as OrdenCompra;
    const html = buildOCPrintHTML(oc, "Proyecto <x>");
    expect(html).not.toContain("<script>alert(1)");
    expect(html).not.toContain("<b onclick=x>");
    expect(html).toContain("&lt;b onclick=x&gt;");
    expect(html).toContain("Proyecto &lt;x&gt;");
  });
});
