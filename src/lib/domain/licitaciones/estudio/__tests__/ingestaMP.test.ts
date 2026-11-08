import { describe, it, expect } from "vitest";
import {
  esDeObra,
  fechaParaApi,
  fichaDeRespuesta,
  itemsDeListado,
  normalizarLicitacionMP,
} from "../ingestaMP";
import { curvaPrecioGanador, resumirMercado, aDistribucionHistorica, filtrarHistorico } from "../mercado";
import type { LicitacionHistorica } from "../mercado";

const ficha = (extra: Record<string, unknown> = {}) => ({
  CodigoExterno: "1234-5-LE26",
  Nombre: "Mejoramiento de plaza",
  Moneda: "CLP",
  MontoEstimado: 100_000_000,
  VisibilidadMonto: 1,
  Comprador: { NombreOrganismo: "Municipalidad X", RegionUnidad: "Región del Maule" },
  Fechas: { FechaAdjudicacion: "2026-03-10T00:00:00" },
  Items: {
    Listado: [
      { Adjudicacion: { RutProveedor: "76.111.111-1", NombreProveedor: "Constructora A", Cantidad: 1, MontoUnitario: 90_000_000 } },
    ],
  },
  ...extra,
});

describe("normalizarLicitacionMP", () => {
  it("construye el registro con el adjudicatario y su monto", () => {
    const r = normalizarLicitacionMP(ficha()).registro!;
    expect(r.codigo).toBe("1234-5-LE26");
    expect(r.organismo).toBe("Municipalidad X");
    expect(r.presupuestoOficial).toBe(100_000_000);
    expect(r.fechaAdjudicacion).toBe("2026-03-10");
    expect(r.ofertas).toEqual([{ proveedor: "76.111.111-1", nombre: "Constructora A", precio: 90_000_000, adjudicada: true }]);
    expect(r.ofertasCompletas).toBe(false);
  });

  it("suma cantidad × monto unitario de los ítems del mismo proveedor", () => {
    const f = ficha({
      Items: {
        Listado: [
          { Adjudicacion: { RutProveedor: "1-9", Cantidad: 2, MontoUnitario: 10 } },
          { Adjudicacion: { RutProveedor: "1-9", Cantidad: 3, MontoUnitario: 20 } },
        ],
      },
    });
    expect(normalizarLicitacionMP(f).registro!.ofertas[0].precio).toBe(80);
  });

  it("descarta lo que no se puede comparar y dice por qué", () => {
    expect(normalizarLicitacionMP(null).descarte).toBe("SIN_CODIGO");
    expect(normalizarLicitacionMP(ficha({ Moneda: "UF" })).descarte).toBe("MONEDA_DISTINTA_DE_CLP");
    expect(normalizarLicitacionMP(ficha({ Items: { Listado: [{ Nombre: "x" }] } })).descarte).toBe("SIN_ADJUDICACION");
    const dos = ficha({
      Items: {
        Listado: [
          { Adjudicacion: { RutProveedor: "1-9", Cantidad: 1, MontoUnitario: 5 } },
          { Adjudicacion: { RutProveedor: "2-7", Cantidad: 1, MontoUnitario: 5 } },
        ],
      },
    });
    expect(normalizarLicitacionMP(dos).descarte).toBe("VARIOS_PROVEEDORES");
  });

  it("no usa como presupuesto un monto oculto o cero", () => {
    expect(normalizarLicitacionMP(ficha({ VisibilidadMonto: 0 })).registro!.presupuestoOficial).toBeUndefined();
    expect(normalizarLicitacionMP(ficha({ MontoEstimado: 0 })).registro!.presupuestoOficial).toBeUndefined();
  });

  it("acepta la envoltura Listado y fechas dd/mm/aaaa", () => {
    const env = { Cantidad: 1, Listado: [ficha({ Fechas: { FechaAdjudicacion: "10/03/2026" } })] };
    const f = fichaDeRespuesta(env);
    expect(normalizarLicitacionMP(f).registro!.fechaAdjudicacion).toBe("2026-03-10");
    expect(fichaDeRespuesta({})).toBeNull();
  });
});

describe("listado y filtros", () => {
  it("lee códigos y nombres del listado y reconoce obras", () => {
    const l = itemsDeListado({ Listado: [{ CodigoExterno: "1-1-L1", Nombre: "Pavimentación calle" }, { Nombre: "sin código" }] });
    expect(l).toEqual([{ codigo: "1-1-L1", nombre: "Pavimentación calle" }]);
    expect(esDeObra("Servicio de aseo")).toBe(false);
    expect(esDeObra("Reposición de veredas")).toBe(true);
    expect(esDeObra("Compra de resmas", ["resmas"])).toBe(true);
  });

  it("formatea la fecha de la API como ddmmaaaa", () => {
    expect(fechaParaApi(new Date(Date.UTC(2026, 0, 5)))).toBe("05012026");
  });
});

const hist = (n: number, razon: number, completa = false): LicitacionHistorica => ({
  codigo: `c${n}`,
  organismo: "Org",
  presupuestoOficial: 100,
  ofertas: [{ proveedor: `p${n}`, precio: Math.round(razon * 100), adjudicada: true }],
  ofertasCompletas: completa,
});

describe("mercado con solo adjudicatario", () => {
  const xs = Array.from({ length: 10 }, (_, i) => hist(i, 0.8 + i * 0.02)); // 0.80 … 0.98

  it("la curva dice qué fracción de adjudicaciones fue a un precio igual o mayor", () => {
    const c = curvaPrecioGanador(xs);
    expect(c.muestra).toBe(10);
    const en = (r: number) => c.puntos.find((p) => Math.abs(p.razon - r) < 1e-9)!.probabilidad;
    expect(en(0.8)).toBe(1);
    expect(en(0.9)).toBeCloseTo(0.5, 9); // 0.90 … 0.98 son 5 de 10
    expect(en(1.0)).toBe(0);
    expect(c.razonGanadora.mediana).toBeCloseTo(0.89, 9);
    expect(c.advertencias).toEqual([]);
  });

  it("avisa con pocos datos y sin datos", () => {
    expect(curvaPrecioGanador(xs.slice(0, 3)).advertencias[0]).toMatch(/orientativa/);
    expect(curvaPrecioGanador([]).muestra).toBe(0);
  });

  it("no usa registros de solo ganador para oferentes ni distribución de ofertas", () => {
    const r = resumirMercado(xs);
    expect(r.oferentes.mediana).toBeNull();
    expect(r.razonOfertas.mediana).toBeNull();
    expect(r.razonAdjudicada.mediana).toBeCloseTo(0.89, 9);
    expect(r.advertencias.some((a) => /solo al adjudicatario/.test(a))).toBe(true);
    const d = aDistribucionHistorica(xs);
    expect(d.razonesPrecio).toEqual([]);
    expect(d.nOferentes).toEqual([]);
  });

  it("filtra por tamaño de la obra", () => {
    const grandes = [{ ...hist(1, 0.9), presupuestoOficial: 1000 }, hist(2, 0.9)];
    expect(filtrarHistorico(grandes, { presupuestoMin: 500 }).map((x) => x.codigo)).toEqual(["c1"]);
    expect(filtrarHistorico(grandes, { presupuestoMax: 500 }).map((x) => x.codigo)).toEqual(["c2"]);
  });
});
