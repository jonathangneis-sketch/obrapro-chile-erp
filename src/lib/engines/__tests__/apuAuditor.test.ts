import { describe, it, expect } from "vitest";
import { APUAuditorService } from "../apuAuditor";
import type { APUDetallado } from "../apuEngine";

const base = (over: Partial<APUDetallado>): APUDetallado => ({
  id: "a1",
  codigo: "1.1",
  descripcion: "Partida de prueba",
  unidad: "m2",
  cantidad: 1,
  materiales: [],
  manoObra: [],
  herramientas: [],
  ...over,
});

const mo = { id: "m1", cargo: "oficial", rendimientoHD: 0.3 };

describe("APUAuditorService", () => {
  it("avisa cuando el hormigón no trae vibrador, sin citar normas", () => {
    const r = APUAuditorService.audit(
      base({ descripcion: "Hormigón H25 en losas", manoObra: [mo] }),
    );
    const w = r.warnings.find((x) => x.includes("Vibrador"));
    expect(w).toBeDefined();
    expect(w).not.toMatch(/NCh/);
    expect(r.score).toBeLessThan(100);
  });

  it("no avisa por vibrador si el equipo está presente", () => {
    const r = APUAuditorService.audit(
      base({
        descripcion: "Hormigón H25",
        manoObra: [mo],
        herramientas: [
          { id: "h1", descripcion: "Vibrador de inmersión", precioHerramienta: 1, factorDesgaste: 0.01 },
        ],
      }),
    );
    expect(r.warnings.some((x) => x.includes("Vibrador"))).toBe(false);
  });

  it("el aviso de esponjamiento solo sale si la excavación no contempla retiro", () => {
    const sin = APUAuditorService.audit(base({ descripcion: "Excavación manual", manoObra: [mo] }));
    expect(sin.tips.some((t) => t.includes("esponjamiento"))).toBe(true);

    const con = APUAuditorService.audit(
      base({
        descripcion: "Excavación manual",
        manoObra: [mo],
        subcontratos: [
          { id: "s1", descripcion: "Transporte a botadero", unidad: "m3", cantidad: 1, precioUnitario: 1 },
        ],
      }),
    );
    expect(con.tips.some((t) => t.includes("esponjamiento"))).toBe(false);
  });

  it("marca la partida sin mano de obra", () => {
    const r = APUAuditorService.audit(base({}));
    expect(r.warnings.some((w) => w.includes("Mano de Obra"))).toBe(true);
  });
});
