import { describe, expect, it } from "vitest";
import { leerDesviacionEVM, UMBRAL_DESVIACION_POR_DEFECTO } from "../desviacionEVM";

describe("leerDesviacionEVM", () => {
  it("CPI 0,90 y SPI 0,97 con umbral 5 %: costo en alerta, plazo en rango", () => {
    // EV 90 / AC 100 = 0,90 → 10 % menos obra por peso; SPI 0,97 → 3 % bajo, dentro del 5 %.
    const r = leerDesviacionEVM({ cpi: 0.9, spi: 0.97 });
    expect(r.cpi).toMatchObject({ estado: "alerta", desviacionPct: -10 });
    expect(r.spi).toMatchObject({ estado: "en_rango", desviacionPct: -3 });
    expect(r.hayAlerta).toBe(true);
  });

  it("exactamente en el borde (0,95) no alerta; bajo el borde sí", () => {
    expect(leerDesviacionEVM({ cpi: 0.95, spi: 1 }).cpi.estado).toBe("en_rango");
    expect(leerDesviacionEVM({ cpi: 0.949, spi: 1 }).cpi.estado).toBe("alerta");
  });

  it("índices sobre 1 son favorables", () => {
    const r = leerDesviacionEVM({ cpi: 1.08, spi: 1.02 });
    expect(r.hayAlerta).toBe(false);
    expect(r.cpi.texto).toBe("Dentro de costo");
    expect(r.spi.texto).toBe("Al día o adelantada");
  });

  it("sin dato nunca se muestra como en rango", () => {
    const r = leerDesviacionEVM({ cpi: null, spi: null, sinPresupuesto: true, sinProgramacion: true });
    expect(r.cpi).toMatchObject({ estado: "sin_dato", texto: "Sin presupuesto cargado" });
    expect(r.spi).toMatchObject({ estado: "sin_dato", texto: "Sin Carta Gantt" });
    expect(r.hayAlerta).toBe(false);
    expect(leerDesviacionEVM({ cpi: 0, spi: Number.NaN }).cpi.estado).toBe("sin_dato");
  });

  it("el umbral es configurable y uno inválido cae al 5 %", () => {
    expect(leerDesviacionEVM({ cpi: 0.93, spi: 1 }, 0.1).cpi.estado).toBe("en_rango");
    expect(leerDesviacionEVM({ cpi: 0.93, spi: 1 }, 0).cpi.estado).toBe("alerta");
    expect(UMBRAL_DESVIACION_POR_DEFECTO).toBe(0.05);
  });
});
