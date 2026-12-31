import { describe, expect, it } from "vitest";
import {
  REGISTRO_NORMAS_VIGENTES,
  leyendaNormativaEspecialidad,
  verificarRegistro,
  type NormaLegal,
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

  it("verifica las 10 normas vigentes al 2026-11-06", () => {
    const reporte = verificarRegistro("2026-11-06");
    expect(reporte.resumen.vigentes).toBe(10);

    const vigentesIds = reporte.vigentesAlDia.map((n) => n.id);
    expect(vigentesIds).toEqual([
      "ds-92-1983",
      "ds-8-2019",
      "ric-01-19",
      "ley-21830",
      "ley-21735",
      "ley-21561",
      "ley-21131",
      // Cotejadas el 06-11-2026: OGUC 4.1.10 (DS N°15 V. y U.), DS 66 (con
      // su modificación D. N°13/2026) y NCh 853:2021 (D.Ex. N°40 V. y U. 2025).
      "oguc-ds-47-1992",
      "ds-66-2007",
      "nch-853-2021",
    ]);
  });

  it("ningún enlace ni fecha del registro vuelve a los datos errados corregidos el 2026-12-30", () => {
    const mapa = new Map(REGISTRO_NORMAS_VIGENTES.map((n) => [n.id, n]));
    // idNorma=207436 es el Código del Trabajo, no el RIDAA.
    expect(mapa.get("ridaa-ds-50-2002")?.urlFuenteOficial).not.toContain("207436");
    // Ficha BCN del DS 92 (SEC): publicado el 30-06-1983 por Economía.
    expect(mapa.get("ds-92-1983")).toMatchObject({ fechaPublicacion: "1983-06-30" });
    // Ficha BCN del DS 66 (SEC): publicado el 19-07-2007, idNorma 263058.
    expect(mapa.get("ds-66-2007")).toMatchObject({ fechaPublicacion: "2007-07-19" });
    expect(mapa.get("ds-66-2007")?.urlFuenteOficial).toContain("263058");
    // DS 8/2019 art. 23: rige desde su publicación.
    expect(mapa.get("ds-8-2019")).toMatchObject({ fechaPublicacion: "2020-03-05", fechaVigencia: "2020-03-05" });
  });

  it("NCh 853:2007 figura como reemplazada por NCh 853:2021", () => {
    const reporte = verificarRegistro("2026-11-06");
    expect(reporte.derogadas.map((n) => n.id)).toEqual(["nch-853-2007"]);
    expect(reporte.vigentesAlDia.map((n) => n.id)).not.toContain(
      "nch-853-2007",
    );
  });

  it("Ley 21.719 figura por entrar en vigencia el 15-oct-2027 (Ley 21.855), con 348 días restantes al 2026-11-01", () => {
    const reporte = verificarRegistro("2026-11-01");
    expect(reporte.porEntrarEnVigencia).toHaveLength(1);

    const ley21719 = reporte.porEntrarEnVigencia[0];
    expect(ley21719.id).toBe("ley-21719");
    // La Ley 21.855 (D.O. 23-nov-2026) postergó la vigencia desde el 1-dic-2026.
    expect(ley21719.fechaVigencia).toBe("2027-10-15");
    expect(ley21719.diasRestantes).toBe(348);
  });

  it("las normas no contrastadas exhaustivamente contra BCN quedan como 'verificar'", () => {
    const reporte = verificarRegistro("2026-11-06");
    expect(reporte.resumen.verificar).toBe(8);

    const pendientesIds = reporte.pendientesVerificacion.map((n) => n.id);
    // DS 44: leído en el formulario oficial de fiscalización, no artículo por artículo.
    expect(pendientesIds).toContain("ds-44-2024");
    expect(pendientesIds).toEqual(expect.arrayContaining(["ley-16744", "ds-101-1968"]));
    expect(pendientesIds).toContain("ridaa-ds-50-2002");
    expect(pendientesIds).toContain("nch-1079-2008");
    expect(pendientesIds).toContain("nch-2485-2000");
    expect(pendientesIds).toContain("nch-1105-1999");
    // Vidas útiles del SII: cargadas desde lectura automática, sin cotejo humano.
    expect(pendientesIds).toContain("sii-reso-43-2002");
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

    // Especialidad térmica: OGUC y NCh 853:2021 cotejadas, pero NCh 1079
    // sigue en 'verificar', así que la especialidad completa no se certifica.
    expect(leyendaNormativaEspecialidad("termica", "2026-11-06")).toBe(
      "Normativa por verificar",
    );

    // Especialidad gas: DS 66 cotejado el 06-11-2026 (D. N°13/2026).
    expect(leyendaNormativaEspecialidad("gas", "2026-11-06")).toBe(
      "Normativa verificada al 06-11-2026",
    );
  });

  it("prueba de vigencia a 90 días: norma con >90 días cae en 'desactualizadas' y no en 'vigentesAlDia'", () => {
    const fechaRef = "2026-11-01";
    // 91 días antes del 2026-11-01 -> 2026-08-02
    const norma91: NormaLegal = {
      id: "test-norma-91d",
      tipo: "decreto",
      denominacionOficial: "Norma de prueba 91 días",
      numeroAnio: "DS N°99/2020",
      organismoEmisor: "Ministerio de Prueba",
      fechaPublicacion: "2020-01-01",
      fechaVigencia: "2020-01-01",
      estado: "vigente",
      ultimaVerificacion: "2026-08-02",
      urlFuenteOficial: "https://www.bcn.cl",
      articulosCitados: [{ articulo: "Art. 1", uso: "Prueba" }],
      especialidad: "electrica",
    };

    // 89 días antes del 2026-11-01 -> 2026-08-04
    const norma89: NormaLegal = {
      id: "test-norma-89d",
      tipo: "decreto",
      denominacionOficial: "Norma de prueba 89 días",
      numeroAnio: "DS N°98/2020",
      organismoEmisor: "Ministerio de Prueba",
      fechaPublicacion: "2020-01-01",
      fechaVigencia: "2020-01-01",
      estado: "vigente",
      ultimaVerificacion: "2026-08-04",
      urlFuenteOficial: "https://www.bcn.cl",
      articulosCitados: [{ articulo: "Art. 1", uso: "Prueba" }],
      especialidad: "electrica",
    };

    const reporte = verificarRegistro(fechaRef, [norma91, norma89]);
    expect(reporte.desactualizadas).toHaveLength(1);
    expect(reporte.desactualizadas[0].id).toBe("test-norma-91d");
    expect(reporte.resumen.desactualizadas).toBe(1);

    expect(reporte.vigentesAlDia).toHaveLength(1);
    expect(reporte.vigentesAlDia[0].id).toBe("test-norma-89d");
    expect(reporte.resumen.vigentes).toBe(1);

    // En especialidades, una norma desactualizada cuenta como no verificada
    const reporteSolo91 = verificarRegistro(fechaRef, [norma91]);
    expect(reporteSolo91.especialidades.electrica.todasVerificadas).toBe(false);
    expect(reporteSolo91.especialidades.electrica.estadoGlobal).toBe("por_verificar");
    expect(reporteSolo91.especialidades.electrica.leyendaPie).toBe("Normativa por verificar");
  });

  it("aviso de próximo cambio: normas con proximoCambio dentro de 30 días entran a conCambioProximo", () => {
    const fechaRef = "2026-11-01";
    // 30 días después del 2026-11-01 -> 2026-12-01
    const norma30d: NormaLegal = {
      id: "test-cambio-30d",
      tipo: "ley",
      denominacionOficial: "Norma con cambio a 30 días",
      numeroAnio: "Ley N°29.001",
      organismoEmisor: "Ministerio de Prueba",
      fechaPublicacion: "2025-01-01",
      fechaVigencia: "2025-01-01",
      estado: "vigente",
      ultimaVerificacion: "2026-11-01",
      urlFuenteOficial: "https://www.bcn.cl",
      articulosCitados: [{ articulo: "Art. 1", uso: "Prueba" }],
      especialidad: "rrhh",
      proximoCambio: {
        fecha: "2026-12-01",
        descripcion: "Modificación legal en 30 días.",
      },
    };

    // 31 días después del 2026-11-01 -> 2026-12-02
    const norma31d: NormaLegal = {
      id: "test-cambio-31d",
      tipo: "ley",
      denominacionOficial: "Norma con cambio a 31 días",
      numeroAnio: "Ley N°29.002",
      organismoEmisor: "Ministerio de Prueba",
      fechaPublicacion: "2025-01-01",
      fechaVigencia: "2025-01-01",
      estado: "vigente",
      ultimaVerificacion: "2026-11-01",
      urlFuenteOficial: "https://www.bcn.cl",
      articulosCitados: [{ articulo: "Art. 1", uso: "Prueba" }],
      especialidad: "rrhh",
      proximoCambio: {
        fecha: "2026-12-02",
        descripcion: "Modificación legal en 31 días.",
      },
    };

    const reporte = verificarRegistro(fechaRef, [norma30d, norma31d]);
    expect(reporte.conCambioProximo).toHaveLength(1);
    expect(reporte.conCambioProximo[0].id).toBe("test-cambio-30d");
    expect(reporte.conCambioProximo[0].diasRestantes).toBe(30);
    expect(reporte.conCambioProximo[0].proximoCambio?.descripcion).toBe(
      "Modificación legal en 30 días.",
    );
  });

  it("registra los próximos cambios conocidos en Leyes 21.830, 21.735 y 21.561", () => {
    const mapaNormas = new Map(REGISTRO_NORMAS_VIGENTES.map((n) => [n.id, n]));

    const ley21830 = mapaNormas.get("ley-21830");
    expect(ley21830?.proximoCambio).toEqual({
      fecha: "2027-01-01",
      descripcion:
        "Reajuste por IPC mayo-diciembre 2026; decreto a más tardar el 15-01-2027.",
    });

    const ley21735 = mapaNormas.get("ley-21735");
    expect(ley21735?.proximoCambio).toEqual({
      fecha: "2027-08-01",
      descripcion:
        "Sube la cotización del empleador de 3,5 % a 4,25 % (0,25 % cuenta individual + 1,5 % rentabilidad protegida + 2,5 % seguro social); luego cada agosto hasta 8,5 % en agosto de 2033.",
    });

    const ley21561 = mapaNormas.get("ley-21561");
    expect(ley21561?.proximoCambio).toEqual({
      fecha: "2028-04-26",
      descripcion: "La jornada ordinaria baja de 42 a 40 horas semanales.",
    });

    // A 15 días del cambio de la Ley 21.830 (2026-12-17), debe figurar en conCambioProximo
    const reporteDiciembre = verificarRegistro("2026-12-17");
    const cambio21830 = reporteDiciembre.conCambioProximo.find(
      (n) => n.id === "ley-21830",
    );
    expect(cambio21830).toBeDefined();
    expect(cambio21830?.diasRestantes).toBe(15);
  });
});

