import { describe, it, expect } from "vitest";
import {
  calcularFila,
  filaDesdeLinea,
  filaTieneDatos,
  filaVacia,
  lineaDesdeFila,
  nuevoIdFila,
  parsearNumero,
  type FilaPlanilla,
} from "../lib/domain/cubicacion/planilla";
import { calcularTotalCubicacion } from "../lib/engines/cubicacionEngine";

const CTX = {
  organizationId: "org-1",
  proyectoId: "pry-1",
  calculistaId: "u-1",
  partidaPorDefecto: "hormigon_pilares",
  ahora: "2026-12-18T00:00:00.000Z",
};

function fila(parcial: Partial<FilaPlanilla>): FilaPlanilla {
  return { ...filaVacia(), ...parcial };
}

describe("planilla de cubicación — parsearNumero", () => {
  it("acepta coma decimal y punto decimal", () => {
    expect(parsearNumero("0,5")).toBe(0.5);
    expect(parsearNumero("0.5")).toBe(0.5);
    expect(parsearNumero("1.250,5")).toBe(1250.5);
    expect(parsearNumero(3)).toBe(3);
  });
  it("vacío es null y texto no numérico es NaN", () => {
    expect(parsearNumero("")).toBeNull();
    expect(parsearNumero(null)).toBeNull();
    expect(parsearNumero("  ")).toBeNull();
    expect(Number.isNaN(parsearNumero("abc") as number)).toBe(true);
    expect(Number.isNaN(parsearNumero("1,2,3") as number)).toBe(true);
  });
});

describe("planilla de cubicación — calcularFila", () => {
  it("fila vacía no cuenta", () => {
    expect(filaTieneDatos(filaVacia())).toBe(false);
    expect(calcularFila(filaVacia())).toBeNull();
  });

  it("3 dimensiones y cantidad dan m3", () => {
    const r = calcularFila(fila({ tag: "P-1", cantidad: 4, largo: "0,4", ancho: "0,4", alto: 3 }))!;
    expect(r.error).toBeUndefined();
    expect(r.unidad).toBe("m3");
    expect(r.neto).toBe(1.92);
    expect(r.formula).toBe("4 × 0,4 × 0,4 × 3 = 1,92 m3");
  });

  it("2 dimensiones dan m2 y 1 dimensión da m; cantidad vacía vale 1", () => {
    expect(calcularFila(fila({ tag: "M", largo: 5, alto: 2.5 }))).toMatchObject({ neto: 12.5, unidad: "m2" });
    expect(calcularFila(fila({ tag: "M", largo: 7 }))).toMatchObject({ neto: 7, unidad: "m" });
  });

  it("con dimensiones la unidad elegida a mano no cambia el resultado", () => {
    const r = calcularFila(fila({ tag: "X", largo: 2, ancho: 3, unidad: "kg" }))!;
    expect(r.unidad).toBe("m2");
    expect(r.neto).toBe(6);
  });

  it("sin dimensiones el neto es la cantidad en la unidad elegida", () => {
    expect(calcularFila(fila({ tag: "Puertas", cantidad: 12, unidad: "un" }))).toMatchObject({ neto: 12, unidad: "un" });
    expect(calcularFila(fila({ tag: "Acero", cantidad: "1.250,5", unidad: "kg" }))).toMatchObject({ neto: 1250.5, unidad: "kg" });
  });

  it("solo plano o tag sin medidas es un error, no un cero silencioso", () => {
    const r = calcularFila(fila({ tag: "P-1" }))!;
    expect(r.error).toMatch(/cantidad o las dimensiones/);
    expect(lineaDesdeFila(fila({ tag: "P-1" }), CTX)).toBeNull();
  });

  it("dimensión negativa, cero o texto es error", () => {
    expect(calcularFila(fila({ tag: "a", largo: -1, ancho: 2 }))!.error).toBeDefined();
    expect(calcularFila(fila({ tag: "a", largo: 0, ancho: 2 }))!.error).toBeDefined();
    expect(calcularFila(fila({ tag: "a", largo: "dos", ancho: 2 }))!.error).toBeDefined();
    expect(calcularFila(fila({ tag: "a", cantidad: 0, largo: 1 }))!.error).toBeDefined();
  });

  it("redondea a 2 decimales", () => {
    expect(calcularFila(fila({ tag: "a", largo: 0.333, ancho: 0.333, alto: 0.333 }))!.neto).toBe(0.04);
  });

  it("tolera valores null que entrega la rejilla en filas nuevas", () => {
    const cruda = { plano: null, revision: null, nivel: null, ejes: null, tag: null, partida: null, cantidad: null, largo: null, ancho: null, alto: null, unidad: null } as unknown as FilaPlanilla;
    expect(() => calcularFila(cruda)).not.toThrow();
    expect(calcularFila(cruda)).toBeNull();
    expect(lineaDesdeFila(cruda, CTX)).toBeNull();
  });
});

