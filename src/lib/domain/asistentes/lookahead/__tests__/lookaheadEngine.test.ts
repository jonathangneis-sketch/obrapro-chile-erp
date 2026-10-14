import { describe, expect, it } from "vitest";
import { calcularLookahead, normalizarSemanas, restriccionesAbiertas } from "../lookaheadEngine";
import type {
  ActividadEntrada,
  ConsultaEntrada,
  EntradaLookahead,
  PermisoEntrada,
  RequerimientoEntrada,
  TarjetaEntrada,
} from "../tipos";

// hoy = miércoles 14-oct-2026 → semana ISO 2026-W42
// Ventana de 4 semanas: 12-oct … 08-nov
//   S1 12-18 oct · S2 19-25 oct · S3 26-oct a 01-nov · S4 02-08 nov
const HOY = "2026-10-14";

function act(id: string, inicio: string | null, fin: string | null, extra: Partial<ActividadEntrada> = {}): ActividadEntrada {
  return {
    id,
    nombre: `Actividad ${id}`,
    inicio,
    fin,
    avance: 0,
    predecesoras: [],
    partidaId: null,
    responsable: null,
    ...extra,
  };
}

function calc(actividades: ActividadEntrada[], extra: Partial<EntradaLookahead> = {}) {
  return calcularLookahead({ hoy: HOY, actividades, ...extra });
}

function una(actividades: ActividadEntrada[], id: string, extra: Partial<EntradaLookahead> = {}) {
  const r = calc(actividades, extra);
  const a = r.actividades.find((x) => x.id === id);
  if (!a) throw new Error(`Actividad ${id} no está en el resultado`);
  return { r, a };
}

const req = (p: Partial<RequerimientoEntrada> & Pick<RequerimientoEntrada, "partidaId" | "estado">): RequerimientoEntrada => ({
  id: `oc:${p.numero ?? "1"}:${p.partidaId}`,
  origen: "orden_compra",
  numero: "OC-1",
  descripcion: "Cemento",
  fechaComprometida: null,
  responsable: "Proveedor X",
  ...p,
});

const consulta = (p: Partial<ConsultaEntrada> = {}): ConsultaEntrada => ({
  id: "c1",
  numero: "7",
  titulo: "Detalle de losa",
  abierta: true,
  fechaEmision: "2026-10-01",
  fechaRespuestaEsperada: null,
  responsable: null,
  actividadIds: [],
  partidaIds: [],
  ...p,
});

const tarjeta = (p: Partial<TarjetaEntrada> = {}): TarjetaEntrada => ({
  id: "t1",
  actividadId: "A",
  cuadrilla: "Cuadrilla 1",
  estado: "POR_HACER",
  restricciones: [],
  responsable: null,
  ...p,
});

const permiso = (p: Partial<PermisoEntrada> = {}): PermisoEntrada => ({
  id: "expediente-dom",
  nombre: "Permiso de Edificación",
  estado: "pendiente",
  estadoDetalle: "En revisión",
  habilitante: true,
  aplicaA: "obra",
  fechaReferencia: "2026-11-30",
  responsable: "DOM Providencia",
  ...p,
});

describe("normalizarSemanas", () => {
  it("usa 4 por defecto y acota a 3–6", () => {
    expect(normalizarSemanas(undefined)).toBe(4);
    expect(normalizarSemanas(NaN)).toBe(4);
    expect(normalizarSemanas("abc")).toBe(4);
    expect(normalizarSemanas(1)).toBe(3);
    expect(normalizarSemanas(10)).toBe(6);
    expect(normalizarSemanas(5.9)).toBe(5);
    expect(normalizarSemanas("5")).toBe(5);
  });
});

describe("ventana de N semanas ISO", () => {
  it("por defecto son 4 semanas desde el lunes de la semana de hoy", () => {
    const r = calc([]);
    expect(r.semanasSolicitadas).toBe(4);
    expect(r.ventana).toEqual({ desde: "2026-10-12", hasta: "2026-11-08" });
    expect(r.semanas.map((s) => s.etiqueta)).toEqual(["2026-W42", "2026-W43", "2026-W44", "2026-W45"]);
    expect(r.semanas.map((s) => s.indice)).toEqual([1, 2, 3, 4]);
    expect(r.semanas[0]).toMatchObject({ lunes: "2026-10-12", domingo: "2026-10-18" });
  });

  it.each([3, 5, 6])("acepta %i semanas", (n) => {
    const r = calc([], { semanas: n });
    expect(r.semanas).toHaveLength(n);
    expect(r.ventana.hasta).toBe(r.semanas[n - 1].domingo);
  });

  it("acota valores fuera de rango", () => {
    expect(calc([], { semanas: 2 }).semanas).toHaveLength(3);
    expect(calc([], { semanas: 99 }).semanas).toHaveLength(6);
  });

  it("hoy lunes o domingo caen en la misma semana ISO que corresponde", () => {
    expect(calcularLookahead({ hoy: "2026-10-12", actividades: [] }).ventana.desde).toBe("2026-10-12");
    expect(calcularLookahead({ hoy: "2026-10-18", actividades: [] }).ventana.desde).toBe("2026-10-12");
    expect(calcularLookahead({ hoy: "2026-10-19", actividades: [] }).ventana.desde).toBe("2026-10-19");
  });

  it("cruza fin de año con la numeración ISO", () => {
    const r = calcularLookahead({ hoy: "2026-12-28", actividades: [], semanas: 3 });
    expect(r.semanas.map((s) => s.etiqueta)).toEqual(["2026-W53", "2027-W01", "2027-W02"]);
  });

  it("rechaza un «hoy» inválido", () => {
    expect(() => calcularLookahead({ hoy: "2026-02-30", actividades: [] })).toThrow(RangeError);
    expect(() => calcularLookahead({ hoy: "", actividades: [] })).toThrow(RangeError);
  });
});

