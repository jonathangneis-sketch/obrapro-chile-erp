import { describe, expect, it } from "vitest";
import { LEYES_SOCIALES_PCT } from "@/lib/engines/apuEngine";
import type { APU } from "@/types/apu";
import {
  ajusteManoObraSospechoso,
  aplicarLeyesSociales,
  leyesSocialesDeApu,
  manoDeObraSinLeyes,
  sinLeyesDuplicadas,
} from "../leyesSocialesDeApu";
import { APUService } from "@/lib/services/APUService";
import { apuRealToAPUDetallado } from "@/lib/services/catalogoBridge";
import { APUEngine } from "@/lib/engines/apuEngine";
import { readFileSync } from "node:fs";

describe("leyesSocialesDeApu", () => {
  it("APU antiguo sin el dato: usa el mismo valor que el motor y lo marca", () => {
    for (const v of [undefined, null, NaN, -0.1, "0.45"]) {
      expect(leyesSocialesDeApu(v)).toEqual({ pct: LEYES_SOCIALES_PCT, supuesto: true });
    }
    expect(LEYES_SOCIALES_PCT).toBeGreaterThan(0);
  });
  it("respeta lo guardado, incluido un 0 a propósito", () => {
    expect(leyesSocialesDeApu(0.45)).toEqual({ pct: 0.45, supuesto: false });
    expect(leyesSocialesDeApu(0)).toEqual({ pct: 0, supuesto: false });
  });
});

describe("cambiar el porcentaje recalcula lo que se ve", () => {
  const linea = (categoria: string, subtotal: number) => ({
    id: categoria,
    rendimiento: 2,
    factorAjuste: 1,
    subtotal,
    recurso: { recursoId: categoria, categoria, precioSnapshot: 50_000 },
  });
  const apu = {
    id: "a1",
    leyesSocialesPct: 0,
    costoDirecto: 200_000,
    detalles: [linea("MANO_OBRA", 100_000), linea("MATERIAL", 100_000)],
  } as unknown as APU;

  it("solo cambia la mano de obra y el total cuadra con las filas", () => {
    const r = aplicarLeyesSociales(apu, 0.65);
    expect(r.detalles.map((d) => d.subtotal)).toEqual([165_000, 100_000]);
    expect(r.costoDirecto).toBe(265_000);
    expect(apu.costoDirecto).toBe(200_000);
  });
  it("avisa cuando hay mano de obra en 0 %", () => {
    expect(manoDeObraSinLeyes(apu)).toBe(true);
    expect(manoDeObraSinLeyes(aplicarLeyesSociales(apu, 0.65))).toBe(false);
    expect(manoDeObraSinLeyes({ ...apu, detalles: [apu.detalles[1]] })).toBe(false);
  });
});

describe("leyes sociales una sola vez", () => {
  // Así lo guardaba el asistente: 2 jornadas de $50.000 con 65 % = $165.000.
  const mo = (factorAjuste: number) => ({
    id: "d1",
    rendimiento: 2,
    factorAjuste,
    subtotal: 165_000,
    recurso: { recursoId: "r1", categoria: "MANO_OBRA", descripcion: "Maestro", precioSnapshot: 50_000 },
  });
  const viejo = { id: "a", leyesSocialesPct: 0.65, costoDirecto: 165_000, detalles: [mo(1.65)] } as unknown as APU;

  it("al recalcular en el servidor cuesta $165.000, no $272.250", () => {
    expect(new APUService().calculateDirectCost(viejo).costoDirecto).toBe(165_000);
  });

  it("al insertarlo en un presupuesto también", () => {
    const partida = APUEngine.calcularAPUDetallado(apuRealToAPUDetallado(viejo as never), 0.65);
    expect(partida.costoManoObra).toBeCloseTo(165_000, 0);
  });

  it("un ajuste real de mano de obra se respeta", () => {
    const conAjuste = { ...viejo, detalles: [mo(1.1)] } as unknown as APU;
    expect(sinLeyesDuplicadas(conAjuste)).toBe(conAjuste);
    expect(ajusteManoObraSospechoso(conAjuste)).toBe(false);
  });

  it("si cambiaron el porcentaje no se adivina: se avisa", () => {
    const dudoso = { ...viejo, leyesSocialesPct: 0.5 } as APU;
    expect(sinLeyesDuplicadas(dudoso)).toBe(dudoso);
    expect(ajusteManoObraSospechoso(dudoso)).toBe(true);
  });

  it("los asistentes ya no guardan las leyes sociales como ajuste", () => {
    for (const p of ["src/components/dashboard/NuevaPartidaAPUModal.tsx", "src/app/dashboard/apu/nuevo/page.tsx"]) {
      expect(readFileSync(p, "utf8")).not.toMatch(/factorAjuste:\s*1\s*\+/);
    }
  });
});

describe("APUCanvas recalcula la mano de obra al cambiar las leyes sociales", () => {
  // Auditoría obra.md, arreglo 8: cambiar el porcentaje dejaba los subtotales
  // de mano de obra con el porcentaje anterior. Todo cambio del porcentaje
  // (campo, calculadora o encabezado) debe pasar por `aplicarLeyesSociales`.
  const fuente = readFileSync("src/components/apus/APUCanvas.tsx", "utf8");

  it("ningún control escribe `leyesSocialesPct` sin recalcular", () => {
    expect(fuente).not.toMatch(/\.\.\.prev,\s*leyesSocialesPct\s*:/);
    expect(fuente).toMatch(/field === "leyesSocialesPct"[\s\S]{0,120}aplicarLeyesSociales\(prev/);
    expect((fuente.match(/aplicarLeyesSociales\(prev, pct\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("al subir las leyes, el subtotal de mano de obra y el costo directo cambian", () => {
    const base = {
      leyesSocialesPct: 0.5,
      costoDirecto: 250_000,
      detalles: [
        { id: "a", recurso: { categoria: "MANO_OBRA", precioSnapshot: 100_000 }, rendimiento: 1, factorAjuste: 1, subtotal: 150_000 },
        { id: "b", recurso: { categoria: "MATERIAL", precioSnapshot: 100_000 }, rendimiento: 1, factorAjuste: 1, subtotal: 100_000 },
      ],
    } as unknown as APU;
    const r = aplicarLeyesSociales(base, 0.7);
    expect(r.detalles[0].subtotal).toBe(170_000);
    expect(r.costoDirecto).toBe(270_000);
  });
});
