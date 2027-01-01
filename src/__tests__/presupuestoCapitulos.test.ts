/**
 * Orden y nombres de capítulo. Salen de cargar un presupuesto real de 600
 * partidas: los capítulos 10–15 aparecían antes que el 2 y las excavaciones
 * (2.1.x) se rotulaban «Terminaciones».
 */
import { describe, expect, it } from "vitest";
import {
  claveCapitulo,
  nombreDeCapitulo,
  ordenarPorCodigo,
} from "@/lib/domain/presupuesto/capitulos";
import {
  camposActualizacionPartida,
  planearImportacion,
  type MapeoColumnas,
  type PartidaExistente,
} from "@/lib/import/planPresupuesto";

const M: MapeoColumnas = {
  codigo: "c",
  descripcion: "d",
  unidad: "u",
  cantidad: "q",
  precioUnitario: "p",
};
const fila = (c: string, d: string, u = "", q: string | number = "", p: string | number = "") => ({ c, d, u, q, p });
const ARCHIVO = [
  fila("2", "OBRAS DE CONSTRUCCIÓN"),
  fila("2.1", "OBRA GRUESA"),
  fila("2.1.1", "Excavación", "m3", 10, 1000),
  fila("10", "INSTALACIONES DE CLIMA"),
  fila("10.1", "Bomba de calor", "un", 2, 500),
];

describe("orden y capítulo", () => {
  it("ordena por números y no por texto", () => {
    const codigos = ["10.1", "2.1.10", "2.1.2", "15.28", "2.1.1"].map((codigo) => ({ codigo }));
    expect(ordenarPorCodigo(codigos).map((p) => p.codigo)).toEqual(["2.1.1", "2.1.2", "2.1.10", "10.1", "15.28"]);
  });

  it("agrupa cubicación y códigos vacíos aparte", () => {
    expect(claveCapitulo("CUB-001")).toBe("CUB");
    expect(claveCapitulo("")).toBe("O");
    expect(claveCapitulo("12.5.3")).toBe("12");
  });

  it("usa el nombre del archivo; importado sin título no recibe nombre NCh", () => {
    expect(nombreDeCapitulo("2", [{ codigo: "2.1.1", capituloNombre: "OBRAS DE CONSTRUCCIÓN", creadoPorImportacion: true }])).toBe("OBRAS DE CONSTRUCCIÓN");
    expect(nombreDeCapitulo("2", [{ codigo: "2.1.1", creadoPorImportacion: true }])).toBe("Capítulo 2");
    // Partidas creadas dentro de ObraPro: siguen con NCh 1156.
    expect(nombreDeCapitulo("2", [{ codigo: "2.1.1" }])).toBe("Terminaciones");
    // El importado de otro capítulo no afecta.
    expect(nombreDeCapitulo("1", [{ codigo: "1.1" }, { codigo: "2.1", creadoPorImportacion: true }])).toBe("Obra Gruesa");
  });
});

describe("importación con filas de título", () => {
  it("los títulos no son partidas ni errores y dan nombre al capítulo", () => {
    const plan = planearImportacion(ARCHIVO, M, []);
    expect(plan.errores).toEqual([]);
    expect(plan.titulos).toBe(3);
    expect(plan.aCrear.map((p) => [p.codigo, p.capituloNombre])).toEqual([
      ["2.1.1", "OBRAS DE CONSTRUCCIÓN"],
      ["10.1", "INSTALACIONES DE CLIMA"],
    ]);
  });

  it("una fila sin cantidad y sin hijos sigue siendo un error", () => {
    const plan = planearImportacion([fila("3", "Partida olvidada")], M, []);
    expect(plan.titulos).toBe(0);
    expect(plan.errores).toHaveLength(1);
  });

  it("con unidad pero sin cantidad no es título aunque tenga hijos", () => {
    const plan = planearImportacion([fila("6.1", "Equipo", "uni"), fila("6.1.1", "Control", "uni", 1, 5)], M, []);
    expect(plan.titulos).toBe(0);
    expect(plan.errores).toHaveLength(1);
  });

  it("reimportar agrega el nombre sin tocar lo demás y no propone retirar títulos", () => {
    const antes: PartidaExistente[] = [
      { id: "a", codigo: "2.1.1", descripcion: "Excavación", unidad: "m3", cantidad: 10, precioUnitario: 1000, avancePct: 40 },
      { id: "t", codigo: "2.1", descripcion: "cargada antes como partida", cantidad: 0, precioUnitario: 0 },
    ];
    const plan = planearImportacion(ARCHIVO, M, antes);
    expect(plan.aActualizar).toHaveLength(1);
    expect(plan.aRetirar).toEqual([]);
    expect(camposActualizacionPartida(plan.aActualizar[0])).toMatchObject({ capituloNombre: "OBRAS DE CONSTRUCCIÓN", cantidad: 10 });
    expect(camposActualizacionPartida(plan.aActualizar[0])).not.toHaveProperty("avancePct");
  });

  it("un archivo sin títulos no borra el nombre guardado", () => {
    const antes: PartidaExistente[] = [
      { id: "a", codigo: "2.1.1", descripcion: "Excavación", cantidad: 10, precioUnitario: 1000, capituloNombre: "OBRAS" },
    ];
    const plan = planearImportacion([fila("2.1.1", "Excavación", "m3", 11, 1000)], M, antes);
    expect(camposActualizacionPartida(plan.aActualizar[0])).not.toHaveProperty("capituloNombre");
  });
});
