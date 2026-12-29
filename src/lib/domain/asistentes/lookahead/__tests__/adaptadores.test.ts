import { describe, expect, it } from "vitest";
import {
  aFechaISO,
  actividadesDesdeNodosGantt,
  actividadesDesdeTareasGantt,
  consultasDesdeRdis,
  permisosDesdeExpediente,
  requerimientosDesdeCompras,
  tarjetasDesdePlanSemanal,
} from "../adaptadores";
import { calcularLookahead } from "../lookaheadEngine";

describe("aFechaISO", () => {
  it("toma el día escrito en strings de fecha", () => {
    expect(aFechaISO("2026-10-14")).toBe("2026-10-14");
    expect(aFechaISO("2026-10-14T00:00:00.000Z")).toBe("2026-10-14");
    expect(aFechaISO("2026-02-30")).toBeNull();
    expect(aFechaISO("14/10/2026")).toBeNull();
    expect(aFechaISO("")).toBeNull();
    expect(aFechaISO(null)).toBeNull();
    expect(aFechaISO(undefined)).toBeNull();
  });

  it("convierte instantes al día de Chile (Date, Timestamp, seconds, ms)", () => {
    const d = new Date("2026-10-12T02:00:00Z"); // domingo 11 en Santiago
    expect(aFechaISO(d)).toBe("2026-10-11");
    expect(aFechaISO({ toDate: () => d })).toBe("2026-10-11");
    expect(aFechaISO({ seconds: d.getTime() / 1000 })).toBe("2026-10-11");
    expect(aFechaISO({ _seconds: d.getTime() / 1000 })).toBe("2026-10-11");
    expect(aFechaISO(d.getTime())).toBe("2026-10-11");
  });

  it("valores raros dan null, no excepciones", () => {
    expect(aFechaISO(new Date("x"))).toBeNull();
    expect(aFechaISO({ toDate: () => { throw new Error("boom"); } })).toBeNull();
    expect(aFechaISO({})).toBeNull();
    expect(aFechaISO([])).toBeNull();
    expect(aFechaISO(true)).toBeNull();
  });
});

