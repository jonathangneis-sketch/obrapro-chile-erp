/**
 * Guardia de accesibilidad: un botón que solo contiene un ícono debe tener
 * nombre propio (`aria-label` o `title`). Sin él, un lector de pantalla dice
 * "botón" a secas y la persona no sabe qué hace (cerrar, guardar, volver).
 * Es una revisión estática de las formas simples `<button …><Icono … /></button>`;
 * no reemplaza una auditoría con navegador.
 */

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(process.cwd(), "src");

function tsx(dir: string, acum: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre === "__tests__" || nombre === "node_modules") continue;
      tsx(ruta, acum);
    } else if (nombre.endsWith(".tsx")) {
      acum.push(ruta);
    }
  }
  return acum;
}

describe("botones con solo ícono", () => {
  it("todos tienen aria-label o title", () => {
    const sinNombre: string[] = [];
    for (const ruta of tsx(RAIZ)) {
      const texto = readFileSync(ruta, "utf8");
      for (const m of texto.matchAll(/<button\b([^>]*)>\s*<[A-Z][A-Za-z0-9]*\s[^>]*\/>\s*<\/button>/g)) {
        if (/aria-label|aria-labelledby|title=/.test(m[1])) continue;
        const linea = texto.slice(0, m.index).split("\n").length;
        sinNombre.push(`${ruta.replace(RAIZ, "src")}:${linea}`);
      }
    }
    expect(sinNombre, `Botones de solo ícono sin nombre accesible:\n${sinNombre.join("\n")}`).toEqual([]);
  });
});
