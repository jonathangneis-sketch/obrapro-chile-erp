import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Guardia de diseño: ninguna pantalla usa los cuadros nativos del navegador
 * (`alert`, `confirm`, `prompt`). Bloquean el hilo, no se pueden estilizar, no
 * funcionan bien en móvil ni en la app instalada. Se usan `toast` (aviso),
 * `B2BConfirmModal` (confirmar) o `B2BModal` (pedir un dato).
 */
const RAIZ = path.join(process.cwd(), "src");
const NATIVO = /(^|[^.\w$])(?:window\.)?(?:alert|confirm|prompt)\s*\(/;

function archivos(dir: string): string[] {
  const salida: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre === "__tests__" || nombre === "node_modules") continue;
      salida.push(...archivos(ruta));
    } else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\.(ts|tsx)$/.test(nombre)) {
      salida.push(ruta);
    }
  }
  return salida;
}

/** Quita comentarios de bloque y de línea y el contenido de cadenas simples. */
function sinComentarios(codigo: string): string {
  return codigo
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("cuadros nativos del navegador", () => {
  it("ningún archivo de src usa alert(), confirm() ni prompt()", () => {
    const infractores: string[] = [];
    for (const archivo of archivos(RAIZ)) {
      const limpio = sinComentarios(readFileSync(archivo, "utf8"));
      limpio.split("\n").forEach((linea, i) => {
        if (NATIVO.test(linea)) {
          infractores.push(`${path.relative(process.cwd(), archivo)}:${i + 1}`);
        }
      });
    }
    expect(infractores).toEqual([]);
  });
});