describe("actividadesDesdeNodosGantt (herramientas/programacion)", () => {
  const partidas = [{ id: "pid-1", codigo: "2.1.3", descripcion: "Hormigón de radier", avancePct: 35 }];

  it("resuelve nombre desde la partida, término inclusivo y avance de la partida", () => {
    const [a] = actividadesDesdeNodosGantt(
      [{ tareaId: "2.1.3", partidaId: "pid-1", duracionDias: 5, predecesoras: ["1.0"], avanceReal: 10, inicioEstimado: "2026-10-19" }],
      partidas,
    );
    expect(a).toMatchObject({
      id: "2.1.3",
      nombre: "2.1.3 Hormigón de radier",
      codigo: "2.1.3",
      inicio: "2026-10-19",
      fin: "2026-10-23",
      avance: 35,
      partidaId: "pid-1",
      predecesoras: ["1.0"],
    });
  });

  it("sin partida conocida: usa lo que hay (sin inventar) y no vincula partida", () => {
    const [a] = actividadesDesdeNodosGantt([{ tareaId: "T1", partidaId: "Excavación", duracionDias: 1, inicioEstimado: "2026-10-19", avanceReal: 12 }], partidas);
    expect(a).toMatchObject({ nombre: "Excavación", partidaId: null, fin: "2026-10-19", avance: 12 });
  });

  it("resuelve la partida por código cuando partidaId no coincide", () => {
    const [a] = actividadesDesdeNodosGantt([{ tareaId: "2.1.3", partidaId: "x", duracionDias: 2, inicioEstimado: "2026-10-19" }], partidas);
    expect(a.partidaId).toBe("pid-1");
  });

  it("nodo sin fecha (como los que crea «Importar desde presupuesto») queda con fechas nulas", () => {
    const [a] = actividadesDesdeNodosGantt([{ tareaId: "1", partidaId: "pid-1", duracionDias: 4, predecesoras: [], avanceReal: 0 }], partidas);
    expect(a.inicio).toBeNull();
    expect(a.fin).toBeNull();
  });

  it("el término es el de Programación; sin él se cuentan días hábiles, no corridos", () => {
    const base = { tareaId: "a", duracionDias: 7, inicioEstimado: "2027-01-04" }; // lunes 4 + 7 días hábiles = martes 12
    const [guardado] = actividadesDesdeNodosGantt([{ ...base, terminoEstimado: { toDate: () => new Date("2027-01-12T12:00:00Z") } }], []);
    const [calculado] = actividadesDesdeNodosGantt([base], []);
    expect([guardado.fin, calculado.fin]).toEqual(["2027-01-12", "2027-01-12"]);
  });

  it("solo las predecesoras fin a comienzo exigen estar terminadas; usa el nombre escrito en el Gantt", () => {
    const [a] = actividadesDesdeNodosGantt(
      [{ tareaId: "a", nombre: "Trazado", predecesoras: ["x", "y"], vinculos: [{ predecesora: "y", tipo: "CC", desfase: 0 }] }],
      [],
    );
    expect([a.nombre, a.predecesoras]).toEqual(["Trazado", ["x"]]);
  });

  it("duración inválida o cero → sin término", () => {
    const [a, b, c] = actividadesDesdeNodosGantt(
      [
        { tareaId: "a", inicioEstimado: "2026-10-19", duracionDias: 0 },
        { tareaId: "b", inicioEstimado: "2026-10-19", duracionDias: "x" },
        { tareaId: "c", inicioEstimado: "2026-10-19", duracionDias: -3 },
      ],
      [],
    );
    expect([a.fin, b.fin, c.fin]).toEqual([null, null, null]);
  });

  it("Timestamp de Firestore en inicioEstimado", () => {
    const [a] = actividadesDesdeNodosGantt([{ tareaId: "a", duracionDias: 3, inicioEstimado: { toDate: () => new Date("2026-10-19T15:00:00Z") } }], []);
    expect(a.inicio).toBe("2026-10-19");
    expect(a.fin).toBe("2026-10-21");
  });

  it("ignora basura y nodos sin tareaId", () => {
    expect(actividadesDesdeNodosGantt([null, 5, "x", {}, { tareaId: "" }, []], [])).toEqual([]);
  });

  it("duración fraccionaria se redondea hacia arriba", () => {
    const [a] = actividadesDesdeNodosGantt([{ tareaId: "a", inicioEstimado: "2026-10-19", duracionDias: 2.2 }], []);
    expect(a.fin).toBe("2026-10-21");
  });
});

describe("actividadesDesdeTareasGantt (cronograma)", () => {
  it("mapea TareaGantt; fechaFinReal marca la tarea como terminada", () => {
    const r = actividadesDesdeTareasGantt([
      { id: "t1", nombre: "Moldaje", fechaInicioPlanificada: "2026-10-19", fechaFinPlanificada: "2026-10-23", avanceCalculado: 40, predecesoras: ["t0"], partidaId: "p9" },
      { id: "t2", nombre: "Cierre", fechaInicioPlanificada: "2026-10-01", fechaFinPlanificada: "2026-10-02", avanceCalculado: 90, fechaFinReal: "2026-10-03" },
      { nombre: "sin id" },
    ]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ id: "t1", inicio: "2026-10-19", fin: "2026-10-23", avance: 40, predecesoras: ["t0"], partidaId: "p9" });
    expect(r[1].avance).toBe(100);
  });
});

