import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ACCESOS_PORTAL, BARRA_INFERIOR_PORTAL } from "./accesos";

const pagina = (href: string) =>
  join(process.cwd(), "src", "app", ...href.split("/").filter(Boolean), "page.tsx");

describe("accesos del portal del trabajador", () => {
  it("cada acceso apunta a una página que existe", () => {
    for (const a of ACCESOS_PORTAL) expect(existsSync(pagina(a.href)), a.href).toBe(true);
    for (const a of BARRA_INFERIOR_PORTAL) expect(existsSync(pagina(a.href)), a.href).toBe(true);
  });

  it("no hay accesos repetidos", () => {
    const claves = ACCESOS_PORTAL.map((a) => a.clave);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("las etiquetas son cortas para caber en un botón de celular", () => {
    for (const a of ACCESOS_PORTAL) expect(a.etiqueta.length, a.etiqueta).toBeLessThanOrEqual(14);
  });

  it("la barra inferior tiene exactamente 5 botones y empieza en Inicio", () => {
    expect(BARRA_INFERIOR_PORTAL).toHaveLength(5);
    expect(BARRA_INFERIOR_PORTAL[0].href).toBe("/portal");
  });

  it("toda página del portal con sesión es alcanzable desde el inicio", () => {
    const alcanzables = new Set(ACCESOS_PORTAL.map((a) => a.href));
    for (const h of ["/portal/asistencia", "/portal/remuneraciones", "/portal/documentos", "/portal/solicitudes", "/portal/historial", "/portal/perfil", "/portal/empresa", "/portal/ley-karin", "/portal/mis-datos", "/portal/derechos-arcop"]) {
      expect(alcanzables.has(h), h).toBe(true);
    }
  });
});
