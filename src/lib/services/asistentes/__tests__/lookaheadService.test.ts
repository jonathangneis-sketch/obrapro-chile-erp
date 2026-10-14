import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setClienteParaTests, type ClienteLLM, type SolicitudLLM } from "@/lib/ai/asistentes/gemini";
import {
  ErrorTransicionResumen,
  aplicarEdicionResumen,
  calcularLookaheadObra,
  crearTarjetasDesdeRestricciones,
  generarResumenIA,
  guardarSnapshot,
  hashEntradasResumen,
  idSnapshot,
  reunirEntradaLookahead,
  type EscritorPlanSemanal,
  type FuenteDatosObra,
  type RepositorioSnapshots,
  type ResumenGuardado,
  type SnapshotLookahead,
} from "../lookaheadService";
import type { TarjetaSeguimiento } from "@/lib/domain/asistentes/lookahead/tarjetas";

const AHORA = new Date("2026-10-14T15:00:00Z"); // miércoles 14-oct, W42

function fuenteVacia(extra: Partial<FuenteDatosObra> = {}): FuenteDatosObra {
  return {
    nodosProgramacion: async () => [],
    tareasCronograma: async () => [],
    partidas: async () => [],
    solicitudes: async () => [],
    ordenesCompra: async () => [],
    rdis: async () => [],
    planSemanal: async () => [],
    expedienteDom: async () => null,
    tramites: async () => [],
    ...extra,
  };
}

const nodos = [
  { tareaId: "1", partidaId: "pid-1", duracionDias: 4, inicioEstimado: { toDate: () => new Date("2026-10-13T15:00:00Z") }, predecesoras: [], avanceReal: 0 },
  { tareaId: "2", partidaId: "pid-2", duracionDias: 4, inicioEstimado: { toDate: () => new Date("2026-10-20T15:00:00Z") }, predecesoras: ["1"], avanceReal: 0 },
];
const partidas = [
  { id: "pid-1", codigo: "1.1", descripcion: "Excavación", avancePct: 0 },
  { id: "pid-2", codigo: "1.2", descripcion: "Moldaje", avancePct: 0 },
];

