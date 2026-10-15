import { describe, expect, it } from "vitest";
import {
  agruparPorDia,
  codigoLegible,
  estadoDeHoy,
  etiquetaMarca,
  normalizarMarca,
  normalizarMarcas,
  tituloDia,
  type MarcaVista,
} from "../marcas";

const MEDIODIA = Date.UTC(2026, 9, 14, 15, 0, 0); // 12:00 en Chile
const HASH = "ffeeddccbbaa00112233445566778899";

const marca = (tipo: string, ms: number, extra: Partial<MarcaVista> = {}): MarcaVista => ({
  id: `${tipo}-${ms}`,
  tipo,
  timestamp: ms,
  dia: "2026-10-14",
  obra: null,
  codigo: null,
  hash: null,
  offline: false,
  conGps: false,
  ...extra,
});

describe("normalizarMarca", () => {
  it("acepta ms, Timestamp serializado, Timestamp vivo, segundos e ISO", () => {
    const formas: unknown[] = [
      MEDIODIA,
      { _seconds: MEDIODIA / 1000, _nanoseconds: 0 },
      { seconds: MEDIODIA / 1000, nanoseconds: 0 },
      { toDate: () => new Date(MEDIODIA) },
      MEDIODIA / 1000,
      new Date(MEDIODIA).toISOString(),
      String(MEDIODIA),
    ];
    for (const ts of formas) {
      const m = normalizarMarca({ id: "m", tipo: "entrada", timestamp: ts });
      expect(m?.timestamp).toBe(MEDIODIA);
      expect(m?.dia).toBe("2026-10-14");
    }
  });

  it("devuelve null, sin lanzar, cuando no hay hora válida", () => {
    for (const malo of [null, undefined, "x", 5, [], {}, { timestamp: "nada" }, { timestamp: NaN }, { timestamp: {} }]) {
      expect(normalizarMarca(malo)).toBeNull();
    }
  });

  it("calcula el día en hora de Chile y deriva el código del hash", () => {
    const m = normalizarMarca({ id: "m", tipo: "salida", timestamp: Date.UTC(2026, 9, 15, 1, 30), hash: HASH, metodo: "portal_offline", geolocalizacion: { lat: 1 } });
    expect(m).toMatchObject({ dia: "2026-10-14", codigo: "FFEEDDCC", offline: true, conGps: true });
  });

  it("respeta el código y la obra que ya calculó el servidor", () => {
    const m = normalizarMarca({ id: "m", tipo: "entrada", timestamp: MEDIODIA, codigo: "a1b2c3d4", obra: "Edificio Norte", conGps: true });
    expect(m).toMatchObject({ codigo: "A1B2C3D4", obra: "Edificio Norte", conGps: true, offline: false });
  });

  it("normalizarMarcas descarta lo roto y tolera que no sea una lista", () => {
    expect(normalizarMarcas([{ id: "1", timestamp: MEDIODIA }, { id: "2", timestamp: "basura" }, null])).toHaveLength(1);
    expect(normalizarMarcas(undefined)).toEqual([]);
    expect(normalizarMarcas({})).toEqual([]);
  });
});

describe("etiquetas y código", () => {
  it("usa palabras de persona, nunca la clave cruda", () => {
    expect(etiquetaMarca("inicio_colacion")).toBe("Inicio de colación");
    expect(etiquetaMarca("fin_colacion")).toBe("Fin de colación");
    expect(etiquetaMarca("turno_especial")).toBe("Turno especial");
    expect(etiquetaMarca("")).toBe("Marca");
  });

  it("muestra el código en dos mitades", () => {
    expect(codigoLegible("A1B2C3D4")).toBe("A1B2-C3D4");
    expect(codigoLegible(null)).toBe("Sin código");
  });
});

describe("agruparPorDia", () => {
  it("agrupa por día de Chile, días nuevos primero y marcas en orden de hora", () => {
    const grupos = agruparPorDia([
      marca("salida", MEDIODIA + 4 * 3_600_000),
      marca("entrada", MEDIODIA - 4 * 3_600_000),
      marca("entrada", MEDIODIA - 86_400_000, { dia: "2026-10-13" }),
    ]);
    expect(grupos.map((g) => g.dia)).toEqual(["2026-10-14", "2026-10-13"]);
    expect(grupos[0].marcas.map((m) => m.tipo)).toEqual(["entrada", "salida"]);
  });

  it("sin marcas, sin grupos", () => {
    expect(agruparPorDia([])).toEqual([]);
  });
});

describe("tituloDia", () => {
  it("dice Hoy y Ayer, y el resto con el día de la semana", () => {
    expect(tituloDia("2026-10-14", "2026-10-14")).toBe("Hoy");
    expect(tituloDia("2026-10-13", "2026-10-14")).toBe("Ayer");
    expect(tituloDia("2026-10-07", "2026-10-14")).toBe("miércoles, 7 de octubre de 2026");
    expect(tituloDia("basura", "2026-10-14")).toBe("—");
  });
});

describe("estadoDeHoy", () => {
  const hoy = "2026-10-14";
  it("sin marcas: toca la entrada", () => {
    expect(estadoDeHoy([], hoy)).toMatchObject({ opciones: ["entrada"], cerrada: false, entrada: null });
  });

  it("después de la entrada: colación o salida", () => {
    expect(estadoDeHoy([marca("entrada", MEDIODIA)], hoy).opciones).toEqual(["inicio_colacion", "salida"]);
  });

  it("en colación solo puede terminarla; después, la salida", () => {
    const base = [marca("entrada", MEDIODIA), marca("inicio_colacion", MEDIODIA + 1000)];
    expect(estadoDeHoy(base, hoy).opciones).toEqual(["fin_colacion"]);
    expect(estadoDeHoy([...base, marca("fin_colacion", MEDIODIA + 2000)], hoy).opciones).toEqual(["salida"]);
  });

  it("con la salida marcada la jornada queda cerrada", () => {
    const e = estadoDeHoy([marca("entrada", MEDIODIA), marca("salida", MEDIODIA + 1000)], hoy);
    expect(e.cerrada).toBe(true);
    expect(e.opciones).toEqual([]);
    expect(e.salida?.timestamp).toBe(MEDIODIA + 1000);
  });

  it("ignora las marcas de otros días y no depende del orden de entrada", () => {
    const e = estadoDeHoy([marca("salida", MEDIODIA + 5, { dia: "2026-10-13" }), marca("entrada", MEDIODIA)], hoy);
    expect(e.opciones).toEqual(["inicio_colacion", "salida"]);
  });
});