describe("planilla de cubicación — fila a línea y vuelta", () => {
  it("la línea guarda partida, referencia, unidad y neto", () => {
    const l = lineaDesdeFila(
      fila({ plano: "E-305", revision: "Rev.04", nivel: "N5", ejes: "C-5", tag: "C-5", partida: "hormigon_pilares", cantidad: 2, largo: 0.5, ancho: 0.5, alto: 3 }),
      CTX,
    )!;
    expect(l.partidaId).toBe("hormigon_pilares");
    expect(l.resultadoNeto).toMatchObject({ cantidadNeta: 1.5, unidadNormativa: "m3", cantidadCompra: 1.5, mermaCompraPct: 0 });
    expect(l.referencia).toMatchObject({ codigoDocumentoSnapshot: "E-305", revisionSnapshot: "Rev.04", tagElemento: "C-5", nivelId: "N5" });
    expect(l.estado).toBe("BORRADOR");
    expect(l.organizationId).toBe("org-1");
    expect(l.camposGeometria).toMatchObject({ largo: 0.5, ancho: 0.5, alto: 3 });
  });

  it("una fila sin partida usa la partida elegida en la cinta", () => {
    const l = lineaDesdeFila(fila({ tag: "a", largo: 2 }), CTX)!;
    expect(l.partidaId).toBe("hormigon_pilares");
  });

  it("la fila de la calculadora conserva neto, merma y compra", () => {
    const l = lineaDesdeFila(
      fila({ tag: "P1", largo: 1, ancho: 1, alto: 1, netoFijo: 10, unidadFija: "m3", brutoFijo: 10.5, mermaPct: 5, estado: "EN_REVISION", partida: "hormigon_pilares" }),
      CTX,
    )!;
    expect(l.resultadoNeto).toMatchObject({ cantidadNeta: 10, unidadNormativa: "m3", cantidadCompra: 10.5, mermaCompraPct: 5 });
    expect(l.estado).toBe("EN_REVISION");
    expect(l.reglaCubicacionId).toBe("NCh353-PARAMETRICA");
  });

  it("reabrir y guardar no cambia la cifra", () => {
    const original = lineaDesdeFila(
      fila({ plano: "E-1", tag: "V-2", partida: "hormigon_vigas", cantidad: 3, largo: 4, ancho: 0.3, alto: 0.5 }),
      CTX,
    )!;
    const reabierta = lineaDesdeFila(filaDesdeLinea(original), CTX)!;
    expect(reabierta.resultadoNeto.cantidadNeta).toBe(original.resultadoNeto.cantidadNeta);
    expect(reabierta.resultadoNeto.unidadNormativa).toBe("m3");
    expect(reabierta.partidaId).toBe("hormigon_vigas");
    expect(reabierta.referencia.tagElemento).toBe("V-2");
  });

  it("no inventa un tag al reabrir una fila sin tag", () => {
    const l = lineaDesdeFila(fila({ plano: "E-1", largo: 2 }), CTX)!;
    expect(l.referencia.tagElemento).toBe("ELEMENTO");
    expect(filaDesdeLinea(l).tag).toBe("");
  });
});