describe("reunirEntradaLookahead", () => {
  it("sin ningún dato: todas las fuentes figuran sin datos y no se inventa nada", async () => {
    const { entrada, origenCronograma } = await reunirEntradaLookahead(fuenteVacia(), { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" });
    expect(origenCronograma).toBe("ninguno");
    expect(entrada.actividades).toEqual([]);
    expect(Object.values(entrada.fuentes!).every((f) => f!.conDatos === false)).toBe(true);
    expect(entrada.fuentes!.cronograma!.detalle).toMatch(/No hay cronograma/);
  });

  it("usa Programación (herramientas/programacion) y resuelve nombres desde las partidas", async () => {
    const { entrada, origenCronograma } = await reunirEntradaLookahead(fuenteVacia({ nodosProgramacion: async () => nodos, partidas: async () => partidas }), { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" });
    expect(origenCronograma).toBe("programacion");
    expect(entrada.actividades.map((a) => a.nombre)).toEqual(["1.1 Excavación", "1.2 Moldaje"]);
    expect(entrada.actividades[0]).toMatchObject({ inicio: "2026-10-13", fin: "2026-10-16" });
  });

  it("cae a la colección «cronograma» si Programación está vacía", async () => {
    const { origenCronograma, entrada } = await reunirEntradaLookahead(
      fuenteVacia({ tareasCronograma: async () => [{ id: "t1", nombre: "Moldaje", fechaInicioPlanificada: "2026-10-13", fechaFinPlanificada: "2026-10-15", avanceCalculado: 0 }] }),
      { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" },
    );
    expect(origenCronograma).toBe("cronograma");
    expect(entrada.actividades[0].id).toBe("t1");
  });

  it("si existen los dos cronogramas usa Programación y lo advierte", async () => {
    const { advertencias, origenCronograma } = await reunirEntradaLookahead(
      fuenteVacia({ nodosProgramacion: async () => nodos, tareasCronograma: async () => [{ id: "t1", nombre: "x" }] }),
      { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" },
    );
    expect(origenCronograma).toBe("programacion");
    expect(advertencias.join(" ")).toMatch(/dos cronogramas/);
  });

  it("una fuente que falla no tumba el cálculo: queda sin datos y se avisa", async () => {
    const { advertencias, entrada } = await reunirEntradaLookahead(
      fuenteVacia({ nodosProgramacion: async () => nodos, ordenesCompra: async () => { throw new Error("permission-denied"); } }),
      { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" },
    );
    expect(advertencias.join(" ")).toMatch(/órdenes de compra/);
    expect(entrada.fuentes!.requerimientos!.conDatos).toBe(false);
    expect(entrada.fuentes!.requerimientos!.detalle).toMatch(/No se pudieron leer/);
    expect(entrada.actividades).toHaveLength(2);
  });

  it("distingue «hay compras pero sin partida» de «no hay compras»", async () => {
    const { entrada } = await reunirEntradaLookahead(
      fuenteVacia({ ordenesCompra: async () => [{ id: "oc1", numero: "OC-1", estado: "APROBADA", items: [{ descripcion: "x", cantidad: 1 }] }] }),
      { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" },
    );
    expect(entrada.fuentes!.requerimientos).toMatchObject({ conDatos: false });
    expect(entrada.fuentes!.requerimientos!.detalle).toMatch(/ninguna vigente tiene ítems vinculados/);
  });

  it("separa tarjetas de seguimiento (no son cuadrillas) y las deja en el mapa de seguimiento", async () => {
    const { entrada } = await reunirEntradaLookahead(
      fuenteVacia({
        planSemanal: async () => [
          { id: "t1", tareaGanttId: "1", cuadrilla: "Cuadrilla A", estado: "POR_HACER" },
          { id: "lh-x", tareaGanttId: "sin-vincular", estado: "POR_HACER", origen: { asistente: "lookahead", restriccionId: "R1" } },
        ],
      }),
      { organizationId: "org", proyectoId: "p", hoy: "2026-10-14" },
    );
    expect(entrada.tarjetas).toHaveLength(1);
    expect(entrada.seguimiento).toEqual({ R1: "lh-x" });
  });

  it("acota las semanas pedidas", async () => {
    const { entrada } = await reunirEntradaLookahead(fuenteVacia(), { organizationId: "org", proyectoId: "p", hoy: "2026-10-14", semanas: 99 });
    expect(entrada.semanas).toBe(6);
  });
});

describe("calcularLookaheadObra (extremo a extremo con fuente en memoria)", () => {
  it("cruza compras y permisos con el cronograma y usa el día de Chile", async () => {
    const fuente = fuenteVacia({
      nodosProgramacion: async () => nodos,
      partidas: async () => partidas,
      ordenesCompra: async () => [
        { id: "oc1", numero: "OC-1", estado: "APROBADA", proveedorNombre: "Acme", fechaEntregaEsperada: "2026-10-25", items: [{ partidaId: "pid-2", descripcion: "Madera", cantidad: 5 }] },
      ],
      expedienteDom: async () => ({ tipoPermiso: "PERMISO_EDIFICACION", estado: "APROBADO" }),
    });
    const { resultado } = await calcularLookaheadObra({ organizationId: "org", proyectoId: "p", semanas: 4, ahora: AHORA, fuente });
    expect(resultado.hoy).toBe("2026-10-14");
    const a2 = resultado.actividades.find((a) => a.id === "2")!;
    expect(a2.estado).toBe("bloqueada");
    expect(a2.restricciones.some((r) => r.tipo === "material" && r.fechaLiberacion === "2026-10-25")).toBe(true);
    expect(resultado.actividades.find((a) => a.id === "1")!.cumplidas.some((c) => c.tipo === "permiso")).toBe(true);
  });

  it("«hoy» se toma en America/Santiago, no en UTC", async () => {
    const { resultado } = await calcularLookaheadObra({ organizationId: "o", proyectoId: "p", ahora: new Date("2026-10-12T02:00:00Z"), fuente: fuenteVacia() });
    expect(resultado.hoy).toBe("2026-10-11");
    expect(resultado.semanas[0].etiqueta).toBe("2026-W41");
  });
});

function repoEnMemoria(): RepositorioSnapshots & { docs: Map<string, SnapshotLookahead> } {
  const docs = new Map<string, SnapshotLookahead>();
  return {
    docs,
    async leer(_p, id) {
      return docs.get(id) ?? null;
    },
    async guardar(_p, s) {
      docs.set(s.id, JSON.parse(JSON.stringify(s)));
    },
  };
}

describe("snapshots", () => {
  it("guarda el resultado con id determinístico {fecha}_{N}s", async () => {
    const { resultado } = await calcularLookaheadObra({ organizationId: "o", proyectoId: "p", semanas: 5, ahora: AHORA, fuente: fuenteVacia({ nodosProgramacion: async () => nodos, partidas: async () => partidas }) });
    const repo = repoEnMemoria();
    const s = await guardarSnapshot(repo, { proyectoId: "p", uid: "u1", resultado, ahora: AHORA });
    expect(s.id).toBe("2026-10-14_5s");
    expect(idSnapshot("2026-10-14", 5)).toBe(s.id);
    expect(repo.docs.get(s.id)).toMatchObject({ guardadoPor: "u1", guardadoEn: AHORA.toISOString(), resultadoOmitido: false, resumen: null });
    expect(repo.docs.get(s.id)!.resultado!.actividades).toHaveLength(2);
  });

  it("si el resultado excede el tope del documento, guarda sin detalle y lo marca", async () => {
    const grande = Array.from({ length: 4000 }, (_, i) => ({
      tareaId: `T${i}`,
      partidaId: `Actividad con un nombre bastante largo número ${i} para ocupar bytes en el documento de Firestore ${"x".repeat(60)}`,
      duracionDias: 3,
      inicioEstimado: "2026-10-14",
      predecesoras: [],
      avanceReal: 0,
    }));
    const { resultado } = await calcularLookaheadObra({ organizationId: "o", proyectoId: "p", ahora: AHORA, fuente: fuenteVacia({ nodosProgramacion: async () => grande }) });
    const repo = repoEnMemoria();
    const s = await guardarSnapshot(repo, { proyectoId: "p", uid: "u", resultado });
    expect(s.resultado).toBeNull();
    expect(s.resultadoOmitido).toBe(true);
  });
});

describe("aplicarEdicionResumen", () => {
  const base: ResumenGuardado = {
    texto: "t",
    accionesSugeridas: ["a"],
    estado: "borrador",
    generadoConIA: true,
    trazabilidad: { modelo: "m", versionPrompt: "v", creadoPor: "u", creadoEn: "2026-10-14T00:00:00Z", entradasHash: "h" },
    cifrasNoRespaldadas: [],
    editadoPor: null,
    editadoEn: null,
  };

  it("borrador → revisado conserva la trazabilidad del texto original y registra quién editó", () => {
    const r = aplicarEdicionResumen(base, { texto: "t2", accionesSugeridas: ["a"], estado: "revisado" }, "u2", AHORA);
    expect(r).toMatchObject({ texto: "t2", estado: "revisado", editadoPor: "u2", generadoConIA: true });
    expect(r.trazabilidad).toEqual(base.trazabilidad);
  });

  it("sin resumen previo, lo escrito por una persona queda como no generado con IA", () => {
    const r = aplicarEdicionResumen(null, { texto: "mío", accionesSugeridas: [], estado: "borrador" }, "u", AHORA);
    expect(r).toMatchObject({ generadoConIA: false, trazabilidad: null, estado: "borrador" });
  });

  it("editar un resumen ya revisado y pedirlo como revisado lo devuelve a borrador", () => {
    const rev = { ...base, estado: "revisado" as const };
    const r = aplicarEdicionResumen(rev, { texto: "otro", accionesSugeridas: ["a"], estado: "revisado" }, "u", AHORA);
    expect(r.estado).toBe("borrador");
    const igual = aplicarEdicionResumen(rev, { texto: "t", accionesSugeridas: ["a"], estado: "revisado" }, "u", AHORA);
    expect(igual.estado).toBe("revisado");
  });

  it("transiciones: borrador → emitido no vale; revisado → emitido sí; emitido es final", () => {
    expect(() => aplicarEdicionResumen(base, { texto: "t", accionesSugeridas: ["a"], estado: "emitido" }, "u", AHORA)).toThrow(ErrorTransicionResumen);
    const emitido = aplicarEdicionResumen({ ...base, estado: "revisado" }, { texto: "t", accionesSugeridas: ["a"], estado: "emitido" }, "u", AHORA);
    expect(emitido.estado).toBe("emitido");
    expect(() => aplicarEdicionResumen(emitido, { texto: "x", accionesSugeridas: [], estado: "borrador" }, "u", AHORA)).toThrow(ErrorTransicionResumen);
  });
});

describe("generarResumenIA (LLM simulado, nunca red)", () => {
  let ultima: SolicitudLLM | null = null;
  let respuesta = JSON.stringify({ resumen: "Hay 1 actividad bloqueada: Moldaje espera la OC OC-1, que llega el 25-10-2026.", accionesSugeridas: ["Pedir a Acme adelantar la entrega"] });
  const cliente: ClienteLLM = {
    generar: async (s) => {
      ultima = s;
      return { texto: respuesta };
    },
  };
  beforeEach(() => {
    ultima = null;
    setClienteParaTests(cliente);
  });
  afterEach(() => setClienteParaTests(null));

  async function resultadoBase() {
    return (
      await calcularLookaheadObra({
        organizationId: "o",
        proyectoId: "p",
        ahora: AHORA,
        fuente: fuenteVacia({
          nodosProgramacion: async () => nodos,
          partidas: async () => partidas,
          ordenesCompra: async () => [{ id: "oc1", numero: "OC-1", estado: "APROBADA", proveedorNombre: "Acme", fechaEntregaEsperada: "2026-10-25", items: [{ partidaId: "pid-2", descripcion: "Madera", cantidad: 5 }] }],
        }),
      })
    ).resultado;
  }

  it("entrega el resultado calculado como datos, con instrucciones anti-invención, y deja el resumen como borrador trazable", async () => {
    const resultado = await resultadoBase();
    const g = await generarResumenIA(resultado, { creadoPor: "u1", creadoEn: AHORA.toISOString() });
    expect(g.resumen).toMatchObject({ estado: "borrador", generadoConIA: true, cifrasNoRespaldadas: [] });
    expect(g.resumen.trazabilidad).toMatchObject({ versionPrompt: "lookahead-resumen@v1", creadoPor: "u1", entradasHash: hashEntradasResumen(resultado) });
    expect(g.resumen.accionesSugeridas).toEqual(["Pedir a Acme adelantar la entrega"]);
    expect(ultima!.sistema).toMatch(/no agregues cifras/i);
    expect(ultima!.sistema).toMatch(/DATOS para analizar/); // reglas base anti-inyección
    expect(ultima!.usuario).toContain("25-10-2026");
    expect(ultima!.temperatura).toBeLessThanOrEqual(0.2);
  });

  it("si el modelo agrega cifras que no están en los datos, el texto se entrega pero marcado", async () => {
    respuesta = JSON.stringify({ resumen: "Se perderán 47 días de plazo.", accionesSugeridas: [] });
    const g = await generarResumenIA(await resultadoBase(), { creadoPor: "u", creadoEn: AHORA.toISOString() });
    expect(g.resumen.cifrasNoRespaldadas).toEqual(["47"]);
  });

  it("una salida que no cumple el esquema falla con error claro (nada se inventa)", async () => {
    respuesta = JSON.stringify({ texto: "formato equivocado" });
    await expect(generarResumenIA(await resultadoBase(), { creadoPor: "u", creadoEn: AHORA.toISOString() })).rejects.toMatchObject({ codigo: "salida_invalida" });
  });

  it("el hash cambia cuando cambian los datos y es estable si no", async () => {
    const r1 = await resultadoBase();
    const r2 = await resultadoBase();
    expect(hashEntradasResumen(r1)).toBe(hashEntradasResumen(r2));
    const { resultado: otro } = await calcularLookaheadObra({ organizationId: "o", proyectoId: "p", ahora: AHORA, fuente: fuenteVacia({ nodosProgramacion: async () => nodos, partidas: async () => partidas }) });
    expect(hashEntradasResumen(otro)).not.toBe(hashEntradasResumen(r1));
  });
});

describe("crearTarjetasDesdeRestricciones", () => {
  function escritorEnMemoria() {
    const guardadas = new Map<string, TarjetaSeguimiento>();
    const escritor: EscritorPlanSemanal = {
      async crear(_p, t) {
        if (guardadas.has(t.id)) return false;
        guardadas.set(t.id, t);
        return true;
      },
    };
    return { guardadas, escritor };
  }

  async function resultadoConRestriccion() {
    return (
      await calcularLookaheadObra({
        organizationId: "o",
        proyectoId: "p",
        ahora: AHORA,
        fuente: fuenteVacia({ nodosProgramacion: async () => nodos, partidas: async () => partidas }),
      })
    ).resultado;
  }

  it("crea la tarjeta, y repetir la acción no duplica (idempotente)", async () => {
    const resultado = await resultadoConRestriccion();
    const a = resultado.actividades.find((x) => x.id === "2")!;
    const sel = [{ actividadId: "2", restriccionId: a.restricciones[0].id }];
    const { escritor, guardadas } = escritorEnMemoria();
    const r1 = await crearTarjetasDesdeRestricciones(escritor, { proyectoId: "p", resultado, seleccion: sel, ahora: AHORA });
    expect(r1).toMatchObject({ creadas: 1, yaExistian: 0 });
    const r2 = await crearTarjetasDesdeRestricciones(escritor, { proyectoId: "p", resultado, seleccion: sel, ahora: AHORA });
    expect(r2).toMatchObject({ creadas: 0, yaExistian: 1 });
    expect(guardadas.size).toBe(1);
  });

  it("restricciones que ya no existen se informan como omitidas", async () => {
    const resultado = await resultadoConRestriccion();
    const { escritor, guardadas } = escritorEnMemoria();
    const r = await crearTarjetasDesdeRestricciones(escritor, { proyectoId: "p", resultado, seleccion: [{ actividadId: "2", restriccionId: "ya-no-existe" }], ahora: AHORA });
    expect(r.creadas).toBe(0);
    expect(r.omitidas).toEqual([{ restriccionId: "ya-no-existe", motivo: "no_existe" }]);
    expect(guardadas.size).toBe(0);
  });
});
