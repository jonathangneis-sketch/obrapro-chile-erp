import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ACCESOS_MAS_RRHH, ACCESOS_PRINCIPALES_RRHH, GRUPOS_RRHH, resumirProximos } from "./accesos";

const BASE = join(process.cwd(), "src", "app", "dashboard", "rrhh");
const pagina = (href: string) =>
  join(process.cwd(), "src", "app", ...href.split("/").filter(Boolean), "page.tsx");

function rutasReales(dir = BASE, prefijo = "/dashboard/rrhh"): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (!statSync(p).isDirectory()) continue;
    if (e.startsWith("[")) continue; // detalle dinámico
    const ruta = `${prefijo}/${e}`;
    if (existsSync(join(p, "page.tsx"))) out.push(ruta);
    out.push(...rutasReales(p, ruta));
  }
  return out;
}

describe("accesos del Centro de Operaciones de RRHH", () => {
  const todos = [...ACCESOS_PRINCIPALES_RRHH, ...ACCESOS_MAS_RRHH];

  it("hay 11 accesos principales (todos a la vista, sin botón «Más»)", () => {
    expect(ACCESOS_PRINCIPALES_RRHH).toHaveLength(11);
  });

  it("cada acceso apunta a una página que existe", () => {
    for (const a of todos) expect(existsSync(pagina(a.href)), a.href).toBe(true);
  });

  it("no hay accesos repetidos", () => {
    const hrefs = todos.map((a) => a.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("ninguna página de RRHH queda sin acceso desde el hub (salvo los «nuevo», que se abren desde su listado)", () => {
    const alcanzables = new Set(todos.map((a) => a.href));
    const huerfanas = rutasReales().filter((r) => !r.endsWith("/nuevo") && !alcanzables.has(r));
    expect(huerfanas).toEqual([]);
  });

  it("cada acceso tiene tema y una descripción de lo que hay adentro, y cada tema tiene accesos", () => {
    for (const a of todos) {
      expect(GRUPOS_RRHH.some((g) => g.id === a.grupo), a.href).toBe(true);
      expect(a.descripcion.trim().length, a.href).toBeGreaterThan(10);
    }
    for (const g of GRUPOS_RRHH) expect(todos.some((a) => a.grupo === g.id), g.id).toBe(true);
  });

  it("resumirProximos separa contratos de otros documentos y ignora lo urgente", () => {
    expect(
      resumirProximos([
        { nivel: "proximo", tipo: "contrato_plazo_fijo" },
        { nivel: "proximo", tipo: "contrato_plazo_fijo" },
        { nivel: "proximo", tipo: "examen_medico" },
        { nivel: "urgente", tipo: "visa" },
      ]),
    ).toEqual({ contratos: 2, documentos: 1 });
  });
});