describe("requerimientosDesdeCompras", () => {
  const oc = (extra: Record<string, unknown>) => ({
    id: "oc1",
    numero: "OC-2026-0001",
    proveedorNombre: "Ferretería Sur",
    fechaEntregaEsperada: { toDate: () => new Date("2026-10-20T15:00:00Z") },
    items: [{ partidaId: "p1", descripcion: "Cemento", cantidad: 10, cantidadRecibidaAcumulada: 0 }],
    ...extra,
  });

  it("OC aprobada → en camino con fecha de entrega y proveedor", () => {
    const { datos } = requerimientosDesdeCompras([], [oc({ estado: "APROBADA" })]);
    expect(datos).toEqual([
      expect.objectContaining({ estado: "en_camino", partidaId: "p1", fechaComprometida: "2026-10-20", responsable: "Proveedor Ferretería Sur", origen: "orden_compra" }),
    ]);
  });

  it("OC recepcionada → recibido", () => {
    expect(requerimientosDesdeCompras([], [oc({ estado: "RECEPCIONADA" })]).datos[0].estado).toBe("recibido");
  });

  it("recepción parcial: en camino hasta que todas las líneas de la partida estén recibidas", () => {
    expect(requerimientosDesdeCompras([], [oc({ estado: "RECEPCIONADA_PARCIAL" })]).datos[0].estado).toBe("en_camino");
    const completa = oc({
      estado: "RECEPCIONADA_PARCIAL",
      items: [
        { partidaId: "p1", descripcion: "Cemento", cantidad: 10, cantidadRecibidaAcumulada: 10 },
        { partidaId: "p2", descripcion: "Arena", cantidad: 5, cantidadRecibidaAcumulada: 1 },
      ],
    });
    const { datos } = requerimientosDesdeCompras([], [completa]);
    expect(datos.find((d) => d.partidaId === "p1")!.estado).toBe("recibido");
    expect(datos.find((d) => d.partidaId === "p2")!.estado).toBe("en_camino");
  });

  it("OC en borrador/pendiente → por aprobar y sin fecha comprometida (aunque tenga fecha esperada)", () => {
    for (const estado of ["BORRADOR", "PENDIENTE_APROBACION"]) {
      const { datos } = requerimientosDesdeCompras([], [oc({ estado })]);
      expect(datos[0]).toMatchObject({ estado: "por_aprobar", fechaComprometida: null });
    }
  });

  it("OC anulada se omite; estado desconocido se omite con advertencia", () => {
    expect(requerimientosDesdeCompras([], [oc({ estado: "ANULADA" })]).datos).toEqual([]);
    const r = requerimientosDesdeCompras([], [oc({ estado: "MISTERIO" })]);
    expect(r.datos).toEqual([]);
    expect(r.advertencias[0]).toMatch(/OC-2026-0001.*MISTERIO/);
  });

  it("ítems sin partida no se pueden cruzar y se omiten", () => {
    const r = requerimientosDesdeCompras([], [oc({ estado: "APROBADA", items: [{ descripcion: "Algo", cantidad: 1 }] })]);
    expect(r.datos).toEqual([]);
  });

  it("agrupa por partida y resume las descripciones", () => {
    const items = ["A", "B", "C", "D", "E"].map((d) => ({ partidaId: "p1", descripcion: d, cantidad: 1 }));
    const { datos } = requerimientosDesdeCompras([], [oc({ estado: "APROBADA", items })]);
    expect(datos).toHaveLength(1);
    expect(datos[0].descripcion).toBe("A, B, C y 2 más");
  });

  const sm = (extra: Record<string, unknown>) => ({
    id: "sm1",
    numero: "SM-2026-0001",
    solicitadoPorNombre: "Pedro",
    fechaNecesidad: "2026-10-22",
    items: [{ partidaId: "p1", descripcion: "Fierro 8 mm", cantidad: 100 }],
    ...extra,
  });

  it("solicitudes: pendiente → por aprobar; aprobada/en cotización → sin orden", () => {
    expect(requerimientosDesdeCompras([sm({ estado: "PENDIENTE_APROBACION" })], []).datos[0]).toMatchObject({ estado: "por_aprobar", responsable: "Aprobación de compras (solicitó Pedro)" });
    expect(requerimientosDesdeCompras([sm({ estado: "APROBADA" })], []).datos[0]).toMatchObject({ estado: "sin_orden", fechaNecesidad: "2026-10-22" });
    expect(requerimientosDesdeCompras([sm({ estado: "EN_COTIZACION" })], []).datos[0].estado).toBe("sin_orden");
  });

  it("rechazada se omite; adjudicada con OC vigente se omite (la OC la representa)", () => {
    expect(requerimientosDesdeCompras([sm({ estado: "RECHAZADA" })], []).datos).toEqual([]);
    const r = requerimientosDesdeCompras([sm({ estado: "ADJUDICADA", ocGeneradaId: "oc1" })], [oc({ estado: "APROBADA" })]);
    expect(r.datos.map((d) => d.origen)).toEqual(["orden_compra"]);
  });

  it("adjudicada cuya OC fue anulada o no existe vuelve a figurar como sin orden", () => {
    const anulada = requerimientosDesdeCompras([sm({ estado: "ADJUDICADA", ocGeneradaId: "oc1" })], [oc({ estado: "ANULADA" })]);
    expect(anulada.datos.map((d) => d.estado)).toEqual(["sin_orden"]);
    const faltante = requerimientosDesdeCompras([sm({ estado: "ADJUDICADA", ocGeneradaId: "zzz" })], []);
    expect(faltante.datos.map((d) => d.estado)).toEqual(["sin_orden"]);
  });
});

