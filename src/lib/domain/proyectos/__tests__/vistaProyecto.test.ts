import { describe, it, expect } from "vitest";
import {
  faseDeProyecto,
  vistaProyecto,
  presupuestoEnCLP,
  esCarteraContratada,
} from "../vistaProyecto";
import { avancePonderado } from "@/lib/services/proyectoAvanceService";

describe("faseDeProyecto", () => {
  it("entiende el vocabulario del modelo de dominio", () => {
    expect(faseDeProyecto({ estado: "EN_ESTUDIO" })).toBe("estudio");
    expect(faseDeProyecto({ estado: "ACTIVO" })).toBe("ejecucion");
    expect(faseDeProyecto({ estado: "ADJUDICADO" })).toBe("ejecucion");
    expect(faseDeProyecto({ estado: "RECEPCION" })).toBe("recepcion");
    expect(faseDeProyecto({ estado: "FINALIZADO" })).toBe("finalizado");
  });
  it("entiende el vocabulario legado (minúscula, con tilde, espacios)", () => {
    expect(faseDeProyecto({ estado: "licitacion" })).toBe("estudio");
    expect(faseDeProyecto({ estado: "Ejecución" })).toBe("ejecucion");
    expect(faseDeProyecto({ estado: "En pausa" })).toBe("pausado");
    expect(faseDeProyecto({ estado: "cierre" })).toBe("recepcion");
    expect(faseDeProyecto({ estado: "completado" })).toBe("finalizado");
    expect(faseDeProyecto({ estado: "Inicio" })).toBe("ejecucion");
  });
  it("cae al campo `fase` cuando no hay estado", () => {
    expect(faseDeProyecto({ fase: "ejecucion" })).toBe("ejecucion");
    expect(faseDeProyecto({})).toBe("desconocida");
  });
  it("solo ejecución, pausa y recepción son cartera contratada", () => {
    expect(esCarteraContratada("ejecucion")).toBe(true);
    expect(esCarteraContratada("estudio")).toBe(false);
    expect(esCarteraContratada("finalizado")).toBe(false);
  });
});

describe("vistaProyecto", () => {
  it("lee un documento del modelo de dominio", () => {
    const v = vistaProyecto({
      id: "p1",
      nombre: "Liceo",
      estado: "ACTIVO",
      mandante: "MOP",
      ubicacion: { comuna: "Talca", region: "Maule", direccion: "Calle 1", coordenadas: { lat: -35.4, lng: -71.6 } },
      presupuestoVenta: 1500000,
      moneda: "UF",
      fechaEntregaTerreno: "2026-10-01",
      plazoDias: 30,
    });
    expect(v.fase).toBe("ejecucion");
    expect(v.cliente).toBe("MOP");
    expect(v.comuna).toBe("Talca");
    expect(v.presupuesto).toBe(1500000);
    expect(v.moneda).toBe("UF");
    expect(v.fechaInicio).toBe("2026-10-01");
    expect(v.fechaTermino).toBe("2026-10-31");
    expect(v.lat).toBe(-35.4);
    expect(v.avanceDoc).toBeNull();
  });
  it("lee un documento legado", () => {
    const v = vistaProyecto({
      id: "p2",
      nombre: "Galpón",
      estado: "activo",
      cliente: "ACME",
      comuna: "Osorno",
      region: "Los Lagos",
      presupuestoTotal: 80000000,
      avance: 42,
      fechaInicio: "2026-01-05",
      fechaTermino: "2026-12-31",
    });
    expect(v.presupuesto).toBe(80000000);
    expect(v.moneda).toBe("CLP");
    expect(v.avanceDoc).toBe(42);
    expect(v.cliente).toBe("ACME");
    expect(v.fechaTermino).toBe("2026-12-31");
  });
  it("acota avance fuera de rango y tolera documentos vacíos", () => {
    expect(vistaProyecto({ avance: 140 }).avanceDoc).toBe(100);
    const vacio = vistaProyecto({});
    expect(vacio.nombre).toBe("Proyecto sin nombre");
    expect(vacio.presupuesto).toBe(0);
    expect(vacio.fechaTermino).toBe("");
  });
  it("convierte UF a pesos solo cuando corresponde", () => {
    expect(presupuestoEnCLP({ moneda: "UF", presupuesto: 100 }, 38000)).toBe(3800000);
    expect(presupuestoEnCLP({ moneda: "CLP", presupuesto: 100 }, 38000)).toBe(100);
  });
});

describe("avancePonderado", () => {
  it("pondera por presupuesto, no por cantidad de partidas", () => {
    // 90 % de una partida de 900 + 0 % de una de 100 = 81 %
    expect(
      avancePonderado([
        { subtotal: 900, avancePct: 90 },
        { subtotal: 100, avancePct: 0 },
      ]),
    ).toBe(81);
  });
  it("devuelve null sin presupuesto y acota el porcentaje", () => {
    expect(avancePonderado([])).toBeNull();
    expect(avancePonderado([{ subtotal: 0, avancePct: 50 }])).toBeNull();
    expect(avancePonderado([{ subtotal: 100, avancePct: 250 }])).toBe(100);
  });
});