describe("ubicación de actividades en la ventana", () => {
  it("una actividad ubica su semana y cuenta inicio/término", () => {
    const { a, r } = una([act("A", "2026-10-13", "2026-10-15")], "A");
    expect(a.semanas).toEqual([1]);
    expect(r.semanas[0].actividades).toEqual([{ id: "A", inicia: true, termina: true }]);
    expect(r.semanas[1].actividades).toEqual([]);
  });

  it("una actividad que cruza varias semanas aparece en cada una", () => {
    const { a, r } = una([act("A", "2026-10-15", "2026-10-28")], "A");
    expect(a.semanas).toEqual([1, 2, 3]);
    expect(r.semanas[0].actividades[0]).toMatchObject({ inicia: true, termina: false });
    expect(r.semanas[1].actividades[0]).toMatchObject({ inicia: false, termina: false });
    expect(r.semanas[2].actividades[0]).toMatchObject({ inicia: false, termina: true });
  });

  it("actividad que empezó antes de la ventana y termina dentro: sigue en curso", () => {
    const { a } = una([act("A", "2026-09-01", "2026-10-20")], "A");
    expect(a.semanas).toEqual([1, 2]);
    expect(a.atrasada).toBe(false);
  });

  it("actividad que empieza dentro y termina después de la ventana", () => {
    const { a } = una([act("A", "2026-11-05", "2026-12-20")], "A");
    expect(a.semanas).toEqual([4]);
  });

  it("actividad que cubre toda la ventana toca todas las semanas", () => {
    const { a } = una([act("A", "2026-09-01", "2026-12-20")], "A");
    expect(a.semanas).toEqual([1, 2, 3, 4]);
  });

  it("bordes de la ventana: inicio = domingo final incluido, un día después excluido", () => {
    const r = calc([act("D", "2026-11-08", "2026-11-09"), act("E", "2026-11-09", "2026-11-12")]);
    expect(r.actividades.map((x) => x.id)).toEqual(["D"]);
    expect(r.resumen.fueraDeVentana).toBe(1);
  });

  it("término = lunes inicial de la ventana: todavía dentro; un día antes: atrasada", () => {
    const r = calc([act("D", "2026-10-01", "2026-10-12"), act("E", "2026-10-01", "2026-10-11")]);
    const d = r.actividades.find((x) => x.id === "D")!;
    const e = r.actividades.find((x) => x.id === "E")!;
    expect(d.semanas).toEqual([1]);
    expect(d.atrasada).toBe(false);
    expect(e.semanas).toEqual([]);
    expect(e.atrasada).toBe(true);
  });

  it("actividades terminadas (100 %) no se listan y se cuentan aparte", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-15", { avance: 100 }), act("B", "2026-10-13", "2026-10-15")]);
    expect(r.actividades.map((x) => x.id)).toEqual(["B"]);
    expect(r.resumen.completadasOmitidas).toBe(1);
  });

  it("futuras más allá de la ventana quedan fuera y se cuentan", () => {
    const r = calc([act("A", "2027-01-10", "2027-01-20")]);
    expect(r.actividades).toEqual([]);
    expect(r.resumen.fueraDeVentana).toBe(1);
  });

  it("actividad atrasada: término anterior a hoy y sin terminar → días de atraso calculados en código", () => {
    const { a } = una([act("A", "2026-09-20", "2026-10-04", { avance: 60 })], "A");
    expect(a.atrasada).toBe(true);
    expect(a.diasAtrasoFin).toBe(10);
    expect(a.semanas).toEqual([]);
  });

  it("dentro de la ventana pero con término pasado respecto de hoy también informa días de atraso", () => {
    const { a } = una([act("A", "2026-10-12", "2026-10-13", { avance: 40 })], "A");
    expect(a.atrasada).toBe(false);
    expect(a.diasAtrasoFin).toBe(1);
    expect(a.semanas).toEqual([1]);
  });

  it("inicioVencido: inicio pasado y sin avance", () => {
    expect(una([act("A", "2026-10-13", "2026-10-20", { avance: 0 })], "A").a.inicioVencido).toBe(true);
    expect(una([act("A", "2026-10-13", "2026-10-20", { avance: 10 })], "A").a.inicioVencido).toBe(false);
    expect(una([act("A", "2026-10-14", "2026-10-20", { avance: 0 })], "A").a.inicioVencido).toBe(false);
  });

  it("orden estable: por inicio, luego nombre", () => {
    const r = calc([act("B", "2026-10-20", "2026-10-21"), act("C", "2026-10-13", "2026-10-14"), act("A", "2026-10-13", "2026-10-14")]);
    expect(r.actividades.map((x) => x.id)).toEqual(["A", "C", "B"]);
  });
});