describe("consultasDesdeRdis", () => {
  it("interpreta estados abiertos y cerrados y lee vínculos opcionales", () => {
    const { datos, advertencias } = consultasDesdeRdis([
      { id: "r1", numero: 12, titulo: "Eje B", estado: "ABIERTO", fechaEmision: "2026-10-01", actividadId: "A", responsable: { nombre: "Arq. Soto" } },
      { id: "r2", numero: 13, titulo: "Eje C", estado: "Cerrada" },
      { id: "r3", descripcion: "Sin título", estado: "pendiente", partidaIds: ["p1"], fechaLimite: "2026-10-30" },
    ]);
    expect(advertencias).toEqual([]);
    expect(datos[0]).toMatchObject({ abierta: true, numero: "12", actividadIds: ["A"], responsable: "Arq. Soto", fechaEmision: "2026-10-01" });
    expect(datos[1].abierta).toBe(false);
    expect(datos[2]).toMatchObject({ titulo: "Sin título", partidaIds: ["p1"], fechaRespuestaEsperada: "2026-10-30" });
  });

  it("estado desconocido o vacío → abierta con advertencia", () => {
    const r = consultasDesdeRdis([{ id: "r1", numero: 1, estado: "rarísimo" }, { id: "r2", numero: 2 }]);
    expect(r.datos.every((d) => d.abierta)).toBe(true);
    expect(r.advertencias).toHaveLength(2);
  });
});

describe("tarjetasDesdePlanSemanal", () => {
  it("separa cuadrillas de trabajo de las tarjetas de seguimiento del lookahead", () => {
    const { tarjetas, seguimiento } = tarjetasDesdePlanSemanal([
      { id: "t1", tareaGanttId: "A", cuadrilla: "Cuadrilla 2", estado: "BLOQUEADA", restricciones: ["Falta VB", ""], asignadoA: { uid: "u", nombre: "Juan" } },
      { id: "t2", tareaGanttId: "sin-vincular", cuadrilla: "X", estado: "POR_HACER" },
      { id: "t3", tareaGanttId: "sin-vincular", estado: "POR_HACER", origen: { asistente: "lookahead", restriccionId: "A|material|oc:1" } },
      { id: "t4", tareaGanttId: "B", estado: "ESTADO_RARO" },
    ]);
    expect(tarjetas.map((t) => t.id)).toEqual(["t1", "t4"]);
    expect(tarjetas[0]).toMatchObject({ actividadId: "A", estado: "BLOQUEADA", restricciones: ["Falta VB"], responsable: "Juan" });
    expect(tarjetas[1].estado).toBe("POR_HACER");
    expect(seguimiento).toEqual({ "A|material|oc:1": "t3" });
  });
});

