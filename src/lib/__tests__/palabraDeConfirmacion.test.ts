import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** La palabra que se le pide escribir a la persona debe ser la que la pantalla acepta. */
describe("borrar cuenta: palabra de confirmación", () => {
  const fuente = readFileSync("src/app/dashboard/perfil/page.tsx", "utf8");

  it("la pantalla muestra exactamente la palabra que exige", () => {
    const exigidas = [...fuente.matchAll(/deleteConfirmText !== "([^"]+)"/g)].map((m) => m[1]);
    const mostrada = fuente.match(/escribe la palabra <strong[^>]*>([^<]+)<\/strong>/)?.[1];
    const ejemplo = fuente.match(/setDeleteConfirmText\(e\.target\.value\)\}\s*placeholder="([^"]+)"/)?.[1];
    expect(exigidas).toHaveLength(2);
    expect(new Set([...exigidas, mostrada, ejemplo]).size).toBe(1);
  });
});
