import { describe, it, expect } from "vitest";
import { APUEngine, type APUDetallado } from "@/lib/engines/apuEngine";
import { aplicarRendimientoDiario, detallesEquipoDeHerramientas } from "../apuNuevoDetalles";

describe("/apu/nuevo guarda lo que cobra", () => {
  it("las herramientas/equipos quedan como líneas EQUIPO con su costo unitario", () => {
    const borrador: APUDetallado = {
      id: "a1",
      codigo: "",
      descripcion: "Radier",
      unidad: "m2",
      cantidad: 1,
      materiales: [],
      manoObra: [],
      herramientas: [{ id: "h1", descripcion: "Vibrador", precioHerramienta: 400_000, factorDesgaste: 0.03 }],
      subcontratos: [],
    };
    const calculado = APUEngine.calcularAPUDetallado(borrador, 0.5);
    let n = 0;
    const detalles = detallesEquipoDeHerramientas(calculado.herramientas, () => `d${++n}`);
    expect(detalles).toHaveLength(1);
    expect(detalles[0]).toMatchObject({
      id: "d1",
      recurso: { recursoId: "h1", categoria: "EQUIPO", precioSnapshot: 400_000 },
      rendimiento: 0.03,
      factorAjuste: 1,
    });
    // Lo guardado cuadra con lo cobrado por el motor.
    expect(detalles[0].subtotal).toBe(calculado.herramientas[0].costoUnitario);
    expect(detalles[0].subtotal).toBeGreaterThan(0);
  });
});

describe("/apu/nuevo: el rendimiento diario actualiza la mano de obra", () => {
  const mo = [
    { id: "m1", cargo: "oficial", sueldoDiarioCLP: 40_000, rendimientoHD: 1 },
    { id: "m2", cargo: "ayudante", sueldoDiarioCLP: 30_000, rendimientoHD: 1 },
  ];

  it("recalcula rendimientoHD = 1 / rendimiento diario en todas las filas", () => {
    const r = aplicarRendimientoDiario(mo, 4);
    expect(r?.map((x) => x.rendimientoHD)).toEqual([0.25, 0.25]);
    expect(r?.[0].sueldoDiarioCLP).toBe(40_000);
  });

  it("ignora valores ≤ 0 o no numéricos (sin Infinity)", () => {
    expect(aplicarRendimientoDiario(mo, 0)).toBeNull();
    expect(aplicarRendimientoDiario(mo, -2)).toBeNull();
    expect(aplicarRendimientoDiario(mo, Number.NaN)).toBeNull();
  });
});
