/**
 * Guardia del tema por defecto.
 *
 * Hubo tres "defaults" que se contradecían: el script anti-parpadeo de
 * layout.tsx elegía "graphite" (oscuro) o "light-enterprise" (azul marino)
 * según el modo del sistema operativo, y DEFAULT_THEME decía otra cosa. Ningún
 * usuario nuevo veía el diseño oficial (canvas). Estos tests fijan que los
 * tres caminos coincidan.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_THEME, THEMES, getThemeDefinition } from "../_definitions";

const layout = readFileSync(path.resolve(__dirname, "../../../app/layout.tsx"), "utf8");
const globals = readFileSync(path.resolve(__dirname, "../../../app/globals.css"), "utf8");

describe("tema por defecto = diseño oficial (canvas)", () => {
  it("DEFAULT_THEME es obrapro-canvas y es claro", () => {
    expect(DEFAULT_THEME).toBe("obrapro-canvas");
    expect(getThemeDefinition(DEFAULT_THEME).mode).toBe("light");
  });

  it("el tema canvas no tiene bloque propio: usa los tokens de :root", () => {
    expect(globals).not.toContain('[data-theme="obrapro-canvas"]');
    expect(globals).toMatch(/:root\s*\{[^}]*--bg-base:\s*#F4F4F0/i);
    expect(globals).toMatch(/:root\s*\{[^}]*--primary:\s*#F97316/i);
  });

  it("el script anti-parpadeo usa el mismo default y no mira el modo del SO", () => {
    expect(layout).toContain(`D='${DEFAULT_THEME}'`);
    expect(layout).not.toMatch(/prefers-color-scheme/);
  });

  it("todo tema oscuro está en la lista DK del script (si no, recarga en modo claro)", () => {
    const dk = layout.match(/DK=\[([^\]]*)\]/)?.[1] ?? "";
    for (const t of THEMES) {
      const enLista = dk.includes(`'${t.id}'`);
      expect({ tema: t.id, enListaOscuros: enLista }).toEqual({ tema: t.id, enListaOscuros: t.mode === "dark" });
    }
  });
});
