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
    expect(html).toContain("OBRA PRO");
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
    expect(html).not.toMatch(/<img(?![^>]*\/marca\/)/); // el único <img> permitido es el logo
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

describe("renderCorreo — estilo formal (logo, resumen, etiquetas, pie)", () => {
  const origen = "https://app.ejemplo.cl";

  it("lleva el logo (sobre placa blanca, legible en modo oscuro) con texto alternativo y los enlaces reales del pie", () => {
    const { html } = renderCorreo({ titulo: "T", origen });
    expect(html).toContain('src="https://app.ejemplo.cl/marca/obrapro-email-placa.png"');
    expect(html).toContain('alt="OBRA PRO"');
    expect(html).toContain('href="https://app.ejemplo.cl/legal/terminos"');
    expect(html).toContain('href="https://app.ejemplo.cl/legal/privacidad"');
    expect(html).toContain('href="https://app.ejemplo.cl/dashboard/configuracion/seguridad"');
    expect(html).toContain('src="https://app.ejemplo.cl/marca/correo/campana-c.png"');
    expect(html).toContain("Por seguridad, no respondas a este mensaje.");
  });

  it("sin origen configurado el logo igual lleva una dirección absoluta", () => {
    const { html } = renderCorreo({ titulo: "T", origen: "" });
    expect(html).toMatch(/src="https:\/\/[^"]+\/marca\/obrapro-email-placa\.png"/);
  });

  it("la fecha del encabezado va en hora de Chile y en español", () => {
    // 18-nov 02:00 UTC sigue siendo 17-nov en Chile (UTC-3).
    const { html } = renderCorreo({ titulo: "T", origen, fecha: new Date("2026-11-18T02:00:00Z") });
    expect(html).toMatch(/Martes,? 17 de noviembre de 2026/);
  });

  it("muestra el rótulo del encabezado y, por defecto, 'Aviso automático'", () => {
    expect(renderCorreo({ titulo: "T", origen }).html).toContain("Aviso automático");
    expect(renderCorreo({ titulo: "T", origen, etiquetaEncabezado: "Resumen diario" }).html).toContain("Resumen diario");
  });

  it("con saludo, el titular va arriba y el saludo abre el cuerpo", () => {
    const { html, texto } = renderCorreo({ titulo: "tienes alertas", saludo: "Hola, Ana:", parrafos: ["Detalle"], origen });
    expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("Hola, Ana:"));
    expect(html.indexOf("Hola, Ana:")).toBeLessThan(html.indexOf("Detalle"));
    expect(texto).toContain("tienes alertas\n\nHola, Ana:\nDetalle");
  });

  it("dibuja las tarjetas de resumen (máximo 4) y escapa su contenido", () => {
    const { html, texto } = renderCorreo({
      titulo: "T",
      origen,
      resumen: [
        { valor: "3", etiqueta: "Vencidas", detalle: "Acción inmediata", tono: "critico" },
        { valor: "<b>5</b>", etiqueta: "Críticas", tono: "aviso" },
        { valor: "7", etiqueta: "Próximas" },
        { valor: "8", etiqueta: "Cuarta" },
        { valor: "9", etiqueta: "Quinta" },
      ],
    });
    expect(html).toContain("Vencidas");
    expect(html).toContain("&lt;b&gt;5&lt;/b&gt;");
    expect(html).not.toContain("Quinta");
    expect(texto).toContain("Vencidas: 3 (Acción inmediata)");
  });

  it("las etiquetas de estado salen redondas y de color según el tono", () => {
    const { html } = renderCorreo({
      titulo: "T",
      origen,
      tabla: {
        columnas: ["A", "Estado"],
        filas: [
          ["x", { texto: "VENCIDO", pildora: "critico" }],
          ["y", { texto: "PRÓXIMO", pildora: "neutro" }],
        ],
      },
    });
    expect(html).toMatch(/border-radius:999px;background:#FDECEC;color:#B91C1C[^>]*>&#9679;&nbsp;VENCIDO</);
    expect(html).toMatch(/background:#EFEFEC;color:#55554F[^>]*>&#9679;&nbsp;PRÓXIMO</);
  });

  it("una celda con subtexto lo muestra en una segunda línea escapada", () => {
    const { html, texto } = renderCorreo({
      titulo: "T",
      origen,
      tabla: { columnas: ["Obra"], filas: [[{ texto: "Edificio", subtexto: "<i>Fierro</i>\nLínea 2" }]] },
    });
    expect(html).toContain("&lt;i&gt;Fierro&lt;/i&gt;");
    expect(html).not.toContain("<i>Fierro");
    expect(texto).toContain("Edificio (&lt;i&gt;".replace("&lt;", "<").replace("&gt;", ">") + "Fierro</i> - Línea 2)");
  });
});
