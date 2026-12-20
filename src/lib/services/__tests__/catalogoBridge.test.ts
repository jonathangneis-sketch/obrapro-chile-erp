import { describe, it, expect, vi } from "vitest";
import {
  APUS_BIBLIOTECA_2026,
  APUS_NUÑOA_2024,
  CATALOGO_APU_UNIFICADO,
  CATALOGO_RECURSOS,
  PRECIOS_SC_MO_AGO2024,
  RENDIMIENTOS_MO_REFERENCIALES,
  apuRealToAPUDetallado,
  buscarAPUSeed,
  buscarRecursoCatalogo,
  getAPUsPorCapitulo,
  getCapitulosDisponibles,
  obtenerApuRealConDetalle,
  precioPorDescripcionSC,
  recursoToMaterial,
  rendimientoToManoObra,
  seedToAPUDetallado,
  seedToPartidaAPU,
  type APUSeed,
  type RecursoCatalogo,
  type RendimientoMO,
} from "../catalogoBridge";
import type { APU } from "@/types/apu";

/**
 * El puente convierte el catálogo (semillas con precios) a los tipos del motor
 * de APU: de ahí salen los costos de las partidas. Las conversiones se prueban
 * con semillas sintéticas; las búsquedas, con el catálogo real, solo por sus
 * invariantes (sin fijar cifras de precios).
 */
const recurso = (over: Partial<APUSeed["recursos"][number]>): APUSeed["recursos"][number] => ({
  codigo: "R-1",
  descripcion: "Recurso",
  unidad: "un",
  cantidad: 1,
  precio_clp: 1000,
  tipo: "MAT",
  ...over,
});

const semilla = (over: Partial<APUSeed> = {}): APUSeed => ({
  codigo: "9.9.9",
  capitulo: "Obra Gruesa",
  subcapitulo: "Hormigones",
  descripcion: "Partida de prueba",
  unidad: "m3",
  precio_unitario_clp: 123_456,
  fuente: "test",
  recursos: [],
  ...over,
});