describe("datos faltantes del cronograma (nunca se inventan fechas)", () => {
  it("sin inicio: va a sinFecha, sin semana, con restricción «dato faltante» explícita", () => {
    const { a, r } = una([act("A", null, null)], "A");
    expect(a.sinFecha).toBe(true);
    expect(a.semanas).toEqual([]);
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones.map((x) => x.tipo)).toEqual(["dato_faltante"]);
    expect(a.restricciones[0].descripcion).toMatch(/fecha de inicio/i);
    expect(r.resumen.sinFecha).toBe(1);
    expect(r.semanas.every((s) => s.actividades.length === 0)).toBe(true);
  });

  it("con inicio pero sin término: se ubica por el inicio y avisa", () => {
    const { a } = una([act("A", "2026-10-20", null)], "A");
    expect(a.semanas).toEqual([2]);
    expect(a.fin).toBeNull();
    expect(a.restricciones[0]).toMatchObject({ tipo: "dato_faltante", bloqueante: false });
    expect(a.restricciones[0].descripcion).toMatch(/término/i);
  });

  it("inicio pasado y sin término no se puede ubicar: sinFecha", () => {
    const { a } = una([act("A", "2026-09-01", null)], "A");
    expect(a.sinFecha).toBe(true);
    expect(a.semanas).toEqual([]);
  });

  it("fechas incoherentes (término < inicio): descarta el término y lo declara", () => {
    const { a } = una([act("A", "2026-10-20", "2026-10-10")], "A");
    expect(a.fin).toBeNull();
    expect(a.restricciones.some((x) => x.tipo === "dato_faltante" && /anterior al inicio/.test(x.descripcion))).toBe(true);
  });

  it("fechas inválidas se tratan como ausentes y se declaran", () => {
    const { a } = una([act("A", "2026-13-40", "texto")], "A");
    expect(a.sinFecha).toBe(true);
    expect(a.restricciones.filter((x) => x.tipo === "dato_faltante").length).toBeGreaterThanOrEqual(2);
  });

  it("avance fuera de rango o ausente se acota o queda nulo", () => {
    expect(una([act("A", "2026-10-13", "2026-10-15", { avance: -5 })], "A").a.avance).toBe(0);
    expect(una([act("A", "2026-10-13", "2026-10-15", { avance: null })], "A").a.avance).toBeNull();
    // 250 % se acota a 100 → completa → no se lista
    expect(calc([act("A", "2026-10-13", "2026-10-15", { avance: 250 })]).actividades).toEqual([]);
  });

  it("identificadores repetidos o vacíos se ignoran con advertencia", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-15"), act("A", "2026-10-20", "2026-10-22"), act("", "2026-10-13", "2026-10-15")]);
    expect(r.actividades).toHaveLength(1);
    expect(r.actividades[0].inicio).toBe("2026-10-13");
    expect(r.advertencias.join(" ")).toMatch(/repite/);
    expect(r.advertencias.join(" ")).toMatch(/sin identificador/);
  });

  it("cronograma vacío: advierte y no hay nada que evaluar", () => {
    const r = calc([]);
    expect(r.actividades).toEqual([]);
    expect(r.advertencias.join(" ")).toMatch(/No hay actividades/);
    expect(r.cobertura.find((c) => c.fuente === "cronograma")).toMatchObject({ conDatos: false });
  });
});

