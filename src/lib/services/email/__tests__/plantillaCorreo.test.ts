import { describe, it, expect } from "vitest";
import { renderCorreo, esUrlHttp } from "../plantillaCorreo";

describe("plantilla de correo de ObraPro", () => {
  const base = {
    titulo: "Hay vencimientos urgentes",
    categoria: "Alerta crítica del sistema",
    tono: "critico" as const,
    puntos: ["23 alertas urgentes (16 vencidas).", "Solo se avisó en la campana."],
    boton: { texto: "Abrir el panel", url: "https://app.obrapro.cl/dashboard" },
    destinatario: "persona@empresa.cl",
  };

  it("declara el idioma español (sin esto Gmail ofrece 'traducir del inglés')", () => {
    expect(renderCorreo(base).html).toContain('<html lang="es">');
  });

  it("lleva la marca, el título, los puntos, el botón y el pie", () => {
    const { html } = renderCorreo(base);
    expect(html).toContain("ObraPro");
    expect(html).toContain("Hay vencimientos urgentes");
    expect(html).toContain("23 alertas urgentes (16 vencidas).");
    expect(html).toContain('href="https://app.obrapro.cl/dashboard"');
    expect(html).toContain("Abrir el panel");
    expect(html).toContain("persona@empresa.cl");
  });

  it("escapa todo texto que viene de datos (sin inyectar HTML)", () => {
    const { html, texto } = renderCorreo({
      titulo: "<script>alert(1)</script>",
      puntos: ['"><img src=x onerror=alert(1)>'],
      filas: [{ etiqueta: "Empresa", valor: "<b>Evil</b>" }],
      destinatario: "<x@y.cl>",
    });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>Evil</b>");
    expect(html).toContain("&lt;script&gt;");
    // El texto plano no es HTML: se deja tal cual.
    expect(texto).toContain("<script>alert(1)</script>");
  });

  it("descarta enlaces que no son http(s): no dibuja el botón", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,x", "ftp://x", "no es url", ""]) {
      const { html, texto } = renderCorreo({ titulo: "T", boton: { texto: "Ir", url } });
      expect(html).not.toContain("javascript:");
      expect(html).not.toContain(">Ir<");
      expect(texto).not.toContain("Ir:");
    }
    expect(esUrlHttp("https://obrapro.cl/x?a=1")).toBe(true);
  });

  it("usa un color distinto según el tono", () => {
    expect(renderCorreo({ titulo: "T", puntos: ["a"], tono: "critico" }).html).toContain("#B91C1C");
    expect(renderCorreo({ titulo: "T", puntos: ["a"], tono: "aviso" }).html).toContain("#B45309");
    expect(renderCorreo({ titulo: "T", puntos: ["a"], tono: "ok" }).html).toContain("#15803D");
  });

  it("siempre entrega una versión en texto plano legible", () => {
    const { texto } = renderCorreo({
      titulo: "Aviso",
      categoria: "Cobranza",
      parrafos: ["Mensaje."],
      filas: [{ etiqueta: "Monto", valor: "$1.000" }],
      puntos: ["Punto uno"],
      boton: { texto: "Abrir", url: "https://obrapro.cl" },
    });
    expect(texto).toContain("COBRANZA");
    expect(texto).toContain("Monto: $1.000");
    expect(texto).toContain("- Punto uno");
    expect(texto).toContain("Abrir: https://obrapro.cl");
  });

  it("sin detalle no deja una tarjeta vacía", () => {
    const { html } = renderCorreo({ titulo: "Solo mensaje", parrafos: ["Hola."] });
    expect(html).not.toContain("border-left:4px solid");
  });
});

describe("renderCorreo — tabla, negrita y enlaces", () => {
  it("dibuja la tabla con encabezados, celdas de color y escapa su contenido", () => {
    const { html, texto } = renderCorreo({
      titulo: "T",
      tabla: {
        columnas: ["Materia", "Estado"],
        filas: [["<b>x</b>", { texto: "VENCIDO", color: "#B91C1C", negrita: true }]],
      },
    });
    expect(html).toContain("Materia");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toMatch(/color:#B91C1C[^"]*">VENCIDO</);
    expect(texto).toContain("VENCIDO");
  });

  it("ignora un color de celda que no sea #RRGGBB", () => {
    const { html } = renderCorreo({
      titulo: "T",
      tabla: { columnas: ["A"], filas: [[{ texto: "X", color: 'red;background:url(x)' }]] },
    });
    expect(html).not.toContain("url(x)");
  });

  it("**negrita** se convierte en <strong> y en el texto plano se quitan los asteriscos", () => {
    const { html, texto } = renderCorreo({ titulo: "T", parrafos: ["Hay **2 alertas** hoy"] });
    expect(html).toMatch(/<strong[^>]*>2 alertas<\/strong>/);
    expect(texto).toContain("Hay 2 alertas hoy");
    expect(texto).not.toContain("**");
  });

  it("la negrita no deja pasar HTML escrito por una persona", () => {
    const { html } = renderCorreo({ titulo: "T", parrafos: ["**<img src=x onerror=1>**"] });
    expect(html).not.toContain("<img");
  });

  it("los enlaces secundarios solo aceptan http(s)", () => {
    const { html } = renderCorreo({
      titulo: "T",
      enlaces: [
        { texto: "Bueno", url: "https://obrapro.cl/a?x=1&y=2" },
        { texto: "Malo", url: "javascript:alert(1)" },
      ],
    });
    expect(html).toContain('href="https://obrapro.cl/a?x=1&amp;y=2"');
    expect(html).not.toContain("javascript:");
  });

  it("respeta los saltos de línea de los párrafos", () => {
    expect(renderCorreo({ titulo: "T", parrafos: ["a\nb"] }).html).toContain("white-space:pre-line");
  });
});
