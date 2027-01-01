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
import {
  DEFAULT_THEME,
  LEGACY_THEME_MAP,
  THEMES,
  getThemeDefinition,
  isValidThemeId,
  normalizeThemeId,
} from "../_definitions";

const layout = readFileSync(
  path.resolve(__dirname, "../../../app/layout.tsx"),
  "utf8",
);
const globals = readFileSync(
  path.resolve(__dirname, "../../../app/globals.css"),
  "utf8",
);

/**
 * Extrae el cuerpo del bloque CSS cuya lista de selectores incluye `selector`.
 *
 * Dos decisiones, para que el test vigile el contenido y no la forma:
 *  · Se ignoran las apariciones dentro de un comentario — el archivo nombra el
 *    tema en su cabecera, y quedarse con esa mención devolvía el bloque claro.
 *  · No se exige `selector {` pegado: el bloque oscuro se declara con lista
 *    (`[data-theme="graphite"], [data-mode="dark"], :root.dark {`).
 */
function bloqueCss(selector: string): string {
  let desde = -1;
  let buscar = 0;
  for (;;) {
    const idx = globals.indexOf(selector, buscar);
    if (idx < 0) return "";
    const comentarioAbierto = globals.lastIndexOf("/*", idx);
    const comentarioCerrado = globals.lastIndexOf("*/", idx);
    if (comentarioAbierto === -1 || comentarioAbierto < comentarioCerrado) {
      desde = idx;
      break;
    }
    buscar = idx + selector.length;
  }

  const inicio = globals.indexOf("{", desde);
  if (inicio < 0) return "";
  const fin = globals.indexOf("}", inicio);
  if (fin < 0) return "";
  return globals.slice(inicio + 1, fin);
}

describe("tema por defecto = diseño oficial (canvas)", () => {
  it("DEFAULT_THEME es obrapro-canvas y es claro", () => {
    expect(DEFAULT_THEME).toBe("obrapro-canvas");
    expect(getThemeDefinition(DEFAULT_THEME).mode).toBe("light");
  });

  it("el tema canvas no tiene bloque propio: usa los tokens de :root", () => {
    expect(globals).not.toContain('[data-theme="obrapro-canvas"]');
    expect(globals).toMatch(/:root\s*\{[^}]*--bg-base:\s*#F2F2F7/i);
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
      expect({ tema: t.id, enListaOscuros: enLista }).toEqual({
        tema: t.id,
        enListaOscuros: t.mode === "dark",
      });
    }
  });
});

describe("solo dos temas: canvas (claro) y graphite (oscuro)", () => {
  it("THEMES expone exactamente canvas y graphite", () => {
    expect(THEMES.map((t) => t.id)).toEqual(["obrapro-canvas", "graphite"]);
  });

  it("cada tema (salvo canvas, que vive en :root) tiene su bloque [data-theme] en globals.css", () => {
    for (const t of THEMES) {
      if (t.id === DEFAULT_THEME) continue;
      expect(globals).toContain(`[data-theme="${t.id}"]`);
    }
  });

  it("globals.css no conserva bloques de temas retirados", () => {
    const bloques = [...globals.matchAll(/\[data-theme="([^"]+)"\]/g)].map(
      (m) => m[1],
    );
    for (const id of new Set(bloques)) {
      expect(isValidThemeId(id), `bloque huérfano [data-theme="${id}"]`).toBe(
        true,
      );
    }
  });

  it("los temas retirados migran: oscuros → graphite, light-enterprise → canvas", () => {
    for (const id of [
      "midnight",
      "ingenieria-clasica",
      "ocean",
      "emerald",
      "royal",
      "sunset",
      "obrapro-industrial",
    ]) {
      expect(normalizeThemeId(id)).toBe("graphite");
    }
    expect(normalizeThemeId("light-enterprise")).toBe("obrapro-canvas");
    expect(normalizeThemeId("graphite")).toBe("graphite");
    expect(normalizeThemeId("obrapro-canvas")).toBe("obrapro-canvas");
    expect(normalizeThemeId("tema-inexistente")).toBeNull();
    expect(normalizeThemeId("constructor")).toBeNull();
    expect(normalizeThemeId(null)).toBeNull();
  });

  it("el mapa LG del script anti-parpadeo coincide con LEGACY_THEME_MAP", () => {
    const lg = layout.match(/LG=\{([^}]*)\}/)?.[1] ?? "";
    const delScript = Object.fromEntries(
      [...lg.matchAll(/'([^']+)':'([^']+)'/g)].map((m) => [m[1], m[2]]),
    );
    expect(delScript).toEqual(LEGACY_THEME_MAP);
  });

  it("graphite toma el acento cálido de la escena nocturna, sin sombra en tarjetas y con --status-info neutro", () => {
    const grafito = bloqueCss('[data-theme="graphite"]');
    const claro = globals.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
    // Luz ambiental (1-ene-2027): de noche el acento sale de la foto (#E9AE72).
    expect(grafito).toMatch(/--primary:\s*#E9AE72/i);
    expect(grafito).toMatch(/--shadow-card:\s*none/);
    // Informativo = gris, no azul (#2D6BE4 / #3b82f6 / #0ea5e9 / #6366f1).
    expect(claro).toMatch(/--status-info:\s*#4B4B53/i);
    expect(grafito).toMatch(/--status-info:\s*#A1A1AA/i);
  });

  it("el @theme declara esquinas suaves y sombras tenues (decisión del dueño, 29-dic-2026)", () => {
    for (const token of ["--radius", "--radius-xs", "--radius-xl"]) {
      expect(globals).toMatch(new RegExp(`${token}\\s*:\\s*[1-9]\\d*px`));
    }
    // Ninguna sombra pasa del 20 %: el producto no «flota».
    const claro = globals.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
    const opacidades = [...claro.matchAll(/rgb\(0 0 0 \/ (0\.\d+)\)/g)].map((m) => Number(m[1]));
    expect(opacidades.length).toBeGreaterThan(0);
    expect(Math.max(...opacidades)).toBeLessThanOrEqual(0.2);
    // La regla que forzaba todo cuadrado no puede volver.
    expect(globals).not.toMatch(/border-radius:\s*0px\s*!important/);
  });
});