describe("predecesoras", () => {
  it("predecesora terminada → cumplida, actividad lista", () => {
    const { a } = una([act("P", "2026-09-01", "2026-09-30", { avance: 100 }), act("A", "2026-10-13", "2026-10-15", { predecesoras: ["P"] })], "A");
    expect(a.estado).toBe("lista");
    expect(a.cumplidas).toEqual([{ tipo: "predecesora", descripcion: "Predecesora «Actividad P» terminada." }]);
  });

  it("predecesora que termina antes del inicio → con restricción, a tiempo, con fecha de liberación = término + 1", () => {
    const { a } = una(
      [act("P", "2026-10-13", "2026-10-16", { responsable: "Ana" }), act("A", "2026-10-19", "2026-10-22", { predecesoras: ["P"] })],
      "A",
    );
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0]).toMatchObject({
      tipo: "predecesora",
      fechaLiberacion: "2026-10-17",
      enRiesgo: false,
      responsable: "Ana",
      bloqueante: true,
    });
  });

  it("predecesora que termina el mismo día del inicio → no llega a tiempo → bloqueada", () => {
    const { a } = una([act("P", "2026-10-13", "2026-10-19"), act("A", "2026-10-19", "2026-10-22", { predecesoras: ["P"] })], "A");
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0].fechaLiberacion).toBe("2026-10-20");
    expect(a.restricciones[0].enRiesgo).toBe(true);
  });

  it("predecesora vencida (debía terminar y no terminó) → sin fecha vigente, queda la vencida", () => {
    const { a } = una(
      [act("P", "2026-10-01", "2026-10-10", { avance: 80 }), act("A", "2026-10-19", "2026-10-22", { predecesoras: ["P"] })],
      "A",
    );
    const r = a.restricciones[0];
    expect(a.estado).toBe("bloqueada");
    expect(r.fechaLiberacion).toBeNull();
    expect(r.fechaVencida).toBe("2026-10-10");
    expect(r.descripcion).toMatch(/80 %/);
  });

  it("predecesora sin fecha de término → bloqueada (no se inventa)", () => {
    const { a } = una([act("P", "2026-10-13", null), act("A", "2026-10-19", "2026-10-22", { predecesoras: ["P"] })], "A");
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones.find((x) => x.tipo === "predecesora")!.fechaLiberacion).toBeNull();
  });

  it("predecesora inexistente → dato faltante no bloqueante", () => {
    const { a } = una([act("A", "2026-10-19", "2026-10-22", { predecesoras: ["FANTASMA"] })], "A");
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0]).toMatchObject({ tipo: "dato_faltante", bloqueante: false });
    expect(a.restricciones[0].descripcion).toContain("FANTASMA");
  });

  it("predecesoras duplicadas se cuentan una vez", () => {
    const { a } = una(
      [act("P", "2026-10-13", "2026-10-16"), act("A", "2026-10-19", "2026-10-22", { predecesoras: ["P", "P", "P"] })],
      "A",
    );
    expect(a.restricciones.filter((x) => x.tipo === "predecesora")).toHaveLength(1);
  });

  it("cascada: si la predecesora está bloqueada, la sucesora no tiene fecha confiable", () => {
    const r = calc(
      [
        act("X", "2026-10-13", "2026-10-14", { predecesoras: ["NO"] }), // dato faltante, no bloquea
        act("P", "2026-10-14", "2026-10-16", { partidaId: "p1" }),
        act("A", "2026-10-19", "2026-10-21", { predecesoras: ["P"] }),
        act("B", "2026-10-22", "2026-10-23", { predecesoras: ["A"] }),
      ],
      { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] },
    );
    const get = (id: string) => r.actividades.find((x) => x.id === id)!;
    expect(get("P").estado).toBe("bloqueada");
    expect(get("A").estado).toBe("bloqueada");
    expect(get("A").restricciones[0].descripcion).toMatch(/bloqueada/);
    expect(get("A").restricciones[0].fechaLiberacion).toBeNull();
    expect(get("B").estado).toBe("bloqueada");
    expect(get("X").estado).toBe("con_restriccion");
  });

  it("dependencia circular A↔B: ambas bloqueadas y lo dicen; el resto no se contamina", () => {
    const r = calc([
      act("A", "2026-10-13", "2026-10-15", { predecesoras: ["B"] }),
      act("B", "2026-10-13", "2026-10-15", { predecesoras: ["A"] }),
      act("C", "2026-10-13", "2026-10-15"),
    ]);
    const get = (id: string) => r.actividades.find((x) => x.id === id)!;
    expect(get("A").estado).toBe("bloqueada");
    expect(get("B").estado).toBe("bloqueada");
    expect(get("A").restricciones[0].descripcion).toMatch(/circular/i);
    expect(get("C").estado).toBe("lista");
  });

  it("autorreferencia: es un ciclo", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-15", { predecesoras: ["A"] })], "A");
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0].descripcion).toMatch(/circular/i);
  });

  it("sucesora de un ciclo queda bloqueada con motivo claro", () => {
    const r = calc([
      act("A", "2026-10-13", "2026-10-15", { predecesoras: ["B"] }),
      act("B", "2026-10-13", "2026-10-15", { predecesoras: ["A"] }),
      act("D", "2026-10-20", "2026-10-22", { predecesoras: ["A"] }),
    ]);
    const d = r.actividades.find((x) => x.id === "D")!;
    expect(d.estado).toBe("bloqueada");
    expect(d.restricciones[0].descripcion).toMatch(/dependencia circular/i);
  });

  it("ciclo de tres actividades y una cadena larga que no es ciclo", () => {
    const r = calc([
      act("A", "2026-10-13", "2026-10-14", { predecesoras: ["C"] }),
      act("B", "2026-10-13", "2026-10-14", { predecesoras: ["A"] }),
      act("C", "2026-10-13", "2026-10-14", { predecesoras: ["B"] }),
      act("L1", "2026-10-26", "2026-10-27"),
      act("L2", "2026-10-28", "2026-10-29", { predecesoras: ["L1"] }),
    ]);
    const get = (id: string) => r.actividades.find((x) => x.id === id)!;
    expect(["A", "B", "C"].every((id) => get(id).estado === "bloqueada")).toBe(true);
    expect(get("L2").estado).toBe("con_restriccion");
  });

  it("una cadena de 5000 actividades no desborda la pila", () => {
    const n = 5000;
    const lista: ActividadEntrada[] = [];
    for (let i = 0; i < n; i++) {
      lista.push(act(`T${i}`, "2026-10-13", "2026-10-14", { predecesoras: i === 0 ? [] : [`T${i - 1}`] }));
    }
    const r = calc(lista);
    expect(r.actividades).toHaveLength(n);
  });

  it("un ciclo grande de 3000 nodos tampoco desborda la pila", () => {
    const n = 3000;
    const lista: ActividadEntrada[] = [];
    for (let i = 0; i < n; i++) lista.push(act(`T${i}`, "2026-10-13", "2026-10-14", { predecesoras: [`T${(i + 1) % n}`] }));
    const r = calc(lista);
    expect(r.resumen.bloqueada).toBe(n);
  });
});

