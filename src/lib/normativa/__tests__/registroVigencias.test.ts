import { describe, expect, it } from "vitest";
import {
  REGISTRO_NORMAS_VIGENTES,
  leyendaNormativaEspecialidad,
  verificarRegistro,
} from "../registroVigencias";

describe("Registro de vigencias y trazabilidad de normas legales", () => {
  it("contiene todas las normas legales obligatorias con fuentes oficiales", () => {
    const ids = REGISTRO_NORMAS_VIGENTES.map((n) => n.id);
    expect(ids).toContain("ds-92-1983");
    expect(ids).toContain("ds-8-2019");
    expect(ids).toContain("ric-01-19");
    expect(ids).toContain("ley-21830");
    expect(ids).toContain("ley-21735");
    expect(ids).toContain("ley-21561");
    expect(ids).toContain("ley-21719");

    for (const norma of REGISTRO_NORMAS_VIGENTES) {
      expect(norma.denominacionOficial.length).toBeGreaterThan(5);
      expect(norma.urlFuenteOficial.startsWith("http")).toBe(true);
      expect(norma.articulosCitados.length).toBeGreaterThan(0);
      expect(norma.ultimaVerificacion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("verifica las 6 normas vigentes al 2026-11-01", () => {
    const reporte = verificarRegistro("2026-11-01");
    expect(reporte.resumen.vigentes).toBe(6);

    const vigentesIds = reporte.vigentesAlDia.map((n) => n.id);
    expect(vigentesIds).toEqual([
      "ds-92-1983",
      "ds-8-2019",
      "ric-01-19",
      "ley-21830",
      "ley-21735",
      "ley-21561",
    ]);
  });

  it("Ley 21.719 figura por entrar en vigencia con 30 días restantes al 2026-11-01", () => {
    const reporte = verificarRegistro("2026-11-01");
    expect(reporte.porEntrarEnVigencia).toHaveLength(1);

    const ley21719 = reporte.porEntrarEnVigencia[0];
    expect(ley21719.id).toBe("ley-21719");
    expect(ley21719.fechaVigencia).toBe("2026-12-01");
    expect(ley21719.diasRestantes).toBe(30);
  });

  it("las normas no contrastadas exhaustivamente contra BCN quedan como 'verificar'", () => {
    const reporte = verificarRegistro("2026-11-01");
    expect(reporte.resumen.verificar).toBeGreaterThanOrEqual(7);

    const pendientesIds = reporte.pendientesVerificacion.map((n) => n.id);
    expect(pendientesIds).toContain("oguc-ds-47-1992");
    expect(pendientesIds).toContain("ridaa-ds-50-2002");
    expect(pendientesIds).toContain("ds-66-2007");
    expect(pendientesIds).toContain("nch-853-2007");
    expect(pendientesIds).toContain("nch-1079-2008");
    expect(pendientesIds).toContain("nch-2485-2000");
    expect(pendientesIds).toContain("nch-1105-1999");
  });

  it("genera las leyendas de pie correctas por especialidad", () => {
    // Especialidad eléctrica: todas sus normas (DS 92, DS 8, RIC 01-19) están verificadas
    expect(leyendaNormativaEspecialidad("electrica", "2026-11-01")).toBe(
      "Normativa verificada al 01-11-2026",
    );

    // Especialidad sanitaria: RIDAA y NCh sanitarias están en 'verificar'
    expect(leyendaNormativaEspecialidad("sanitaria", "2026-11-01")).toBe(
      "Normativa por verificar",
    );

    // Especialidad térmica: OGUC y NCh térmicas están en 'verificar'
    expect(leyendaNormativaEspecialidad("termica", "2026-11-01")).toBe(
      "Normativa por verificar",
    );

    // Especialidad gas: DS 66 está en 'verificar'
    expect(leyendaNormativaEspecialidad("gas", "2026-11-01")).toBe(
      "Normativa por verificar",
    );
  });
});

