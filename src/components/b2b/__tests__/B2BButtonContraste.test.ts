import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Etiquetas de apertura `<B2BButton …>` de un archivo, con llaves anidadas. */
function aperturas(fuente: string): string[] {
  const out: string[] = [];
  for (let i = fuente.indexOf("<B2BButton"); i >= 0; i = fuente.indexOf("<B2BButton", i + 1)) {
    let nivel = 0;
    let j = i;
    for (; j < fuente.length; j++) {
      if (fuente[j] === "{") nivel++;
      else if (fuente[j] === "}") nivel--;
      else if (fuente[j] === ">" && nivel === 0 && fuente[j - 1] !== "=") break;
    }
    out.push(fuente.slice(i, j));
  }
  return out;
}

describe("B2BButton: texto legible", () => {
  // Sin `variant`, el botón es tinta (fondo negro): con texto gris no se lee (contraste 2:1).
  it("ningún botón con texto secundario o apagado queda en la variante por defecto", () => {
    const raiz = join(process.cwd(), "src");
    const malos = (readdirSync(raiz, { recursive: true }) as string[])
      .filter((f) => f.endsWith(".tsx") && !f.includes("__tests__"))
      .flatMap((f) =>
        aperturas(readFileSync(join(raiz, f), "utf8"))
          .filter((t) => !/variant=/.test(t) && /[" ]text-\[var\(--text-(secondary|muted)\)\]/.test(t) && !/bg-|background/.test(t))
          .map(() => f),
      );
    expect(malos).toEqual([]);
  });
});
