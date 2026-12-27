/**
 * Guardia: ningún `var(--x)` sin valor de respaldo puede apuntar a una variable
 * CSS que no existe en ninguna parte del código.
 *
 * Por qué importa: una variable inexistente no da error, el navegador
 * simplemente ignora la propiedad. Así, las filas con error de la cubicación
 * no se veían en rojo (`--status-danger` no existía) y varios bordes y avisos
 * quedaban sin color. Los casos con valor de respaldo, como
 * `var(--x, #fff)`, son seguros y no se revisan aquí.
 */

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(process.cwd(), "src");
const EXT = /\.(css|tsx?|mdx?)$/;

// Variables que crean las librerías en tiempo de ejecución, no el código propio.
const DE_LIBRERIA = /^--(tw-|radix-|base-ui-|cmdk-|framer-|toast-|sonner-|rsbs-)/;

function archivos(dir: string, acum: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre === "__tests__" || nombre === "node_modules") continue;
      archivos(ruta, acum);
    } else if (EXT.test(nombre)) {
      acum.push(ruta);
    }
  }
  return acum;
}

describe("variables CSS", () => {
  it("toda var(--x) sin respaldo apunta a una variable definida", () => {
    const textos = archivos(RAIZ).map((ruta) => ({ ruta, texto: readFileSync(ruta, "utf8") }));

    // Definida = aparece como `--x:` (CSS o estilos en línea) o como clave `"--x"` (style={{ "--x": … }})
    // o con `setProperty("--x", …)`.
    const definidas = new Set<string>();
    for (const { texto } of textos) {
      for (const m of texto.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) definidas.add(m[1]);
      for (const m of texto.matchAll(/["'`](--[a-zA-Z0-9_-]+)["'`]\s*[:,]/g)) definidas.add(m[1]);
    }

    const faltantes: string[] = [];
    for (const { ruta, texto } of textos) {
      // `var(--x)` con el paréntesis cerrándose enseguida = sin valor de respaldo.
      for (const m of texto.matchAll(/var\((--[a-zA-Z0-9_-]+)\)/g)) {
        const nombre = m[1];
        if (definidas.has(nombre) || DE_LIBRERIA.test(nombre)) continue;
        faltantes.push(`${nombre}  (${ruta.replace(RAIZ, "src")})`);
      }
    }

    expect(
      faltantes,
      `Variables CSS usadas sin definir y sin valor de respaldo:\n${faltantes.join("\n")}`,
    ).toEqual([]);
  });
});