describe("requerimientos (compras)", () => {
  const A = (extra: Partial<ActividadEntrada> = {}) => act("A", "2026-10-20", "2026-10-23", { partidaId: "p1", ...extra });

  it("material recibido → cumplida; la actividad queda lista", () => {
    const { a } = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "recibido" })] });
    expect(a.estado).toBe("lista");
    expect(a.cumplidas[0]).toMatchObject({ tipo: "material" });
  });

  it("OC en camino con entrega antes del inicio → con restricción a tiempo; responsable = proveedor", () => {
    const { a } = una([A()], "A", {
      requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-18", responsable: "Proveedor Acme" })],
    });
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0]).toMatchObject({ tipo: "material", fechaLiberacion: "2026-10-18", enRiesgo: false, responsable: "Proveedor Acme" });
  });

  it("entrega el mismo día del inicio alcanza; un día después no", () => {
    const ok = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-20" })] }).a;
    const tarde = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-21" })] }).a;
    expect(ok.estado).toBe("con_restriccion");
    expect(tarde.estado).toBe("bloqueada");
    expect(tarde.restricciones[0].enRiesgo).toBe(true);
  });

  it("OC en camino sin fecha de entrega → bloqueada y lo dice", () => {
    const { a } = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: null })] });
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0].fechaLiberacion).toBeNull();
    expect(a.restricciones[0].detalle).toMatch(/no tiene fecha de entrega/);
  });

  it("entrega comprometida que ya venció sin recibirse → no es compromiso vigente", () => {
    const { a } = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-10" })] });
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0]).toMatchObject({ fechaLiberacion: null, fechaVencida: "2026-10-10" });
  });

  it("entrega comprometida para hoy sigue vigente", () => {
    const { a } = una([act("A", "2026-10-14", "2026-10-16", { partidaId: "p1" })], "A", {
      requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: HOY })],
    });
    expect(a.restricciones[0]).toMatchObject({ fechaLiberacion: HOY, fechaVencida: null, enRiesgo: false });
  });

  it("actividad ya iniciada: la fecha de necesidad es hoy, no su inicio planificado", () => {
    const iniciada = act("A", "2026-10-01", "2026-10-30", { partidaId: "p1", avance: 20 });
    const { a } = una([iniciada], "A", { requerimientos: [req({ partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-20" })] });
    expect(a.estado).toBe("bloqueada"); // llega el 20, pero se necesita desde hoy (14)
  });

  it("OC sin aprobar y solicitud sin OC → bloqueadas, sin fecha", () => {
    const sinAprobar = una([A()], "A", { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] }).a;
    const sinOrden = una([A()], "A", {
      requerimientos: [req({ partidaId: "p1", origen: "solicitud", numero: "SM-1", estado: "sin_orden", fechaNecesidad: "2026-10-19", responsable: "Compras" })],
    }).a;
    expect(sinAprobar.estado).toBe("bloqueada");
    expect(sinOrden.estado).toBe("bloqueada");
    expect(sinOrden.restricciones[0].descripcion).toMatch(/sin orden de compra/);
    expect(sinOrden.restricciones[0].detalle).toMatch(/19-10-2026/);
  });

  it("varios requerimientos: cada uno es su propia restricción; basta uno tardío para bloquear", () => {
    const { a } = una([A()], "A", {
      requerimientos: [
        req({ id: "r1", partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-16" }),
        req({ id: "r2", partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-25" }),
        req({ id: "r3", partidaId: "p1", estado: "recibido" }),
      ],
    });
    expect(a.restricciones).toHaveLength(2);
    expect(a.cumplidas).toHaveLength(1);
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0].fechaLiberacion).toBe("2026-10-25"); // la que bloquea va primero
  });

  it("requerimiento de otra partida no afecta", () => {
    const { a } = una([A()], "A", { requerimientos: [req({ partidaId: "otra", estado: "por_aprobar" })] });
    expect(a.estado).toBe("lista");
  });

  it("sin partida vinculada: no cruza compras y lo avisa (sin cambiar el estado)", () => {
    const { a } = una([act("A", "2026-10-20", "2026-10-23")], "A", { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] });
    expect(a.estado).toBe("lista");
    expect(a.avisos.join(" ")).toMatch(/partida/i);
    expect(a.fuentesSinCruce).toContain("requerimientos");
  });

  it("sin ningún requerimiento en la obra: la fuente figura sin datos", () => {
    const { a, r } = una([A()], "A");
    expect(a.fuentesSinCruce).toContain("requerimientos");
    expect(r.cobertura.find((c) => c.fuente === "requerimientos")!.conDatos).toBe(false);
  });
});

describe("planos / RDI", () => {
  const A = act("A", "2026-10-20", "2026-10-23", { partidaId: "p1" });

  it("RDI abierta vinculada a la actividad → restricción de diseño bloqueante", () => {
    const { a } = una([A], "A", { consultas: [consulta({ actividadIds: ["A"], responsable: "Arquitecto" })] });
    expect(a.estado).toBe("bloqueada");
    expect(a.restricciones[0]).toMatchObject({ tipo: "diseno_rfi", responsable: "Arquitecto", fechaLiberacion: null });
  });

  it("vinculada por partida; con respuesta esperada antes del inicio queda a tiempo", () => {
    const { a } = una([A], "A", { consultas: [consulta({ partidaIds: ["p1"], fechaRespuestaEsperada: "2026-10-19" })] });
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0]).toMatchObject({ fechaLiberacion: "2026-10-19", enRiesgo: false });
  });

  it("respuesta esperada ya vencida → en riesgo", () => {
    const { a } = una([A], "A", { consultas: [consulta({ actividadIds: ["A"], fechaRespuestaEsperada: "2026-10-05" })] });
    expect(a.restricciones[0]).toMatchObject({ fechaLiberacion: null, fechaVencida: "2026-10-05", enRiesgo: true });
  });

  it("RDI cerrada → cumplida", () => {
    const { a } = una([A], "A", { consultas: [consulta({ actividadIds: ["A"], abierta: false })] });
    expect(a.estado).toBe("lista");
    expect(a.cumplidas[0].tipo).toBe("diseno_rfi");
  });

  it("RDI abierta sin vínculo: no se asigna por adivinación; va a pendientes de obra y se marca falta de cruce", () => {
    const { a, r } = una([A], "A", { consultas: [consulta({ fechaEmision: "2026-10-04" })] });
    expect(a.estado).toBe("lista");
    expect(a.fuentesSinCruce).toContain("planos_rfi");
    expect(r.pendientesDeObra).toHaveLength(1);
    expect(r.pendientesDeObra[0]).toMatchObject({ fuente: "planos_rfi" });
    expect(r.pendientesDeObra[0].detalle).toMatch(/10 días/);
  });

  it("sin RDI en la obra: fuente sin datos", () => {
    const { a } = una([A], "A");
    expect(a.fuentesSinCruce).toContain("planos_rfi");
  });

  it("todas las RDI vinculadas y cerradas: la fuente cruza completa", () => {
    const { a } = una([A], "A", { consultas: [consulta({ actividadIds: ["A"], abierta: false })] });
    expect(a.fuentesSinCruce).not.toContain("planos_rfi");
  });
});

describe("cuadrillas (plan semanal)", () => {
  it("restricciones escritas en la tarjeta pasan como «otro»; bloqueante si la tarjeta está BLOQUEADA", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", {
      tarjetas: [tarjeta({ estado: "BLOQUEADA", restricciones: ["Falta VB ITO", "  "], responsable: "Juan" })],
    });
    expect(a.restricciones).toHaveLength(1);
    expect(a.restricciones[0]).toMatchObject({ tipo: "otro", descripcion: "Falta VB ITO", bloqueante: true, responsable: "Juan", fuente: "cuadrillas" });
    expect(a.estado).toBe("bloqueada");
  });

  it("tarjeta no bloqueada con restricciones: no bloqueante → con restricción", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { tarjetas: [tarjeta({ restricciones: ["Material retrasado"] })] });
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0].bloqueante).toBe(false);
    expect(a.restricciones[0].responsable).toBe("Cuadrilla 1");
  });

  it("tarjeta BLOQUEADA sin motivo registrado se declara", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { tarjetas: [tarjeta({ estado: "BLOQUEADA" })] });
    expect(a.restricciones[0].descripcion).toMatch(/sin motivo/);
    expect(a.estado).toBe("bloqueada");
  });

  it("cuadrilla asignada → cumplida, lista", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { tarjetas: [tarjeta()] });
    expect(a.estado).toBe("lista");
    expect(a.cumplidas.some((c) => c.tipo === "mano_obra" && c.descripcion.includes("Cuadrilla 1"))).toBe(true);
  });

  it("«Sin cuadrilla» no cuenta como cuadrilla asignada", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { tarjetas: [tarjeta({ cuadrilla: "Sin cuadrilla" })] });
    expect(a.restricciones.some((r) => r.tipo === "mano_obra")).toBe(true);
  });

  it("actividad de las próximas 2 semanas sin tarjeta, con plan semanal poblado → restricción de mano de obra (no bloqueante)", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16"), act("B", "2026-10-14", "2026-10-15")], {
      tarjetas: [tarjeta({ actividadId: "B" })],
    });
    const a = r.actividades.find((x) => x.id === "A")!;
    expect(a.estado).toBe("con_restriccion");
    expect(a.restricciones[0]).toMatchObject({ tipo: "mano_obra", bloqueante: false, responsable: null });
  });

  it("más allá de las semanas de cuadrilla no se exige (el plan aún no existe)", () => {
    const r = calc([act("A", "2026-11-02", "2026-11-05"), act("B", "2026-10-14", "2026-10-15")], { tarjetas: [tarjeta({ actividadId: "B" })] });
    expect(r.actividades.find((x) => x.id === "A")!.estado).toBe("lista");
  });

  it("opción semanasParaCuadrilla extiende la exigencia", () => {
    const r = calc([act("A", "2026-11-02", "2026-11-05"), act("B", "2026-10-14", "2026-10-15")], {
      tarjetas: [tarjeta({ actividadId: "B" })],
      semanasParaCuadrilla: 4,
    });
    expect(r.actividades.find((x) => x.id === "A")!.estado).toBe("con_restriccion");
  });

  it("plan semanal vacío: no se inventa falta de cuadrilla; la fuente figura sin datos", () => {
    const { a, r } = una([act("A", "2026-10-13", "2026-10-16")], "A");
    expect(a.estado).toBe("lista");
    expect(a.fuentesSinCruce).toContain("cuadrillas");
    expect(r.cobertura.find((c) => c.fuente === "cuadrillas")!.conDatos).toBe(false);
  });

  it("actividad ya iniciada no exige cuadrilla de arranque; tarjeta terminada se ignora", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-30", { avance: 30 }), act("B", "2026-10-14", "2026-10-15")], {
      tarjetas: [tarjeta({ actividadId: "B", estado: "TERMINADA", restricciones: ["vieja"] })],
    });
    expect(r.actividades.find((x) => x.id === "A")!.restricciones).toEqual([]);
    expect(r.actividades.find((x) => x.id === "B")!.restricciones.map((x) => x.tipo)).toEqual(["mano_obra"]);
  });
});

