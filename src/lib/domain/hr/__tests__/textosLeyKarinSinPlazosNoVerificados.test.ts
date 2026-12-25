/**
 * Mientras `VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN` sea true, ninguna pantalla puede afirmar a la
 * persona denunciante que los plazos son "días hábiles", ni repetir cifras sin respaldo
 * (p. ej. "2 días hábiles" para remitir el informe a la DT). Guardia contra regresiones.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN } from "../plazosLeyKarin";

const RAIZ = join(__dirname, "../../../../..");
const leer = (rel: string) => readFileSync(join(RAIZ, rel), "utf-8");

describe("textos de Ley Karin hacia el denunciante y la empresa", () => {
  it("la unidad de los plazos sigue sin verificar (si cambia, revisar estos textos)", () => {
    expect(VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN).toBe(true);
  });

  it.each([
    "src/app/portal/ley-karin/page.tsx",
    "src/app/dashboard/rrhh/ley-karin/page.tsx",
  ])("%s no afirma plazos en días hábiles ni la cifra sin respaldo de 2 días", (ruta) => {
    // Se ignoran los comentarios de cabecera: solo cuenta el texto visible.
    const codigo = leer(ruta).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(codigo).not.toMatch(/\d+\s+días hábiles/i);
    expect(codigo).not.toMatch(/en días hábiles/i);
  });
});
