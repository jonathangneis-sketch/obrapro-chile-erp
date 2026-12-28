/**
 * Las reglas de Firestore copian a mano listas de PERMISSIONS (no pueden importar
 * TypeScript). Si una cambia sin la otra, alguien ve una pantalla que falla al
 * guardar, o puede escribir donde no debe.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "../permissions";

const reglas = readFileSync("firestore.rules", "utf8");
const cuerpo = reglas.slice(reglas.indexOf("function rolEscribePlana(")).split(/\r?\n {4}\}/)[0];

function rolesEnReglas(coleccion: string): string[] {
  const m = new RegExp(`'${coleccion}'\\s*\\? tieneRolAplicacion\\(\\[([^\\]]*)\\]`).exec(cuerpo);
  return (m?.[1].match(/'([A-Z_]+)'/g) ?? []).map((r) => r.replaceAll("'", "")).sort();
}
const escriben = (modulo: string) =>
  PERMISSIONS[modulo].filter((r) => r !== "ITO" && r !== "CLIENTE").sort();

describe("reglas de Firestore = permisos de la app", () => {
  it.each([
    ["apus", "proyectos"],
    ["ordenes_compra", "abastecimiento"],
  ])("escribir %s exige los roles del módulo %s", (coleccion, modulo) => {
    expect(rolesEnReglas(coleccion)).toEqual(escriben(modulo));
  });
});