describe("permisos", () => {
  it("permiso habilitante pendiente bloquea todas las actividades de la obra; el plazo legal NO se toma como liberación", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16"), act("B", "2026-10-27", "2026-10-30")], { permisos: [permiso()] });
    for (const a of r.actividades) {
      expect(a.estado).toBe("bloqueada");
      const p = a.restricciones.find((x) => x.tipo === "permiso")!;
      expect(p).toMatchObject({ fechaLiberacion: null, responsable: "DOM Providencia" });
      expect(p.detalle).toMatch(/30-11-2026/);
    }
  });

  it("permiso aprobado → cumplida", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { permisos: [permiso({ estado: "aprobado", estadoDetalle: "Aprobado" })] });
    expect(a.estado).toBe("lista");
    expect(a.cumplidas[0]).toMatchObject({ tipo: "permiso" });
  });

  it("permiso rechazado → bloqueada y lo dice", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A", { permisos: [permiso({ estado: "rechazado" })] });
    expect(a.restricciones[0].descripcion).toMatch(/rechazado/);
  });

  it("aplica solo a las actividades indicadas", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16"), act("B", "2026-10-13", "2026-10-16")], { permisos: [permiso({ aplicaA: ["A"] })] });
    expect(r.actividades.find((x) => x.id === "A")!.estado).toBe("bloqueada");
    expect(r.actividades.find((x) => x.id === "B")!.estado).toBe("lista");
  });

  it("permiso no habilitante pendiente va a pendientes de obra, no a las actividades", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16")], { permisos: [permiso({ habilitante: false, nombre: "Recepción Final" })] });
    expect(r.actividades[0].estado).toBe("lista");
    expect(r.pendientesDeObra).toHaveLength(1);
    expect(r.pendientesDeObra[0].fuente).toBe("permisos");
  });

  it("sin expediente: fuente sin datos y se declara", () => {
    const { a } = una([act("A", "2026-10-13", "2026-10-16")], "A");
    expect(a.fuentesSinCruce).toContain("permisos");
  });
});

