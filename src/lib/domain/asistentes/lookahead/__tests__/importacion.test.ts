import { describe, expect, it } from "vitest";
import {
  aNodosGantt,
  construirPrevia,
  detectarMapeo,
  localizarEncabezados,
  MAX_FILAS_IMPORTACION,
  parsearFechaCelda,
  parsearPredecesoras,
} from "../importacion";

describe("detectarMapeo", () => {
  it("reconoce encabezados de MS Project en español", () => {
    const m = detectarMapeo(["Id", "Nombre de tarea", "Duración", "Comienzo", "Fin", "Predecesoras", "% completado"]);
    expect(m).toEqual({ id: 0, nombre: 1, duracion: 2, inicio: 3, fin: 4, predecesoras: 5, avance: 6 });
  });

  it("reconoce encabezados de P6 en inglés", () => {
    const m = detectarMapeo(["Activity ID", "Activity Name", "Original Duration", "Start", "Finish", "Predecessors"]);
    expect(m).toMatchObject({ id: 0, nombre: 1, duracion: 2, inicio: 3, fin: 4, predecesoras: 5 });
  });

  it("ignora tildes, mayúsculas y signos; no reutiliza columnas", () => {
    const m = detectarMapeo(["ID.", "ACTIVIDAD", "Fecha de Término", "Fecha de inicio"]);
    expect(m).toMatchObject({ id: 0, nombre: 1, fin: 2, inicio: 3 });
  });

  it("columnas desconocidas quedan sin mapear", () => {
    expect(detectarMapeo(["foo", "bar"])).toEqual({});
  });
});

describe("localizarEncabezados", () => {
  it("salta títulos previos del exporte", () => {
    const filas = [["Proyecto X"], [], ["Id", "Nombre", "Inicio", "Fin"], ["1", "A", "01-10-2026", "05-10-2026"]];
    expect(localizarEncabezados(filas)).toBe(2);
  });
  it("devuelve -1 si no hay nada reconocible", () => {
    expect(localizarEncabezados([["a", "b"], ["c", "d"]])).toBe(-1);
  });
});

describe("parsearFechaCelda", () => {
  it.each([
    ["2026-10-12", "2026-10-12"],
    ["12-10-2026", "2026-10-12"],
    ["12/10/2026", "2026-10-12"],
    ["12.10.2026", "2026-10-12"],
    ["12-10-26", "2026-10-12"],
    ["lun 12-10-26", "2026-10-12"],
    ["lunes 12/10/2026", "2026-10-12"],
    ["12-Oct-26", "2026-10-12"],
    ["12-oct-26 A", "2026-10-12"],
    ["12 oct 2026", "2026-10-12"],
    ["12-Ene-27", "2027-01-12"],
    ["12-10-26 8:00", "2026-10-12"],
    ["2026/10/12", "2026-10-12"],
    ["31/12/2026", "2026-12-31"],
    ["12/31/2026", "2026-12-31"], // evidente mes/día
  ])("%s → %s", (entrada, esperado) => {
    expect(parsearFechaCelda(entrada)).toBe(esperado);
  });

  it("dos números ≤ 12: día/mes por defecto (Chile); mes/día si se pide", () => {
    expect(parsearFechaCelda("03/04/2026")).toBe("2026-04-03");
    expect(parsearFechaCelda("03/04/2026", "mdy")).toBe("2026-03-04");
  });

  it("fechas de Excel: Date en UTC y número de serie", () => {
    expect(parsearFechaCelda(new Date(Date.UTC(2026, 9, 12)))).toBe("2026-10-12");
    expect(parsearFechaCelda(46307)).toBe("2026-10-12"); // serie de Excel
    expect(parsearFechaCelda(5)).toBeNull();
    expect(parsearFechaCelda(1e9)).toBeNull();
  });

  it("basura e inexistentes → null", () => {
    for (const v of ["", null, undefined, "pronto", "31/02/2026", "2026-13-01", "12-xyz-26", new Date("x"), {}, true]) {
      expect(parsearFechaCelda(v)).toBeNull();
    }
  });
});

describe("parsearPredecesoras", () => {
  it("lista simple", () => {
    expect(parsearPredecesoras("3, 5;7").map((p) => p.id)).toEqual(["3", "5", "7"]);
    expect(parsearPredecesoras(12)).toEqual([{ id: "12", tipo: "FS", desfase: null }]);
  });

  it("MS Project: tipo y desfase pegados al id", () => {
    expect(parsearPredecesoras("3FS+2 días;5SS")).toEqual([
      { id: "3", tipo: "FS", desfase: "+2días" },
      { id: "5", tipo: "SS", desfase: null },
    ]);
  });

  it("P6: ids alfanuméricos con tipo y desfase", () => {
    expect(parsearPredecesoras("A1010 FS +2d, A1020 SS")).toEqual([
      { id: "A1010", tipo: "FS", desfase: "+2d" },
      { id: "A1020", tipo: "SS", desfase: null },
    ]);
  });

  it("tipos en español se normalizan (FC→FS, CC→SS)", () => {
    expect(parsearPredecesoras("4FC, 6CC").map((p) => p.tipo)).toEqual(["FS", "SS"]);
  });

  it("ids con puntos o guiones no se confunden con desfases", () => {
    expect(parsearPredecesoras("2.1.3, A-100").map((p) => p.id)).toEqual(["2.1.3", "A-100"]);
    expect(parsearPredecesoras("A-100")[0].desfase).toBeNull();
  });

  it("vacío / null / otros tipos", () => {
    expect(parsearPredecesoras("")).toEqual([]);
    expect(parsearPredecesoras(null)).toEqual([]);
    expect(parsearPredecesoras(undefined)).toEqual([]);
    expect(parsearPredecesoras({})).toEqual([]);
    expect(parsearPredecesoras(" ; , ")).toEqual([]);
  });
});