describe("planilla de cubicación — guardado seguro y reapertura fiel", () => {
  /** Firestore (cliente) rechaza cualquier `undefined`, también dentro de objetos anidados. */
  function claveUndefined(v: unknown, ruta = ""): string | null {
    if (v === undefined) return ruta;
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) {
        const r = claveUndefined(v[i], `${ruta}[${i}]`);
        if (r) return r;
      }
    } else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        const r = claveUndefined(x, ruta ? `${ruta}.${k}` : k);
        if (r) return r;
      }
    }
    return null;
  }

  it("una fila sin nivel no deja ningún campo undefined en la línea", () => {
    const l = lineaDesdeFila(fila({ plano: "E-1", tag: "V-1", largo: 2, ancho: 1, alto: 1, nivel: "" }), CTX)!;
    expect(claveUndefined(l)).toBeNull();
    expect("nivelId" in l.referencia).toBe(false);
  });

  it("una fila con nivel lo guarda", () => {
    const l = lineaDesdeFila(fila({ tag: "V-1", largo: 2, nivel: " N3 " }), CTX)!;
    expect(l.referencia.nivelId).toBe("N3");
  });

  it("los ids son únicos y no dependen de la posición de la fila", () => {
    const ids = new Set(Array.from({ length: 200 }, () => nuevoIdFila()));
    expect(ids.size).toBe(200);
    const sinId = lineaDesdeFila(fila({ tag: "a", largo: 2 }), CTX)!;
    const otra = lineaDesdeFila(fila({ tag: "a", largo: 2 }), CTX)!;
    expect(sinId.id).not.toBe(otra.id);
    expect(lineaDesdeFila(fila({ id: "pl-1", tag: "a", largo: 2 }), CTX)!.id).toBe("pl-1");
  });

  it("una línea guardada de la planilla se reabre editable (sin neto fijo) y da la misma cifra", () => {
    const original = lineaDesdeFila(
      fila({ plano: "E-1", tag: "V-2", partida: "hormigon_vigas", cantidad: 3, largo: 4, ancho: 0.3, alto: 0.5 }),
      CTX,
    )!;
    const f = filaDesdeLinea(original);
    expect(f.netoFijo).toBeUndefined();
    expect(calcularFila(f)!.neto).toBe(original.resultadoNeto.cantidadNeta);
  });

  it("reabrir y guardar sin cambios conserva quién la creó, cuándo y la versión", () => {
    const original = lineaDesdeFila(fila({ plano: "E-1", tag: "V-2", largo: 4, ancho: 0.3, alto: 0.5 }), {
      ...CTX,
      calculistaId: "ana",
      ahora: "2026-12-01T10:00:00.000Z",
    })!;
    const reguardada = lineaDesdeFila(filaDesdeLinea(original), { ...CTX, calculistaId: "beto", ahora: "2026-12-18T09:00:00.000Z" })!;
    expect(reguardada.id).toBe(original.id);
    expect(reguardada.calculistaId).toBe("ana");
    expect(reguardada.creadoEn).toBe("2026-12-01T10:00:00.000Z");
    expect(reguardada.actualizadoEn).toBe("2026-12-18T09:00:00.000Z");
    expect(reguardada.version).toBe(original.version);
    expect(reguardada.reglaCubicacionId).toBe("PLANILLA-DIRECTA");
  });

  it("una línea de la calculadora se reabre con su neto fijo y conserva su regla", () => {
    const original = lineaDesdeFila(
      fila({ tag: "M-1", largo: 10, alto: 2.5, netoFijo: 5, unidadFija: "m3", brutoFijo: 5.25, mermaPct: 5, camposCalculadora: { espesor: 0.2 } }),
      CTX,
    )!;
    expect(original.metodoIngreso).toBe("PARAMETRICO");
    const f = filaDesdeLinea(original);
    expect(f.netoFijo).toBe(5);
    expect(f.unidadFija).toBe("m3");
    const reguardada = lineaDesdeFila(f, CTX)!;
    expect(reguardada.reglaCubicacionId).toBe("NCh353-PARAMETRICA");
    expect(reguardada.resultadoNeto).toMatchObject({ cantidadNeta: 5, unidadNormativa: "m3", cantidadCompra: 5.25, mermaCompraPct: 5 });
    expect(reguardada.camposGeometria).toMatchObject({ espesor: 0.2 });
  });

  it("una línea de otra fuente cuyo neto no sale de cantidad × medidas se reabre con neto fijo", () => {
    const base = lineaDesdeFila(fila({ tag: "X", largo: 2, ancho: 2, alto: 2 }), CTX)!;
    const ajena = { ...base, resultadoNeto: { ...base.resultadoNeto, cantidadNeta: 9.99 } };
    const f = filaDesdeLinea(ajena);
    expect(f.netoFijo).toBe(9.99);
    expect(calcularFila(f)!.neto).toBe(9.99);
  });
});

describe("planilla de cubicación — total y unidades", () => {
  it("lo escrito en la planilla suma al total", () => {
    const lineas = [
      fila({ tag: "a", cantidad: 2, largo: 1, ancho: 1, alto: 1 }),
      fila({ tag: "b", cantidad: 1, largo: 2, ancho: 1, alto: 1 }),
    ].map((f) => lineaDesdeFila(f, CTX)!);
    const t = calcularTotalCubicacion(lineas);
    expect(t.subtotalNeto).toBe(4);
    expect(t.unidad).toBe("m3");
  });

  it("no suma m2 con m3: cada unidad lleva su subtotal", () => {
    const lineas = [
      fila({ tag: "losa", largo: 10, ancho: 5, alto: 0.2 }),
      fila({ tag: "muro", largo: 10, alto: 2.5 }),
      fila({ tag: "otro", largo: 3, ancho: 3, alto: 3 }),
    ].map((f) => lineaDesdeFila(f, CTX)!);
    const t = calcularTotalCubicacion(lineas);
    expect(t.unidad).toBe("m3");
    expect(t.subtotalNeto).toBe(37);
    expect(t.subtotalesPorUnidad).toEqual([
      { unidad: "m3", cantidadNeta: 37, cantidadCompra: 37, lineas: 2 },
      { unidad: "m2", cantidadNeta: 25, cantidadCompra: 25, lineas: 1 },
    ]);
  });
});