describe("lo que ya puedes ejecutar", () => {
  it("lista y con inicio hasta el domingo de la semana 1 (o atrasada y lista)", () => {
    const r = calc([
      act("L1", "2026-10-13", "2026-10-16"), // lista, semana 1
      act("L2", "2026-10-19", "2026-10-21"), // lista, semana 2 → aún no
      act("R1", "2026-10-13", "2026-10-16", { partidaId: "p1" }), // con restricción
      act("OLD", "2026-09-20", "2026-10-04", { avance: 50 }), // atrasada y lista
    ], { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] });
    expect(r.puedesEjecutarYa).toEqual(["OLD", "L1"]);
  });

  it("actividad sin fecha nunca figura como ejecutable", () => {
    expect(calc([act("S", null, null)]).puedesEjecutarYa).toEqual([]);
  });
});

describe("quién libera qué y resumen", () => {
  it("agrupa por responsable, ordena por la fecha más próxima y cuenta las que no llegan", () => {
    const r = calc(
      [act("A", "2026-10-20", "2026-10-22", { partidaId: "p1" }), act("B", "2026-10-20", "2026-10-22", { partidaId: "p2" }), act("C", "2026-10-20", "2026-10-22", { partidaId: "p3" })],
      {
        requerimientos: [
          req({ id: "1", partidaId: "p1", estado: "en_camino", fechaComprometida: "2026-10-19", responsable: "Proveedor Z" }),
          req({ id: "2", partidaId: "p2", estado: "en_camino", fechaComprometida: "2026-10-17", responsable: "Proveedor Y" }),
          req({ id: "3", partidaId: "p3", estado: "por_aprobar", responsable: null }),
        ],
      },
    );
    expect(r.liberaPorResponsable.map((g) => g.responsable)).toEqual(["Proveedor Y", "Proveedor Z", null]);
    expect(r.liberaPorResponsable[2]).toMatchObject({ restricciones: 1, enRiesgo: 1, proximaFecha: null });
    expect(r.resumen.restriccionesAbiertas).toBe(3);
    expect(r.resumen.restriccionesEnRiesgo).toBe(1);
    expect(r.resumen.porTipo.material).toBe(3);
  });

  it("restriccionesAbiertas() lista pares actividad+restricción", () => {
    const r = calc([act("A", null, null)]);
    expect(restriccionesAbiertas(r)).toHaveLength(1);
    expect(restriccionesAbiertas(r)[0].actividad.id).toBe("A");
  });

  it("los conteos por estado cuadran con las listas y con cada semana", () => {
    const r = calc(
      [act("A", "2026-10-13", "2026-10-28"), act("B", "2026-10-20", "2026-10-22", { partidaId: "p1" }), act("C", "2026-10-21", "2026-10-22", { predecesoras: ["Z"] })],
      { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] },
    );
    expect(r.resumen.lista + r.resumen.con_restriccion + r.resumen.bloqueada).toBe(r.actividades.length);
    expect(r.resumen).toMatchObject({ lista: 1, bloqueada: 1, con_restriccion: 1 });
    expect(r.semanas[1].conteo).toEqual({ lista: 1, con_restriccion: 1, bloqueada: 1 });
    expect(r.resumen.actividadesEnVentana).toBe(3);
  });
});