describe("permisosDesdeExpediente", () => {
  it("permiso de edificación pendiente es habilitante y aplica a toda la obra", () => {
    const [p] = permisosDesdeExpediente({ tipoPermiso: "PERMISO_EDIFICACION", estado: "EN_REVISION", municipalidad: "Providencia", numeroExpediente: "123", fechaVencimientoLegal: "2026-11-30" });
    expect(p).toMatchObject({ estado: "pendiente", habilitante: true, aplicaA: "obra", responsable: "DOM Providencia", fechaReferencia: "2026-11-30", estadoDetalle: "En revisión" });
    expect(p.nombre).toBe("Permiso de Edificación N° 123");
  });

  it("aprobado / rechazado / desistido", () => {
    expect(permisosDesdeExpediente({ tipoPermiso: "PERMISO_EDIFICACION", estado: "APROBADO" })[0].estado).toBe("aprobado");
    expect(permisosDesdeExpediente({ tipoPermiso: "PERMISO_EDIFICACION", estado: "RECHAZADO" })[0].estado).toBe("rechazado");
    expect(permisosDesdeExpediente({ tipoPermiso: "PERMISO_EDIFICACION", estado: "DESISTIDO" })[0].estado).toBe("rechazado");
  });

  it("recepción final y anteproyecto no habilitan la ejecución", () => {
    expect(permisosDesdeExpediente({ tipoPermiso: "RECEPCION_FINAL", estado: "EN_PREPARACION" })[0].habilitante).toBe(false);
    expect(permisosDesdeExpediente({ tipoPermiso: "ANTEPROYECTO", estado: "EN_PREPARACION" })[0].habilitante).toBe(false);
  });

  it("sin expediente solo salen los trámites sueltos, nunca habilitantes", () => {
    const r = permisosDesdeExpediente(null, [{ id: "x", nombre: "TE1 SEC", entidad: "SEC", estado: "en_tramitacion", fechaVencimiento: "2026-12-01", numero: "88" }]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ habilitante: false, estado: "pendiente", responsable: "SEC", nombre: "TE1 SEC N° 88", aplicaA: [] });
    expect(permisosDesdeExpediente(undefined)).toEqual([]);
  });
});

describe("integración adaptadores → motor", () => {
  it("un cronograma real mínimo produce el estado esperado", () => {
    const actividades = actividadesDesdeNodosGantt(
      [
        { tareaId: "1", partidaId: "pid-1", duracionDias: 3, inicioEstimado: "2026-10-13", predecesoras: [] },
        { tareaId: "2", partidaId: "pid-2", duracionDias: 3, inicioEstimado: "2026-10-20", predecesoras: ["1"] },
        { tareaId: "3", partidaId: "pid-3", duracionDias: 3, predecesoras: ["2"] },
      ],
      [{ id: "pid-2", codigo: "2", descripcion: "Moldajes" }],
    );
    const { datos: requerimientos } = requerimientosDesdeCompras(
      [],
      [{ id: "oc9", numero: "OC-9", estado: "APROBADA", proveedorNombre: "Acme", fechaEntregaEsperada: "2026-10-25", items: [{ partidaId: "pid-2", descripcion: "Madera", cantidad: 1 }] }],
    );
    const r = calcularLookahead({ hoy: "2026-10-14", actividades, requerimientos });
    const get = (id: string) => r.actividades.find((a) => a.id === id)!;
    expect(get("1").estado).toBe("lista");
    expect(get("2").estado).toBe("bloqueada"); // la OC llega el 25, pero el inicio es el 20
    expect(get("3").sinFecha).toBe(true);
  });
});
