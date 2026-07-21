import { describe, it, expect } from "vitest";
import { BuscadorVarillas } from "../buscadorVarillas";

describe("buscadorVarillas.ts — BuscadorVarillas", () => {
  describe("areaBarraCm2", () => {
    it("case 1: Ø16 area conocida (π/4 * 1.6² ≈ 2.011 cm²)", () => {
      expect(BuscadorVarillas.areaBarraCm2(16)).toBeCloseTo(2.0106, 3);
    });

    it("case 2: Ø8 area conocida (≈ 0.5027 cm²)", () => {
      expect(BuscadorVarillas.areaBarraCm2(8)).toBeCloseTo(0.5027, 3);
    });
  });

  describe("pesoLinealKgM", () => {
    it("case 1: Ø16 ≈ 1.58 kg/m (fórmula estándar d²/162)", () => {
      expect(BuscadorVarillas.pesoLinealKgM(16)).toBeCloseTo(256 / 162, 3);
    });
  });

  describe("buscar", () => {
    it("case 1: As requerido moderado devuelve opciones ordenadas por menor exceso", () => {
      const res = BuscadorVarillas.buscar(8);
      expect(res.length).toBeGreaterThan(0);
      for (let i = 1; i < res.length; i++) {
        expect(res[i].excesoPct).toBeGreaterThanOrEqual(res[i - 1].excesoPct);
      }
      // Todas las opciones deben cubrir el área requerida
      for (const o of res) expect(o.asProvistoCm2).toBeGreaterThanOrEqual(8);
    });

    it("case 2: respeta mínimo de barras (constructividad)", () => {
      const res = BuscadorVarillas.buscar(1, { minBarras: 4 });
      for (const o of res) expect(o.cantidad).toBeGreaterThanOrEqual(4);
    });

    it("case 3 (edge): As requerido 0 o negativo devuelve arreglo vacío", () => {
      expect(BuscadorVarillas.buscar(0)).toEqual([]);
      expect(BuscadorVarillas.buscar(-5)).toEqual([]);
    });

    it("case 4 (edge): As muy grande descarta diámetros que excedan maxBarras", () => {
      const res = BuscadorVarillas.buscar(500, { maxBarras: 10 });
      for (const o of res) expect(o.cantidad).toBeLessThanOrEqual(10);
    });

    it("regression guard: descripción con formato esperado", () => {
      const res = BuscadorVarillas.buscar(6, { diametrosDisponibles: [16] });
      expect(res[0].descripcion).toMatch(/^\d+Ø16$/);
    });
  });

  describe("verificarEspaciamiento", () => {
    it("case 1: barras caben holgadamente en sección ancha", () => {
      const r = BuscadorVarillas.verificarEspaciamiento(3, 16, 40);
      expect(r.cabe).toBe(true);
      expect(r.capasNecesarias).toBe(1);
    });

    it("case 2: muchas barras gruesas no caben en sección angosta", () => {
      const r = BuscadorVarillas.verificarEspaciamiento(8, 32, 20);
      expect(r.cabe).toBe(false);
      expect(r.capasNecesarias).toBeGreaterThan(1);
    });

    it("case 3 (edge): 1 sola barra siempre cabe", () => {
      const r = BuscadorVarillas.verificarEspaciamiento(1, 32, 15);
      expect(r.cabe).toBe(true);
    });

    it("case 4: espaciamiento mínimo respeta NCh 430 (mayor entre 2.5cm y diámetro)", () => {
      const r = BuscadorVarillas.verificarEspaciamiento(2, 8, 30);
      expect(r.espaciamientoMinCm).toBe(2.5); // 2.5cm > 0.8cm diametro
    });
  });

  describe("getDiametrosComerciales", () => {
    it("case 1: devuelve lista no vacía y no es la referencia interna", () => {
      const lista = BuscadorVarillas.getDiametrosComerciales();
      expect(lista.length).toBeGreaterThan(0);
      lista.push(999);
      expect(BuscadorVarillas.getDiametrosComerciales()).not.toContain(999);
    });
  });
});
