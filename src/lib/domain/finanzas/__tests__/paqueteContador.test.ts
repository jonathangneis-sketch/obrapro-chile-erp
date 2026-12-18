import { describe, it, expect } from "vitest";
import {
  armarPaqueteContador,
  etiquetaPeriodo,
  nombreZipContador,
  paqueteTieneContenido,
  AVISO_PAQUETE_CONTADOR,
} from "../paqueteContador";
import type { LibroResumen } from "@/types/finanzas";

function libro(tipo: "compras" | "ventas", periodo: string, conDocs: boolean): LibroResumen {
  return {
    tipo,
    periodo,
    lineas: conDocs
      ? [
          {
            documentoId: "doc-1",
            tipoDocumento: "factura",
            folio: "123",
            fechaEmision: `${periodo}-05`,
            rutContraparte: "76.111.222-3",
            razonSocial: "Proveedor; \"Sur\" Ltda",
            montoExento: 0,
            montoNeto: 100000,
            montoIva: 19000,
            montoTotal: 119000,
            esAnulacion: false,
          },
        ]
      : [],
    totalExento: 0,
    totalNeto: conDocs ? 100000 : 0,
    totalIva: conDocs ? 19000 : 0,
    totalGeneral: conDocs ? 119000 : 0,
    cantidadDocumentos: conDocs ? 1 : 0,
  };
}

const FECHA = new Date("2026-12-18T15:00:00Z");
const texto = (c: string | Uint8Array) => (typeof c === "string" ? c : new TextDecoder("latin1").decode(c));

describe("armarPaqueteContador", () => {
  it("con LRE: libros, LRE y LEEME, en ese orden", () => {
    const lre = { nombre: "LRE_76111222_202611.csv", contenido: new Uint8Array([0x50, 0xf1, 0x61]) };
    const a = armarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", true),
      libroVentas: libro("ventas", "2026-11", true),
      lre,
      generadoEn: FECHA,
    });
    expect(a.map((x) => x.nombre)).toEqual([
      "libro-compras-2026-11.csv",
      "libro-ventas-2026-11.csv",
      "LRE_76111222_202611.csv",
      "LEEME.txt",
    ]);
    // El LRE viaja byte a byte (no se recodifica a UTF-8).
    expect(a[2].contenido).toBe(lre.contenido);
    expect(texto(a[0].contenido)).toContain("Tipo doc.;Folio");
    const leeme = texto(a[3].contenido);
    expect(leeme).toContain("noviembre de 2026");
    expect(leeme).toContain("Generado el:");
    expect(leeme).toContain("1 documento");
    expect(leeme).toContain("libro de remuneraciones electrónico");
    expect(leeme).toContain(AVISO_PAQUETE_CONTADOR);
  });

  it("sin LRE: no hay archivo de remuneraciones y el LEEME dice por qué", () => {
    const a = armarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", true),
      libroVentas: libro("ventas", "2026-11", false),
      motivoSinLre: "Tu rol no tiene acceso a remuneraciones.",
      generadoEn: FECHA,
    });
    expect(a.map((x) => x.nombre)).toEqual([
      "libro-compras-2026-11.csv",
      "libro-ventas-2026-11.csv",
      "LEEME.txt",
    ]);
    const leeme = texto(a[2].contenido);
    expect(leeme).toContain("NO incluido");
    expect(leeme).toContain("Tu rol no tiene acceso a remuneraciones.");
    expect(leeme).toContain("sin documentos en el mes");
    expect(leeme).toContain(AVISO_PAQUETE_CONTADOR);
  });

  it("sin LRE ni motivo, igual explica la omisión", () => {
    const a = armarPaqueteContador({
      periodo: "2026-01",
      libroCompras: libro("compras", "2026-01", true),
      libroVentas: libro("ventas", "2026-01", true),
      generadoEn: FECHA,
    });
    expect(texto(a[a.length - 1].contenido)).toMatch(/Motivo: no se pudo obtener/);
  });

  it("libros vacíos igual se entregan con su fila de total (CSV válido)", () => {
    const a = armarPaqueteContador({
      periodo: "2026-02",
      libroCompras: libro("compras", "2026-02", false),
      libroVentas: libro("ventas", "2026-02", false),
      generadoEn: FECHA,
    });
    const csv = texto(a[0].contenido);
    expect(csv.split("\r\n")).toHaveLength(2); // encabezado + TOTAL
    expect(csv).toContain("0 documentos");
  });

  it("sanea el nombre del LRE (sin rutas ni caracteres peligrosos)", () => {
    const a = armarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", true),
      libroVentas: libro("ventas", "2026-11", true),
      lre: { nombre: "../../etc/pass wd?.csv", contenido: new Uint8Array([1]) },
      generadoEn: FECHA,
    });
    const nombreLre = a[2].nombre;
    expect(nombreLre).not.toMatch(/[\\/]/);
    expect(nombreLre.startsWith(".")).toBe(false);
    expect(nombreLre).toMatch(/\.csv$/);
  });

  it("rechaza libros de otro mes o un periodo mal formado", () => {
    expect(() =>
      armarPaqueteContador({
        periodo: "2026-11",
        libroCompras: libro("compras", "2026-10", true),
        libroVentas: libro("ventas", "2026-11", true),
      }),
    ).toThrow(/no corresponden/);
    expect(() =>
      armarPaqueteContador({
        periodo: "2026-13",
        libroCompras: libro("compras", "2026-13", true),
        libroVentas: libro("ventas", "2026-13", true),
      }),
    ).toThrow(/inválido/);
  });
});

describe("paqueteTieneContenido / nombres", () => {
  it("un mes sin documentos y sin LRE no tiene contenido; con cualquiera de los dos sí", () => {
    const vacio = { libroCompras: libro("compras", "2026-02", false), libroVentas: libro("ventas", "2026-02", false) };
    expect(paqueteTieneContenido(vacio)).toBe(false);
    expect(paqueteTieneContenido({ ...vacio, libroVentas: libro("ventas", "2026-02", true) })).toBe(true);
    expect(paqueteTieneContenido({ ...vacio, lre: { nombre: "x.csv", contenido: new Uint8Array([1]) } })).toBe(true);
  });
  it("etiqueta y nombre del zip", () => {
    expect(etiquetaPeriodo("2026-05")).toBe("mayo de 2026");
    expect(nombreZipContador("2026-05")).toBe("paquete-contador-2026-05.zip");
  });
});
