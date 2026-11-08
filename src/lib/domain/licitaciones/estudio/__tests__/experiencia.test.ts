import { describe, it, expect } from "vitest";
import { evaluarExperiencia, type ObraEjecutada } from "../experiencia";

const o = (id: string, p: Partial<ObraEjecutada> = {}): ObraEjecutada => ({
  id, nombre: id, estado: "FINALIZADO", monto: 100_000_000, moneda: "CLP", fechaTermino: "2025-06-01", tipoProyecto: "EDIFICACION", ...p,
});

describe("evaluarExperiencia", () => {
  const ref = "2026-12-01";

  it("cuenta las obras que cumplen monto, tipo y ventana, y suma el acumulado", () => {
    const r = evaluarExperiencia(
      [o("a"), o("b", { monto: 250_000_000 }), o("c", { tipoProyecto: "VIAL" })],
      { minObras: 2, montoMinimoPorObra: 50_000_000, ventanaAnios: 5, tiposProyecto: ["edificacion"] },
      ref,
    );
    expect(r.elegibles.map((x) => x.id)).toEqual(["b", "a"]); // ordenadas por monto
    expect(r.acumulado).toBe(350_000_000);
    expect(r.cumple).toBe(true);
    expect(r.excluidas).toEqual([{ obra: expect.objectContaining({ id: "c" }), motivo: "TIPO_DISTINTO" }]);
  });

  it("explica cada exclusión", () => {
    const r = evaluarExperiencia(
      [
        o("act", { estado: "ACTIVO" }),
        o("sin", { monto: undefined }),
        o("uf", { moneda: "UF", monto: 5000 }),
        o("bajo", { monto: 10_000_000 }),
        o("sinfecha", { fechaTermino: undefined }),
        o("vieja", { fechaTermino: "2018-01-01" }),
      ],
      { minObras: 1, montoMinimoPorObra: 50_000_000, ventanaAnios: 5 },
      ref,
    );
    const m = Object.fromEntries(r.excluidas.map((x) => [x.obra.id, x.motivo]));
    expect(m).toEqual({
      act: "NO_RECEPCIONADA", sin: "SIN_MONTO", uf: "MONTO_EN_UF", bajo: "MONTO_BAJO_EL_MINIMO",
      sinfecha: "SIN_FECHA_DE_TERMINO", vieja: "FUERA_DE_LA_VENTANA",
    });
    expect(r.cumple).toBe(false);
    expect(r.faltanObras).toBe(1);
  });

  it("calcula lo que falta del acumulado exigido", () => {
    const r = evaluarExperiencia([o("a")], { minObras: 1, montoMinimoAcumulado: 300_000_000 }, ref);
    expect(r.cumple).toBe(false);
    expect(r.faltaMonto).toBe(200_000_000);
    expect(r.faltanObras).toBe(0);
  });

  it("la ventana es inclusiva en el borde y no exige fecha cuando no hay ventana", () => {
    expect(evaluarExperiencia([o("a", { fechaTermino: "2021-12-01" })], { minObras: 1, ventanaAnios: 5 }, ref).cumple).toBe(true);
    expect(evaluarExperiencia([o("a", { fechaTermino: "2021-11-30" })], { minObras: 1, ventanaAnios: 5 }, ref).cumple).toBe(false);
    expect(evaluarExperiencia([o("a", { fechaTermino: undefined })], { minObras: 1 }, ref).cumple).toBe(true);
  });

  it("valida la entrada sin calcular", () => {
    expect(evaluarExperiencia([o("a")], { minObras: -1 }, ref).errores.length).toBe(1);
    expect(evaluarExperiencia([o("a")], { minObras: 1 }, "").errores.length).toBe(1);
    expect(evaluarExperiencia([o("a")], { minObras: 1, ventanaAnios: -2 }, ref).cumple).toBe(false);
  });
});