describe("seedToAPUDetallado", () => {
  it("reparte los recursos por tipo y conserva precio y consumo del catálogo", () => {
    const apu = seedToAPUDetallado(
      semilla({
        recursos: [
          recurso({ tipo: "MAT", descripcion: "Cemento", unidad: "sc", cantidad: 7.5, precio_clp: 5200 }),
          recurso({ tipo: "SC", descripcion: "Flete", unidad: "gl", cantidad: 2, precio_clp: 9000 }),
          recurso({ tipo: "MO", descripcion: "Concretero", unidad: "hd", cantidad: 1.2, precio_clp: 36_000 }),
          recurso({ tipo: "EQP", descripcion: "Vibrador", unidad: "hr", cantidad: 0.03, precio_clp: 250_000 }),
        ],
      }),
    );
    expect(apu).toMatchObject({ codigo: "9.9.9", descripcion: "Partida de prueba", unidad: "m3", cantidad: 1 });
    expect(apu.materiales).toMatchObject([
      { descripcion: "Cemento", unidad: "sc", precioComercial: 5200, consumo: 7.5 },
      { descripcion: "Flete", unidad: "gl", precioComercial: 9000, consumo: 2 }, // el subcontrato entra como material
    ]);
    expect(apu.manoObra).toMatchObject([{ cargo: "Concretero", sueldoDiarioCLP: 36_000, rendimientoHD: 1.2 }]);
    expect(apu.herramientas).toMatchObject([{ descripcion: "Vibrador", precioHerramienta: 250_000, factorDesgaste: 0.03 }]);
  });

  it("cantidades en cero o negativas se normalizan (consumo y rendimiento 1; desgaste 0,01) en vez de anular el costo", () => {
    const apu = seedToAPUDetallado(
      semilla({
        recursos: [
          recurso({ tipo: "MAT", cantidad: 0 }),
          recurso({ tipo: "MAT", cantidad: -3 }),
          recurso({ tipo: "MO", cantidad: 0, precio_clp: 30_000 }),
          recurso({ tipo: "EQP", cantidad: 0, precio_clp: 100 }),
        ],
      }),
    );
    expect(apu.materiales.map((m) => m.consumo)).toEqual([1, 1]);
    expect(apu.manoObra[0].rendimientoHD).toBe(1);
    expect(apu.herramientas[0].factorDesgaste).toBe(0.01);
  });

  it("un recurso de mano de obra sin precio usa el sueldo de referencia del cargo (nunca 0)", () => {
    const apu = seedToAPUDetallado(
      semilla({
        recursos: [
          recurso({ tipo: "MO", descripcion: "Concretero", precio_clp: 0 }),
          recurso({ tipo: "MO", descripcion: "Cargo que no existe en la tabla", precio_clp: 0 }),
        ],
      }),
    );
    expect(apu.manoObra.map((m) => m.sueldoDiarioCLP! > 0)).toEqual([true, true]);
    expect(apu.manoObra[0].sueldoDiarioCLP).not.toBe(apu.manoObra[1].sueldoDiarioCLP); // uno es de tabla, el otro el valor por defecto
  });

  it("sin recursos desagregados el precio de la partida entra como un único material de consumo 1", () => {
    const apu = seedToAPUDetallado(semilla({ recursos: [] }));
    expect(apu.materiales).toHaveLength(1);
    expect(apu.materiales[0]).toMatchObject({
      descripcion: "Partida de prueba",
      unidad: "m3",
      precioComercial: 123_456,
      consumo: 1,
    });
    expect(apu.manoObra).toEqual([]);
    expect(apu.herramientas).toEqual([]);
  });

  it("cada insumo recibe un id propio y distinto entre una conversión y la siguiente", () => {
    const s = semilla({ recursos: [recurso({ tipo: "MAT" }), recurso({ tipo: "MAT" }), recurso({ tipo: "MO" })] });
    const a = seedToAPUDetallado(s);
    const b = seedToAPUDetallado(s);
    const ids = [a.id, ...a.materiales.map((m) => m.id), ...a.manoObra.map((m) => m.id), b.id, ...b.materiales.map((m) => m.id), ...b.manoObra.map((m) => m.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("no modifica la semilla original (el catálogo es compartido)", () => {
    const s = semilla({ recursos: [recurso({ tipo: "MAT", cantidad: 0 })] });
    const copia = JSON.stringify(s);
    seedToAPUDetallado(s);
    expect(JSON.stringify(s)).toBe(copia);
  });
});

describe("seedToPartidaAPU", () => {
  it("arma el código con el capítulo y toma el precio unitario de la semilla como neto de la partida", () => {
    const p = seedToPartidaAPU(semilla(), "2");
    expect(p).toMatchObject({
      codigo: "2.9.9.9",
      descripcion: "Partida de prueba",
      unidad: "m3",
      cantidad: 1,
      precioUnitario: 123_456,
      totalNeto: 123_456,
    });
    expect(p.id).toMatch(/^br_\d+$/);
  });
});

describe("recursoToMaterial", () => {
  it("usa el precio referencial y consumo 1 (el usuario ajusta el rendimiento después)", () => {
    const r: RecursoCatalogo = { codigo: "MAT-1", descripcion: "Fierro", unidad: "kg", precio_referencial_clp: 1234, tipo: "MAT", fuente: "x" };
    expect(recursoToMaterial(r)).toMatchObject({ descripcion: "Fierro", unidad: "kg", precioComercial: 1234, consumo: 1 });
  });
});

describe("rendimientoToManoObra", () => {
  const rend = (cargos: Array<[string, number]>): RendimientoMO => ({
    codigo: "R1",
    descripcion: "Rendimiento",
    unidad: "m2",
    hdTotal: 0,
    rendimientos: cargos.map(([cargo, HD_por_unidad]) => ({ cargo, HD_por_unidad })),
  });

  it("un sueldo explícito pisa la tabla de referencia, incluso si es 0", () => {
    const [a, b] = rendimientoToManoObra(rend([["Concretero", 1.2], ["Jornalero", 0.5]]), 41_000);
    expect(a.sueldoDiarioCLP).toBe(41_000);
    expect(b.sueldoDiarioCLP).toBe(41_000);
    expect(rendimientoToManoObra(rend([["Concretero", 1]]), 0)[0].sueldoDiarioCLP).toBe(0);
  });

  it("sin sueldo explícito el cargo se busca sin importar tildes ni mayúsculas", () => {
    const sueldo = (cargo: string) => rendimientoToManoObra(rend([[cargo, 1]]))[0].sueldoDiarioCLP;
    expect(sueldo("ALBAÑIL")).toBe(sueldo("albanil"));
    expect(sueldo("Maestro de Primera")).toBe(sueldo("MAESTRO DE PRIMERA"));
    expect(sueldo("Concretero")).toBeGreaterThan(0);
    expect(sueldo("cargo inexistente x")).toBe(sueldo("otro cargo inexistente y")); // mismo valor por defecto
  });

  it("el rendimiento no positivo queda en 0 (no se inventa productividad)", () => {
    const r = rendimientoToManoObra(rend([["Concretero", 0], ["Concretero", -2], ["Concretero", 0.4]]));
    expect(r.map((x) => x.rendimientoHD)).toEqual([0, 0, 0.4]);
  });

  // La búsqueda del cargo recorría la tabla en orden y se quedaba con la PRIMERA
  // clave contenida en el texto. «AYUD» está al final, así que un cargo explícito
  // de ayudante como «AYUD. ALBAÑIL» (existe en el catálogo de rendimientos) se
  // valoraba con el sueldo del ALBAÑIL: el ayudante costaba lo mismo que el oficial.
  // Ahora gana el cargo que el texto nombra primero (con empate, la clave más larga).
  // (Hoy ningún componente llama a esta función; sí la usa `seedToManoObra` para
  // recursos de mano de obra sin precio.)
  it("un ayudante no se valora con el sueldo del oficial", () => {
    const sueldo = (cargo: string) => rendimientoToManoObra(rend([[cargo, 1]]))[0].sueldoDiarioCLP;
    expect(sueldo("AYUD. ALBAÑIL")).toBe(sueldo("AYUD"));
    expect(sueldo("AYUD. ALBAÑIL")).toBeLessThan(sueldo("ALBAÑIL")!);
  });

  // Guarda contra la corrección ingenua («si aparece AYUD, valorar como ayudante»):
  // una cuadrilla «oficial + ayudante» se valora con el oficial que la encabeza, como
  // siempre; solo el cargo que ES de ayudante pasa al sueldo de ayudante.
  it("los cargos de ayudante del catálogo se valoran como ayudante y las cuadrillas «oficial + ayudante», como su oficial", () => {
    const sueldo = (cargo: string) => rendimientoToManoObra(rend([[cargo, 1]]))[0].sueldoDiarioCLP;
    const cargos = new Set(RENDIMIENTOS_MO_REFERENCIALES.flatMap((r) => r.rendimientos.map((x) => x.cargo)));
    const ayudantes = [...cargos].filter((c) => c.toUpperCase().startsWith("AYUD"));
    expect(ayudantes.length).toBeGreaterThan(0);
    for (const c of ayudantes) expect(sueldo(c), c).toBe(sueldo("AYUD"));
    expect(sueldo("CARPINTERO + 1 AYUD")).toBe(sueldo("CARPINTERO"));
    expect(sueldo("ALBAÑIL + 1/2 AYUD")).toBe(sueldo("ALBAÑIL"));
    expect(sueldo("ENFIERRADOR + AYUD")).toBe(sueldo("ENFIERRADOR"));
    expect(sueldo("maestro gasfíter + jornalero")).toBe(sueldo("GASFITER")); // el oficial va primero aunque JORNALERO esté antes en la tabla
  });
});

describe("apuRealToAPUDetallado (APU del catálogo dinámico → presupuesto)", () => {
  const detalle = (categoria: string, over: Record<string, unknown> = {}) => ({
    id: `d-${categoria}`,
    recurso: { recursoId: "r", codigo: "C", descripcion: `Insumo ${categoria}`, categoria, unidad: "un", precioSnapshot: 1000 },
    rendimiento: 2,
    factorAjuste: 1,
    subtotal: 0,
    ...over,
  });
  const apuReal = (detalles: unknown[]): APU =>
    ({ id: "apu1", organizationId: "org", codigo: "A-1", descripcion: "APU real", unidad: "m2", detalles }) as unknown as APU;

  it("pliega el factor de ajuste (merma/eficiencia) dentro del consumo: rendimiento × factor", () => {
    const apu = apuRealToAPUDetallado(
      apuReal([
        detalle("MATERIAL", { rendimiento: 10, factorAjuste: 1.05 }),
        detalle("MANO_OBRA", { rendimiento: 0.5, factorAjuste: 1.2 }),
        detalle("EQUIPO", { rendimiento: 0.02, factorAjuste: 1 }),
      ]),
    );
    expect(apu.materiales[0]).toMatchObject({ descripcion: "Insumo MATERIAL", precioComercial: 1000 });
    expect(apu.materiales[0].consumo).toBeCloseTo(10.5, 10);
    expect(apu.manoObra[0]).toMatchObject({ cargo: "Insumo MANO_OBRA", sueldoDiarioCLP: 1000 });
    expect(apu.manoObra[0].rendimientoHD).toBeCloseTo(0.6, 10);
    expect(apu.herramientas[0]).toMatchObject({ descripcion: "Insumo EQUIPO", precioHerramienta: 1000, factorDesgaste: 0.02 });
  });

  it("los subcontratos van a su propia lista; sin subcontratos el campo queda indefinido", () => {
    const con = apuRealToAPUDetallado(apuReal([detalle("SUBCONTRATO", { rendimiento: 3, factorAjuste: 1 })]));
    expect(con.subcontratos).toEqual([
      expect.objectContaining({ descripcion: "Insumo SUBCONTRATO", unidad: "un", cantidad: 3, precioUnitario: 1000 }),
    ]);
    const sin = apuRealToAPUDetallado(apuReal([detalle("MATERIAL")]));
    expect(sin.subcontratos).toBeUndefined();
  });

  it("copia código, descripción y unidad, con cantidad 1; una categoría desconocida se descarta sin romper", () => {
    const apu = apuRealToAPUDetallado(apuReal([detalle("OTRA_COSA"), detalle("MATERIAL")]));
    expect(apu).toMatchObject({ codigo: "A-1", descripcion: "APU real", unidad: "m2", cantidad: 1 });
    expect(apu.materiales).toHaveLength(1);
    expect(apu.manoObra).toHaveLength(0);
  });

  it("un APU sin detalles produce un APU vacío (sin NaN)", () => {
    const apu = apuRealToAPUDetallado(apuReal([]));
    expect([apu.materiales, apu.manoObra, apu.herramientas]).toEqual([[], [], []]);
  });
});

describe("búsqueda en el catálogo", () => {
  it("sin texto devuelve las primeras 20 de la biblioteca 2026", () => {
    expect(buscarAPUSeed("")).toEqual(APUS_BIBLIOTECA_2026.slice(0, 20));
    expect(buscarAPUSeed("   ")).toEqual(APUS_BIBLIOTECA_2026.slice(0, 20));
  });

  it("no distingue tildes ni mayúsculas y entrega como máximo 40 resultados", () => {
    expect(buscarAPUSeed("excavacion")).toEqual(buscarAPUSeed("EXCAVACIÓN"));
    const amplia = buscarAPUSeed("a");
    expect(amplia.length).toBe(40);
  });

  it("cada resultado coincide con el texto por descripción, código, capítulo o subcapítulo", () => {
    const q = "hormig";
    const r = buscarAPUSeed(q);
    expect(r.length).toBeGreaterThan(0);
    const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    for (const a of r) {
      const texto = [a.descripcion, a.codigo, a.capitulo, a.subcapitulo ?? ""].map(norm).join("|");
      expect(texto).toContain(q.toUpperCase());
    }
  });

  it("los resultados de la biblioteca 2026 (precios más nuevos) van antes que los de Ñuñoa 2024", () => {
    const r = buscarAPUSeed("a");
    const es2026 = r.map((x) => APUS_BIBLIOTECA_2026.includes(x));
    const primeraDe2024 = es2026.indexOf(false);
    if (primeraDe2024 !== -1) expect(es2026.slice(primeraDe2024).some(Boolean)).toBe(false);
    expect(es2026[0]).toBe(true);
  });

  it("un texto que no existe no devuelve nada", () => {
    expect(buscarAPUSeed("zzzz-no-existe-qqqq")).toEqual([]);
  });

  it("getCapitulosDisponibles lista cada capítulo una sola vez y cubre ambas bibliotecas", () => {
    const caps = getCapitulosDisponibles();
    expect(new Set(caps).size).toBe(caps.length);
    for (const a of [...APUS_NUÑOA_2024, ...APUS_BIBLIOTECA_2026]) expect(caps).toContain(a.capitulo);
  });

  it("getAPUsPorCapitulo filtra por capítulo sin importar tildes ni mayúsculas", () => {
    const cap = getCapitulosDisponibles()[0];
    const r = getAPUsPorCapitulo(cap.toLowerCase());
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((a) => a.capitulo === cap || a.capitulo.toLowerCase().includes(cap.toLowerCase()))).toBe(true);
    expect(getAPUsPorCapitulo("capitulo-que-no-existe")).toEqual([]);
  });

  it("buscarRecursoCatalogo respeta el tipo pedido y tope de 20", () => {
    const todos = buscarRecursoCatalogo("");
    expect(todos.length).toBeLessThanOrEqual(20);
    const mats = buscarRecursoCatalogo("", "MAT");
    expect(mats.length).toBeGreaterThan(0);
    expect(mats.every((r) => r.tipo === "MAT")).toBe(true);
    const algunMO = CATALOGO_RECURSOS.find((r) => r.tipo === "MO");
    if (algunMO) {
      const hallados = buscarRecursoCatalogo(algunMO.codigo, "MAT");
      expect(hallados.some((r) => r.codigo === algunMO.codigo)).toBe(false); // otro tipo: no aparece
    }
  });

  it("precioPorDescripcionSC devuelve el precio neto de la primera coincidencia, o null", () => {
    const base = PRECIOS_SC_MO_AGO2024[0];
    expect(precioPorDescripcionSC(base.descripcion.toUpperCase())).toBe(base.precio_neto_clp);
    expect(precioPorDescripcionSC("partida inexistente 12345")).toBeNull();
  });

  // `precioPorDescripcionSC("")` (o solo espacios) devolvía el precio de la PRIMERA
  // fila de la tabla porque todo texto «incluye» la cadena vacía: una partida sin
  // nombre quedaba valorizada con un precio ajeno en vez de null.
  it("una descripción vacía no coincide con ninguna fila", () => {
    expect(precioPorDescripcionSC("")).toBeNull();
    expect(precioPorDescripcionSC("   ")).toBeNull();
  });
});

describe("integridad del catálogo unificado", () => {
  it("combina Ñuñoa 2024 y la biblioteca 2026 completas", () => {
    expect(CATALOGO_APU_UNIFICADO).toHaveLength(APUS_NUÑOA_2024.length + APUS_BIBLIOTECA_2026.length);
  });

  it("todas las partidas tienen precio positivo y al menos un recurso", () => {
    for (const a of CATALOGO_APU_UNIFICADO) {
      expect(a.precio_unitario_clp, a.codigo).toBeGreaterThan(0);
      expect(a.recursos.length, a.codigo).toBeGreaterThan(0);
    }
  });

  // DECISIÓN PENDIENTE (no es un error de código: arreglarlo obliga a decidir
  // sobre los datos, por eso sigue en `it.skip`). Hay 33 códigos que existen en
  // las dos bibliotecas con partidas DISTINTAS (p. ej. «1.1.1» = «Excavación de
  // Pilas» en Ñuñoa 2024 y «Emplantillado hormigón pobre H10» en la biblioteca
  // 2026, con precios distintos). `CatalogoPicker` usa `key={seed.codigo}` para
  // listar los resultados (claves repetidas) y `seedToPartidaAPU` arma
  // `capítulo.código`, así que dos partidas diferentes pueden terminar con el
  // mismo código de partida en un presupuesto. Falta decidir qué biblioteca
  // conserva el código, si se renumera una de ellas o si se hace único el
  // identificador que usan la lista y el presupuesto (biblioteca + código).
  // Los 33 códigos, con la descripción de cada biblioteca, están en
  // `reporte-catalogo-codigos.md` (raíz del repo). Al decidir: quitar el `it.skip`.
  it.skip("el código de partida es único en todo el catálogo unificado", () => {
    const codigos = CATALOGO_APU_UNIFICADO.map((a) => a.codigo);
    const repetidos = codigos.filter((c, i) => codigos.indexOf(c) !== i);
    expect(repetidos).toEqual([]);
  });
});

describe("obtenerApuRealConDetalle", () => {
  const respuesta = (ok: boolean, cuerpo: unknown) =>
    vi.fn().mockResolvedValue({ ok, json: async () => cuerpo }) as unknown as typeof fetch;

  it("pide el detalle del APU con el token y devuelve el APU con sus recursos", async () => {
    const f = respuesta(true, { id: "a1", detalles: [{ id: "d1" }] });
    const apu = await obtenerApuRealConDetalle("a/1", "tok", f);
    expect(apu.detalles).toHaveLength(1);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/api/apus/a%2F1");
    expect((init as RequestInit).headers).toEqual({ Authorization: "Bearer tok" });
  });

  it("falla con mensaje claro si el servidor responde error", async () => {
    await expect(obtenerApuRealConDetalle("a1", "tok", respuesta(false, {}))).rejects.toThrow(
      "No se pudo cargar el detalle del APU.",
    );
  });

  it("falla si el APU llega sin detalle (evita partidas en 0)", async () => {
    await expect(
      obtenerApuRealConDetalle("a1", "tok", respuesta(true, { id: "a1" })),
    ).rejects.toThrow("sin su detalle");
  });
});
