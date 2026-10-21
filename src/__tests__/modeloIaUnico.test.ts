/**
 * Ninguna ruta escribe el nombre del modelo de IA a mano.
 *
 * Oct-2026: Google retiró `gemini-1.5-*` y `gemini-2.5-flash` para proyectos
 * nuevos; /api/ai, la academia, el copiloto y el análisis de bases tenían el
 * nombre fijo en el código y quedaron caídos aunque `GEMINI_MODEL` estuviera
 * configurado en Vercel. Todo debe pasar por `modeloActual()`.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = path.resolve(__dirname, "..");
const PERMITIDO = path.join("lib", "ai", "asistentes", "gemini.ts");

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" || e.name === "node_modules" ? [] : archivos(ruta);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [ruta] : [];
  });
}

describe("modelo de IA único", () => {
  it("solo lib/ai/asistentes/gemini.ts nombra un modelo Gemini", () => {
    const culpables = archivos(RAIZ)
      .filter((f) => !f.endsWith(PERMITIDO))
      .filter((f) => /["'`/]gemini-\d/.test(fs.readFileSync(f, "utf8")))
      .map((f) => path.relative(RAIZ, f));
    expect(culpables, "usa modeloActual() de @/lib/ai/asistentes/gemini").toEqual([]);
  });
});
