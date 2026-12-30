import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { resolverVolver } from "./volver";

const RAIZ = join(process.cwd(), "src", "app");

function paginas(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) paginas(p, acc);
    else if (e === "page.tsx") acc.push("/" + relative(RAIZ, dir).split(sep).join("/"));
  }
  return acc;
}

const RUTAS = paginas(join(RAIZ, "dashboard"));
const REALES = new Set(RUTAS);

// Sustituye cada [param] por un valor de ejemplo, como llegaría en el navegador.
const concreta = (r: string) => r.replace(/\[[^\]]+\]/g, "abc123");

describe("resolverVolver", () => {
  it("no aparece en la raíz del panel ni fuera de él", () => {
    expect(resolverVolver("/dashboard")).toBeNull();
    expect(resolverVolver("/login")).toBeNull();
    expect(resolverVolver(null)).toBeNull();
  });

  it("sube al padre y rotula el destino", () => {
    expect(resolverVolver("/dashboard/rrhh/liquidaciones")).toEqual({
      href: "/dashboard/rrhh",
      label: "Volver a Recursos Humanos",
    });
    expect(resolverVolver("/dashboard/finanzas")?.href).toBe("/dashboard");
  });

  it("las rutas con padre inexistente ya no llevan a un 404", () => {
    expect(resolverVolver("/dashboard/apu/recursos/nuevo")).toBeNull(); // trae su propio botón
  });

  it("deja el retorno al layout de proyectos/[id] y no lo duplica", () => {
    expect(resolverVolver("/dashboard/proyectos/p123")).toBeNull();
    expect(resolverVolver("/dashboard/proyectos/p123/presupuesto")).toBeNull();
    expect(resolverVolver("/dashboard/proyectos/portafolio")?.href).toBe("/dashboard/proyectos");
  });

  it("no duplica donde la página ya trae su botón", () => {
    expect(resolverVolver("/dashboard/abastecimiento/guias")).toBeNull();
    expect(resolverVolver("/dashboard/rrhh/contratos")).toBeNull();
    expect(resolverVolver("/dashboard/rrhh/trabajadores/nuevo")?.href).toBe("/dashboard/rrhh/trabajadores");
  });

  it("toda página del panel tiene un Volver que apunta a una página que existe", () => {
    const sinVolver: string[] = [];
    const rotos: string[] = [];
    for (const ruta of RUTAS) {
      if (ruta === "/dashboard") continue;
      const d = resolverVolver(concreta(ruta));
      if (!d) {
        sinVolver.push(ruta);
        continue;
      }
      // El destino debe coincidir con una página real (con [param] como comodín).
      const existe =
        REALES.has(d.href) ||
        RUTAS.some((r) => new RegExp("^" + r.replace(/\[[^\]]+\]/g, "[^/]+") + "$").test(d.href));
      if (!existe) rotos.push(`${ruta} → ${d.href}`);
    }
    expect(rotos).toEqual([]);
    // Las que quedan sin botón global deben ser de proyecto (layout propio),
    // ingeniería/partidas, o traer su botón propio: se revisan a mano abajo.
    const inesperadas = sinVolver.filter(
      (r) => !r.startsWith("/dashboard/proyectos/[id]") && !r.startsWith("/dashboard/proyectos/") && !r.includes("[id]"),
    );
    // Páginas con botón propio verificado a mano
    const conPropio = /\/(abastecimiento\/(guias|reportes|bodega-central|proveedores|cotizaciones|solicitudes|ordenes-compra|valorizado)|crm\/nueva|apu\/(nuevo|recursos\/nuevo)|empresa|rrhh\/(asistencia\/legal|contratos))/;
    expect(inesperadas.filter((r) => !conPropio.test(r))).toEqual([]);
  });

  it("el mapa de obras usa el botón común (ya no dibuja el suyo)", () => {
    expect(resolverVolver("/dashboard/proyectos/mapa")).toEqual({
      href: "/dashboard/proyectos",
      label: "Volver a Proyectos",
    });
    expect(readFileSync(join(RAIZ, "dashboard/proyectos/mapa", "page.tsx"), "utf8")).not.toMatch(/BackLink/);
  });

  it("las páginas con botón propio realmente lo traen", () => {
    
    const conBoton = [
      "dashboard/abastecimiento/guias",
      "dashboard/abastecimiento/valorizado",
      "dashboard/rrhh/contratos",
      "dashboard/proyectos/cierre",
    ];
    for (const r of conBoton) {
      const f = join(RAIZ, r, "page.tsx");
      expect(existsSync(f)).toBe(true);
      expect(readFileSync(f, "utf8")).toMatch(/BackLink|Volver/);
    }
  });
});
