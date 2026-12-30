import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  calcularPrimerosPasos,
  resumirPasos,
  siguientePaso,
  type EstadoPrimerosPasos,
} from "../primerosPasos";

const VACIO: EstadoPrimerosPasos = {
  perfilEmpresaCompleto: false,
  tieneCorreoRrhh: false,
  cantidadObras: 0,
  obrasConPresupuesto: 0,
  cantidadTrabajadores: 0,
  cantidadMiembrosEquipo: 1,
};

describe("calcularPrimerosPasos", () => {
  it("devuelve los 5 pasos en orden, el valor primero y la ficha al final, y ninguno hecho para una empresa nueva", () => {
    const r = calcularPrimerosPasos(VACIO);
    expect(r.pasos.map((p) => p.id)).toEqual([
      "obra",
      "presupuesto",
      "equipo",
      "trabajadores",
      "empresa",
    ]);
    expect(r.completados).toBe(0);
    expect(r.total).toBe(5);
    expect(r.terminado).toBe(false);
  });

  it("el paso de empresa pide perfil Y correo de RR.HH., y lo explica", () => {
    const soloPerfil = calcularPrimerosPasos({ ...VACIO, perfilEmpresaCompleto: true });
    expect(soloPerfil.pasos[4].hecho).toBe(false);
    const soloCorreo = calcularPrimerosPasos({ ...VACIO, tieneCorreoRrhh: true });
    expect(soloCorreo.pasos[4].hecho).toBe(false);
    const ambos = calcularPrimerosPasos({
      ...VACIO,
      perfilEmpresaCompleto: true,
      tieneCorreoRrhh: true,
    });
    expect(ambos.pasos[4].hecho).toBe(true);
    expect(ambos.pasos[4].descripcion).toMatch(/RR\.HH\./);
    expect(ambos.pasos[4].descripcion).toMatch(/campana/);
  });

  it("cuenta completados y marca terminado solo con los 5 hechos", () => {
    const parcial = calcularPrimerosPasos({
      ...VACIO,
      perfilEmpresaCompleto: true,
      tieneCorreoRrhh: true,
      cantidadObras: 2,
    });
    expect(parcial.completados).toBe(2);
    expect(parcial.terminado).toBe(false);

    const todo = calcularPrimerosPasos({
      perfilEmpresaCompleto: true,
      tieneCorreoRrhh: true,
      cantidadObras: 1,
      obrasConPresupuesto: 1,
      cantidadTrabajadores: 3,
      cantidadMiembrosEquipo: 2,
    });
    expect(todo.completados).toBe(5);
    expect(todo.terminado).toBe(true);
  });

  it("el presupuesto queda bloqueado mientras no hay obra", () => {
    expect(calcularPrimerosPasos(VACIO).pasos[1].bloqueado).toBe(true);
    expect(calcularPrimerosPasos({ ...VACIO, cantidadObras: 1 }).pasos[1].bloqueado).toBe(false);
  });

  it("invitar al equipo exige más de un miembro (el creador no cuenta)", () => {
    expect(calcularPrimerosPasos({ ...VACIO, cantidadMiembrosEquipo: 1 }).pasos[2].hecho).toBe(false);
    expect(calcularPrimerosPasos({ ...VACIO, cantidadMiembrosEquipo: 2 }).pasos[2].hecho).toBe(true);
  });

  it("datos faltantes, NaN, negativos o de tipo equivocado nunca dejan un paso hecho", () => {
    const sucio = {
      perfilEmpresaCompleto: undefined,
      tieneCorreoRrhh: "si",
      cantidadObras: NaN,
      obrasConPresupuesto: -3,
      cantidadTrabajadores: undefined,
      cantidadMiembrosEquipo: Infinity,
    } as unknown as EstadoPrimerosPasos;
    const r = calcularPrimerosPasos(sucio);
    expect(r.pasos.every((p) => !p.hecho)).toBe(true);
    expect(r.completados).toBe(0);
    expect(r.terminado).toBe(false);
    expect(calcularPrimerosPasos(undefined).completados).toBe(0);
    expect(calcularPrimerosPasos(null).terminado).toBe(false);
    expect(calcularPrimerosPasos({}).completados).toBe(0);
  });

  it("cada enlace apunta a una página que existe", () => {
    for (const p of calcularPrimerosPasos(VACIO).pasos) {
      const archivo = resolve(process.cwd(), "src/app", p.href.replace(/^\//, ""), "page.tsx");
      expect(existsSync(archivo), p.href).toBe(true);
    }
  });
});

describe("resumirPasos", () => {
  it("una lista vacía no cuenta como terminada", () => {
    expect(resumirPasos([]).terminado).toBe(false);
  });

  it("si el plan no incluye Capital Humano, el paso de trabajadores no se muestra", () => {
    const r = calcularPrimerosPasos({ rrhhDisponible: false });
    expect(r.pasos.map((p) => p.id)).not.toContain("trabajadores");
    expect(r.total).toBe(4);
  });

  it("sin dato sobre el plan, el paso de trabajadores se muestra", () => {
    expect(calcularPrimerosPasos({}).pasos.map((p) => p.id)).toContain("trabajadores");
    expect(calcularPrimerosPasos({ rrhhDisponible: true }).total).toBe(5);
  });
});

describe("siguientePaso", () => {
  it("para una empresa nueva es crear la primera obra", () => {
    expect(siguientePaso(calcularPrimerosPasos(VACIO).pasos)?.id).toBe("obra");
  });

  it("con obra creada pasa al presupuesto, y nunca propone un paso bloqueado", () => {
    expect(siguientePaso(calcularPrimerosPasos({ ...VACIO, cantidadObras: 1 }).pasos)?.id).toBe("presupuesto");
    const soloFicha = calcularPrimerosPasos({ ...VACIO, perfilEmpresaCompleto: true, tieneCorreoRrhh: true });
    expect(siguientePaso(soloFicha.pasos)?.id).toBe("obra");
  });

  it("sin pasos disponibles devuelve null", () => {
    expect(siguientePaso([])).toBeNull();
    const todo = calcularPrimerosPasos({
      perfilEmpresaCompleto: true,
      tieneCorreoRrhh: true,
      cantidadObras: 1,
      obrasConPresupuesto: 1,
      cantidadTrabajadores: 1,
      cantidadMiembrosEquipo: 2,
    });
    expect(siguientePaso(todo.pasos)).toBeNull();
  });
});
