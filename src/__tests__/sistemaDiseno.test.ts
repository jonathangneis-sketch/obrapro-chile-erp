/**
 * Guardia del sistema de diseño — ObraPro Chile
 *
 * 29-dic-2026: el dueño pidió esquinas suaves. Los radios siguen saliendo solo
 * de los tokens; lo que cambió es su valor.
 *
 * QUÉ PROTEGE: que ningún componente vuelva a escribir un radio de esquina a
 * mano, por fuera de los tokens.
 *
 * POR QUÉ EXISTE: el sistema es de esquina recta (`--radius-*: 0px` en
 * `globals.css`). Pese a eso, la app se veía redondeada en varias pantallas
 * por dos vías distintas — auditoría de diseño 22-sep-2026:
 *
 *   1. `--radius-3xl` y `--radius-4xl` no estaban declarados, y Tailwind v4
 *      cae a su valor por defecto cuando falta el token. Ya corregido.
 *   2. Setenta y seis clases con valores arbitrarios (`rounded-[2rem]`,
 *      `rounded-[24px]`, …) que no leen ningún token y por eso sobrevivían a
 *      cualquier cambio del sistema. Ya normalizadas.
 *
 * La corrección sin esta guardia dura hasta el próximo componente que alguien
 * pegue de otro lado. El test convierte la regresión en un build rojo.
 *
 * QUÉ SÍ SE PERMITE:
 *   - La escala nombrada (`rounded-lg`, `rounded-2xl`, …): lee los tokens.
 *   - `rounded-full`: círculos intencionales — avatares, puntos de estado,
 *     spinners. Es una decisión de diseño, no un descuido.
 *   - Arbitrarios que referencian un token (`rounded-[min(var(--radius-md),8px)]`).
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RAICES = ["src/app", "src/components"];
const EXTENSIONES = [".tsx", ".ts"];

/** Arbitrario con una longitud literal: px, rem, em o número suelto. */
const RADIO_ARBITRARIO = /rounded(?:-[trbl]{1,2})?-\[[^\]]*\]/g;

function archivosFuente(dir: string, acc: string[] = []): string[] {
  for (const entrada of readdirSync(dir)) {
    const ruta = join(dir, entrada);
    if (statSync(ruta).isDirectory()) {
      if (entrada === "node_modules" || entrada === ".next") continue;
      archivosFuente(ruta, acc);
    } else if (EXTENSIONES.some((e) => entrada.endsWith(e))) {
      acc.push(ruta);
    }
  }
  return acc;
}

describe("sistema de diseño — radios de esquina", () => {
  it("ningún componente escribe un radio arbitrario por fuera de los tokens", () => {
    const infractores: string[] = [];

    for (const raiz of RAICES) {
      for (const ruta of archivosFuente(raiz)) {
        const contenido = readFileSync(ruta, "utf-8");
        const encontrados = contenido.match(RADIO_ARBITRARIO) ?? [];
        for (const clase of encontrados) {
          // Un arbitrario que referencia un token sigue siendo parte del
          // sistema: cambia solo si cambia el token.
          if (clase.includes("var(--radius")) continue;
          // `rounded-[inherit]` no fija una medida: la hereda del contenedor.
          // Lo usa un primitivo de shadcn y es correcto.
          if (clase.includes("inherit")) continue;
          infractores.push(`${ruta.replace(/\\/g, "/")} → ${clase}`);
        }
      }
    }

    expect(
      infractores,
      infractores.length === 0
        ? ""
        : "Radios de esquina escritos a mano, fuera del sistema de diseño.\n" +
            "Usa la escala nombrada (rounded-none, rounded-lg, …), que lee los\n" +
            "tokens de globals.css, o rounded-full si de verdad es un círculo:\n\n" +
            infractores.map((i) => `  ${i}`).join("\n") +
            "\n",
    ).toEqual([]);
  });

  it("los tokens de radio están todos declarados", () => {
    // Si a alguien se le olvida declarar un escalón, Tailwind v4 cae a su
    // valor por defecto y ese escalón vuelve a redondear en silencio. Es
    // exactamente lo que pasó con 3xl y 4xl.
    const css = readFileSync("src/app/globals.css", "utf-8");
    for (const escalon of ["sm", "md", "lg", "xl", "2xl", "3xl", "4xl"]) {
      const declaracion = new RegExp(`--radius-${escalon}\\s*:\\s*[1-9]\\d*px`);
      expect(
        css,
        `Falta --radius-${escalon} en el @theme de globals.css`,
      ).toMatch(declaracion);
    }
  });
});
