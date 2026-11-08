import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Next.js prohíbe que un archivo con la directiva "use server" exporte algo que
 * no sea una función asíncrona (constantes, objetos, funciones síncronas…). Si
 * ocurre, la página que importe una acción de ese archivo falla en producción
 * con «A "use server" file can only export async functions» — pasó en
 * /proyectos/[id]/ejecucion desde el 2-nov-2026. Los tipos sí se pueden exportar.
 */
const RAIZ = join(process.cwd(), "src");

function archivos(dir: string, acc: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === "__tests__" || nombre.startsWith(".")) continue;
    const ruta = join(dir, nombre);
    const st = statSync(ruta);
    if (st.isDirectory()) archivos(ruta, acc);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) acc.push(ruta);
  }
  return acc;
}

const tieneUseServer = (src: string): boolean =>
  /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use server["']/.test(src);

/** Líneas de exportación que Next rechaza en un archivo "use server". */
export function exportacionesInvalidas(src: string): string[] {
  const malas: string[] = [];
  for (const linea of src.split("\n")) {
    if (/^export\s+(const|let|var|class|enum)\b/.test(linea) && !/=\s*async\b/.test(linea)) malas.push(linea.trim());
    else if (/^export\s+function\b/.test(linea)) malas.push(linea.trim());
    else if (/^export\s+default\b/.test(linea) && !/^export\s+default\s+async\b/.test(linea)) malas.push(linea.trim());
  }
  return malas;
}

describe("archivos con \"use server\"", () => {
  it("el detector reconoce los casos inválidos y válidos", () => {
    expect(exportacionesInvalidas('export const A = [1];')).toHaveLength(1);
    expect(exportacionesInvalidas("export function f() {}")).toHaveLength(1);
    expect(exportacionesInvalidas("export async function f() {}")).toHaveLength(0);
    expect(exportacionesInvalidas("export const g = async () => 1;")).toHaveLength(0);
    expect(exportacionesInvalidas("export type T = string;")).toHaveLength(0);
    expect(exportacionesInvalidas("export interface I {}")).toHaveLength(0);
    expect(tieneUseServer('"use server";\nexport const A = 1;')).toBe(true);
    expect(tieneUseServer('// nota\n"use server";')).toBe(true);
    expect(tieneUseServer('"use client";')).toBe(false);
  });

  it("solo exportan funciones asíncronas", () => {
    const problemas: string[] = [];
    for (const ruta of archivos(RAIZ)) {
      const src = readFileSync(ruta, "utf-8");
      if (!tieneUseServer(src)) continue;
      for (const m of exportacionesInvalidas(src)) problemas.push(`${ruta.replace(RAIZ, "src")}: ${m}`);
    }
    expect(problemas).toEqual([]);
  });
});