describe("seguimiento y trazabilidad", () => {
  it("adjunta el id de la tarjeta ya creada desde el lookahead", () => {
    const base = calc([act("A", "2026-10-20", "2026-10-22", { partidaId: "p1" })], { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] });
    const rid = base.actividades[0].restricciones[0].id;
    const r = calc([act("A", "2026-10-20", "2026-10-22", { partidaId: "p1" })], {
      requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })],
      seguimiento: { [rid]: "tarjeta-9" },
    });
    expect(r.actividades[0].restricciones[0].tarjetaPlanSemanalId).toBe("tarjeta-9");
  });

  it("los ids de restricción son estables entre ejecuciones", () => {
    const entrada = { actividades: [act("A", "2026-10-20", "2026-10-22", { partidaId: "p1" })], requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] };
    expect(calc(entrada.actividades, { requerimientos: entrada.requerimientos }).actividades[0].restricciones[0].id).toBe(
      calc(entrada.actividades, { requerimientos: entrada.requerimientos }).actividades[0].restricciones[0].id,
    );
  });

  it("el resultado no depende del orden de entrada", () => {
    const lista = [
      act("A", "2026-10-13", "2026-10-16"),
      act("B", "2026-10-19", "2026-10-22", { predecesoras: ["A"] }),
      act("C", "2026-10-19", "2026-10-22", { partidaId: "p1" }),
      act("D", null, null),
    ];
    const reqs = [req({ partidaId: "p1", estado: "por_aprobar" })];
    const a = calc(lista, { requerimientos: reqs });
    const b = calc([...lista].reverse(), { requerimientos: reqs });
    expect(b).toEqual(a);
  });

  it("no muta las entradas", () => {
    const lista = [act("A", "2026-10-13", "2026-10-16", { predecesoras: ["X"] })];
    const copia = JSON.parse(JSON.stringify(lista));
    calc(lista);
    expect(lista).toEqual(copia);
  });
});

describe("cobertura y advertencias", () => {
  it("usa el estado de fuente que entrega el servicio", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16")], {
      fuentes: { requerimientos: { conDatos: false, registros: 0, detalle: "No se pudo leer: permisos insuficientes" } },
    });
    expect(r.cobertura.find((c) => c.fuente === "requerimientos")).toMatchObject({ conDatos: false, detalle: "No se pudo leer: permisos insuficientes" });
  });

  it("cuando solo hay cronograma advierte que «lista» no significa verificada", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16")]);
    expect(r.advertencias.join(" ")).toMatch(/no que se hayan verificado/);
    expect(r.cobertura).toHaveLength(5);
  });

  it("si otra fuente tiene datos, esa advertencia no aparece", () => {
    const r = calc([act("A", "2026-10-13", "2026-10-16")], { tarjetas: [tarjeta()] });
    expect(r.advertencias.join(" ")).not.toMatch(/no que se hayan verificado/);
  });
});

describe("actividades más allá del alcance de la ventana", () => {
  it("una actividad futura lejana con restricciones no aparece pero sí propaga a sus sucesoras listadas", () => {
    const r = calc([
      act("FAR", "2027-03-01", "2027-03-10", { partidaId: "p1" }),
      act("A", "2026-10-20", "2026-10-22", { predecesoras: ["FAR"] }),
    ], { requerimientos: [req({ partidaId: "p1", estado: "por_aprobar" })] });
    expect(r.actividades.map((x) => x.id)).toEqual(["A"]);
    expect(r.actividades[0].estado).toBe("bloqueada");
  });
});