const ENC = ["Id", "Nombre", "Inicio", "Fin", "Predecesoras"];

describe("construirPrevia", () => {
  it("importa filas válidas, calcula duración corrida inclusiva y normaliza predecesoras", () => {
    const p = construirPrevia([
      ENC,
      ["1", "Excavación", "12-10-2026", "16-10-2026", ""],
      ["2", "Moldaje", "19-10-2026", "23-10-2026", "1"],
    ]);
    expect(p.puedeImportar).toBe(true);
    expect(p.errores).toEqual([]);
    expect(p.validas).toHaveLength(2);
    expect(p.validas[0]).toMatchObject({ id: "1", nombre: "Excavación", inicio: "2026-10-12", fin: "2026-10-16", duracionDias: 5, fila: 2 });
    expect(p.validas[1].predecesoras).toEqual(["1"]);
  });

  it("falta una columna obligatoria: no se puede importar y dice cuál", () => {
    const p = construirPrevia([["Id", "Nombre", "Fin"], ["1", "A", "01-10-2026"]]);
    expect(p.puedeImportar).toBe(false);
    expect(p.camposFaltantes).toContain("inicio");
    expect(p.errores[0].texto).toMatch(/inicio/);
  });

  it("sin encabezados reconocibles", () => {
    const p = construirPrevia([["x", "y"], ["1", "2"]]);
    expect(p.puedeImportar).toBe(false);
    expect(p.errores[0].texto).toMatch(/encabezados/);
  });

  it("sin Fin ni Duración se exige uno", () => {
    const p = construirPrevia([["Id", "Nombre", "Inicio"], ["1", "A", "01-10-2026"]]);
    expect(p.puedeImportar).toBe(false);
    expect(p.camposFaltantes).toContain("fin");
  });

  it("permite Duración en lugar de Fin y lo advierte", () => {
    const p = construirPrevia([["Id", "Nombre", "Inicio", "Duración"], ["1", "A", "12-10-2026", "5 días"]]);
    expect(p.puedeImportar).toBe(true);
    expect(p.validas[0]).toMatchObject({ duracionDias: 5, fin: "2026-10-16" });
    expect(p.advertencias[0].texto).toMatch(/días corridos/);
  });

  it("duración ilegible o fin vacío con columna Fin → error de fila", () => {
    const p = construirPrevia([["Id", "Nombre", "Inicio", "Duración"], ["1", "A", "12-10-2026", "mucho"]]);
    expect(p.validas).toEqual([]);
    expect(p.errores[0]).toMatchObject({ fila: 2, campo: "duracion" });
    const q = construirPrevia([ENC, ["1", "A", "12-10-2026", "", ""]]);
    expect(q.errores[0]).toMatchObject({ fila: 2, campo: "fin" });
  });

  it("valida fila a fila: id vacío, repetido, nombre vacío, fechas malas, término antes del inicio", () => {
    const p = construirPrevia([
      ENC,
      ["1", "Ok", "12-10-2026", "13-10-2026", ""],
      ["", "Sin id", "12-10-2026", "13-10-2026", ""],
      ["1", "Repetida", "12-10-2026", "13-10-2026", ""],
      ["3", "", "12-10-2026", "13-10-2026", ""],
      ["4", "Fecha mala", "pronto", "13-10-2026", ""],
      ["5", "Fin malo", "12-10-2026", "tarde", ""],
      ["6", "Al revés", "20-10-2026", "13-10-2026", ""],
      ["7", "Sin inicio", "", "13-10-2026", ""],
    ]);
    expect(p.validas.map((v) => v.id)).toEqual(["1"]);
    expect(p.filasLeidas).toBe(8);
    expect(p.filasDescartadas).toBe(7);
    const campos = p.errores.map((e) => `${e.fila}:${e.campo}`);
    expect(campos).toEqual(["3:id", "4:id", "5:nombre", "6:inicio", "7:fin", "8:fin", "9:inicio"]);
    expect(p.errores.find((e) => e.fila === 9)!.texto).toMatch(/Falta la fecha de inicio/);
    expect(p.errores.find((e) => e.fila === 6)!.texto).toMatch(/pronto/);
    expect(p.puedeImportar).toBe(true); // las válidas se pueden importar; las demás se informan
  });

  it("filas vacías se ignoran sin contarse", () => {
    const p = construirPrevia([ENC, ["1", "A", "12-10-2026", "13-10-2026", ""], [null, "", undefined, null, ""], []]);
    expect(p.filasLeidas).toBe(1);
    expect(p.errores).toEqual([]);
  });

  it("predecesora inexistente se quita con advertencia; dependencia SS y desfase se advierten", () => {
    const p = construirPrevia([
      ENC,
      ["1", "A", "12-10-2026", "13-10-2026", ""],
      ["2", "B", "14-10-2026", "15-10-2026", "1SS+2d, 99"],
    ]);
    expect(p.validas[1].predecesoras).toEqual(["1"]);
    const t = p.advertencias.map((a) => a.texto).join(" | ");
    expect(t).toMatch(/SS/);
    expect(t).toMatch(/desfase/);
    expect(t).toMatch(/99/);
  });

  it("autorreferencia es error de fila", () => {
    const p = construirPrevia([ENC, ["1", "A", "12-10-2026", "13-10-2026", "1"]]);
    expect(p.validas).toEqual([]);
    expect(p.errores[0].texto).toMatch(/sí misma/);
  });

  it("dependencia circular bloquea la importación completa", () => {
    const p = construirPrevia([
      ENC,
      ["1", "A", "12-10-2026", "13-10-2026", "2"],
      ["2", "B", "12-10-2026", "13-10-2026", "1"],
      ["3", "C", "12-10-2026", "13-10-2026", ""],
    ]);
    expect(p.puedeImportar).toBe(false);
    expect(p.errores.some((e) => /circulares/.test(e.texto) && e.texto.includes("1") && e.texto.includes("2"))).toBe(true);
  });

  it("avance: acepta 0–1 como fracción de Excel, porcentajes y texto; advierte lo ilegible", () => {
    const p = construirPrevia([
      ["Id", "Nombre", "Inicio", "Fin", "% completado"],
      ["1", "A", "12-10-2026", "13-10-2026", 0.45],
      ["2", "B", "12-10-2026", "13-10-2026", 45],
      ["3", "C", "12-10-2026", "13-10-2026", "60 %"],
      ["4", "D", "12-10-2026", "13-10-2026", "n/a"],
      ["5", "E", "12-10-2026", "13-10-2026", 250],
    ]);
    expect(p.validas.map((v) => v.avance)).toEqual([45, 45, 60, 0, 0]);
    expect(p.advertencias.length).toBe(2);
  });

  it("resuelve celdas de fórmula y texto enriquecido de exceljs", () => {
    const p = construirPrevia([
      ENC,
      [{ result: "7" }, { richText: [{ text: "Vaciado " }, { text: "losa" }] }, new Date(Date.UTC(2026, 9, 12)), { result: new Date(Date.UTC(2026, 9, 14)) }, ""],
    ]);
    expect(p.validas[0]).toMatchObject({ id: "7", nombre: "Vaciado losa", inicio: "2026-10-12", fin: "2026-10-14", duracionDias: 3 });
  });

  it("mapeo manual reemplaza al automático", () => {
    const p = construirPrevia([["col1", "col2", "col3", "col4"], ["X1", "Tarea", "01-11-2026", "05-11-2026"]], {
      filaEncabezados: 0,
      mapeo: { id: 0, nombre: 1, inicio: 2, fin: 3 },
    });
    expect(p.validas).toHaveLength(1);
  });

  it("formato mdy cambia la interpretación", () => {
    const p = construirPrevia([ENC, ["1", "A", "03/04/2026", "05/04/2026", ""]], { formatoFecha: "mdy" });
    expect(p.validas[0].inicio).toBe("2026-03-04");
  });

  it("archivo con encabezados pero sin datos", () => {
    const p = construirPrevia([ENC]);
    expect(p.puedeImportar).toBe(false);
    expect(p.errores[0].texto).toMatch(/no tiene filas/);
  });

  it("rechaza archivos con demasiadas filas", () => {
    const filas: unknown[][] = [ENC];
    for (let i = 0; i < MAX_FILAS_IMPORTACION + 1; i++) filas.push([String(i), "A", "12-10-2026", "13-10-2026", ""]);
    const p = construirPrevia(filas);
    expect(p.puedeImportar).toBe(false);
    expect(p.errores[0].texto).toMatch(/máximo/);
  });

  it("encabezados con títulos arriba: los números de fila son los de la hoja", () => {
    const p = construirPrevia([["Cronograma obra"], [], ENC, ["1", "A", "pronto", "13-10-2026", ""]]);
    expect(p.filaEncabezados).toBe(2);
    expect(p.errores[0].fila).toBe(4);
  });
});

describe("aNodosGantt", () => {
  it("entrega la forma que espera la pantalla Programación", () => {
    const p = construirPrevia([ENC, ["1", "Excavación", "12-10-2026", "16-10-2026", ""], ["2", "Moldaje", "19-10-2026", "23-10-2026", "1"]]);
    const nodos = aNodosGantt(p.validas);
    expect(nodos[1]).toEqual({
      tareaId: "2",
      partidaId: "Moldaje",
      duracionDias: 5,
      predecesoras: ["1"],
      recursos: [],
      avanceReal: 0,
      holgura: 0,
      inicioISO: "2026-10-19",
    });
  });
});
