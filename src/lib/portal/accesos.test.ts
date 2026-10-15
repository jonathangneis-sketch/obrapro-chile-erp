import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  ACCESOS_PORTAL,
  BARRA_INFERIOR_PORTAL,
  GRUPOS_ACCESO,
  accesoActivo,
  accesosDeMas,
  botonBarraActivo,
} from "./accesos";

const pagina = (href: string) =>
  join(process.cwd(), "src", "app", ...href.split("/").filter(Boolean), "page.tsx");

const botonMas = BARRA_INFERIOR_PORTAL[4];

describe("accesos del portal del trabajador", () => {
  it("cada acceso apunta a una página que existe", () => {
    for (const a of ACCESOS_PORTAL) expect(existsSync(pagina(a.href)), a.href).toBe(true);
    for (const a of BARRA_INFERIOR_PORTAL) expect(existsSync(pagina(a.href)), a.href).toBe(true);
  });

  it("no hay accesos repetidos", () => {
    const claves = ACCESOS_PORTAL.map((a) => a.clave);
    expect(new Set(claves).size).toBe(claves.length);
    const hrefs = ACCESOS_PORTAL.map((a) => a.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("las etiquetas son cortas para caber en un botón de celular", () => {
    for (const a of ACCESOS_PORTAL) expect(a.etiqueta.length, a.etiqueta).toBeLessThanOrEqual(14);
  });

  it("cada acceso tiene título, detalle y un grupo que existe", () => {
    const grupos = new Set(GRUPOS_ACCESO.map((g) => g.grupo));
    for (const a of ACCESOS_PORTAL) {
      expect(a.titulo.trim(), a.clave).not.toBe("");
      expect(a.detalle.trim(), a.clave).not.toBe("");
      expect(grupos.has(a.grupo), a.clave).toBe(true);
    }
  });

  it("la barra inferior tiene exactamente 5 botones: Inicio · Asistencia · Pagos · Documentos · Más", () => {
    expect(BARRA_INFERIOR_PORTAL.map((b) => b.etiqueta)).toEqual(["Inicio", "Asistencia", "Pagos", "Documentos", "Más"]);
    expect(BARRA_INFERIOR_PORTAL[0].href).toBe("/portal");
    expect(botonMas.href).toBe("/portal/mas");
  });

  it("toda página del portal con sesión es alcanzable desde el inicio", () => {
    const alcanzables = new Set(ACCESOS_PORTAL.map((a) => a.href));
    for (const h of [
      "/portal/asistencia",
      "/portal/historial",
      "/portal/solicitudes",
      "/portal/remuneraciones",
      "/portal/documentos",
      "/portal/perfil",
      "/portal/empresa",
      "/portal/accidente",
      "/portal/ley-karin",
      "/portal/mis-datos",
      "/portal/derechos-arcop",
    ]) {
      expect(alcanzables.has(h), h).toBe(true);
    }
  });

  it("todo acceso sin botón propio en la barra aparece en «Más»", () => {
    const enMas = new Set(accesosDeMas().map((a) => a.href));
    for (const a of ACCESOS_PORTAL) {
      const enBarra = BARRA_INFERIOR_PORTAL.some((b) => b.href === a.href);
      expect(enBarra || enMas.has(a.href), a.href).toBe(true);
    }
    // Los de la barra no se repiten en «Más».
    for (const b of BARRA_INFERIOR_PORTAL) expect(enMas.has(b.href), b.href).toBe(false);
  });

  it("los accesos ya no llevan colores de decoración", () => {
    for (const a of ACCESOS_PORTAL) expect(a, a.clave).not.toHaveProperty("tono");
  });
});

describe("botón activo de la barra y del menú", () => {
  const [inicio, asistencia, pagos, documentos] = BARRA_INFERIOR_PORTAL;

  it("Inicio solo está activo en /portal", () => {
    expect(botonBarraActivo("/portal", inicio)).toBe(true);
    expect(botonBarraActivo("/portal/asistencia", inicio)).toBe(false);
  });

  it("los botones directos se activan también en sus subrutas", () => {
    expect(botonBarraActivo("/portal/asistencia", asistencia)).toBe(true);
    expect(botonBarraActivo("/portal/remuneraciones/2026-09", pagos)).toBe(true);
    expect(botonBarraActivo("/portal/documentos", documentos)).toBe(true);
    expect(botonBarraActivo("/portal/documentos-otros", documentos)).toBe(false);
  });

  it("«Más» se activa en su página y en toda página que cuelga de ella", () => {
    expect(botonBarraActivo("/portal/mas", botonMas)).toBe(true);
    for (const a of accesosDeMas()) expect(botonBarraActivo(a.href, botonMas), a.href).toBe(true);
    expect(botonBarraActivo("/portal", botonMas)).toBe(false);
    expect(botonBarraActivo("/portal/asistencia", botonMas)).toBe(false);
  });

  it("en cada página hay a lo más un botón activo", () => {
    for (const a of ACCESOS_PORTAL) {
      const activos = BARRA_INFERIOR_PORTAL.filter((b) => botonBarraActivo(a.href, b));
      expect(activos.length, a.href).toBe(1);
    }
  });

  it("sin ruta no hay nada activo", () => {
    expect(botonBarraActivo(null, inicio)).toBe(false);
    expect(accesoActivo(undefined, "/portal")).toBe(false);
  });

  it("accesoActivo sigue la misma regla en el menú lateral", () => {
    expect(accesoActivo("/portal", "/portal")).toBe(true);
    expect(accesoActivo("/portal/perfil", "/portal")).toBe(false);
    expect(accesoActivo("/portal/perfil", "/portal/perfil")).toBe(true);
    expect(accesoActivo("/portal/perfil/pin", "/portal/perfil")).toBe(true);
  });
});
