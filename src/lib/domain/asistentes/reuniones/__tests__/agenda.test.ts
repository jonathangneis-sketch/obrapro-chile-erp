import { describe, expect, it } from "vitest";
import { fusionarAgenda, generarAgenda, MAX_ITEMS_POR_SECCION } from "../agenda";
import type { Compromiso, ItemAgenda, PpcConfirmado, TareaCronograma, TarjetaPlan } from "../tipos";

const HOY = "2026-10-14"; // miércoles

const comp = (id: string, extra: Partial<Compromiso> = {}): Compromiso => ({
  id,
  reunionId: "rPrev",
  descripcion: `Compromiso ${id}`,
  responsable: "Juan",
  fechaCompromiso: null,
  estado: "abierto",
  cumplidoEn: null,
  cumplidoPor: null,
  nota: null,
  origen: "acta",
  actaItemId: null,
  cita: null,
  creadoPor: "u",
  creadoEn: "2026-10-01T00:00:00.000Z",
  actualizadoEn: "2026-10-01T00:00:00.000Z",
  ...extra,
});

const tarjeta = (id: string, estado: TarjetaPlan["estado"], extra: Partial<TarjetaPlan> = {}): TarjetaPlan => ({
  id,
  nombreTarea: `Tarjeta ${id}`,
  estado,
  ...extra,
});

const tarea = (id: string, fin: string, avance: number): TareaCronograma => ({
  id,
  nombre: `Partida ${id}`,
  fechaFinPlanificada: fin,
  avanceCalculado: avance,
});

const ppcPrev: PpcConfirmado = {
  semana: { inicio: "2026-10-05", fin: "2026-10-11" },
  planificadas: 10,
  cumplidas: 6,
  ppc: 60,
  tarjetas: [],
  causas: [
    { tarjetaId: "a", causa: "materiales", origen: "manual" },
    { tarjetaId: "b", causa: "materiales", origen: "manual" },
    { tarjetaId: "c", causa: "clima", origen: "manual" },
  ],
  pareto: [
    { causa: "materiales", cantidad: 2, porcentaje: 66.7, acumulado: 66.7 },
    { causa: "clima", cantidad: 1, porcentaje: 33.3, acumulado: 100 },
  ],
  confirmadoPor: "u",
  confirmadoEn: "2026-10-12T10:00:00.000Z",
};

const vacio = { hoyISO: HOY, compromisos: [], tarjetas: [], tareas: [] };

describe("generarAgenda", () => {
  it("sin datos produce una agenda vacía (no inventa ítems)", () => {
    expect(generarAgenda(vacio)).toEqual([]);
  });

  it("ordena: PPC anterior, vencidos, abiertos, bloqueadas, restricciones, partidas atrasadas", () => {
    const items = generarAgenda({
      hoyISO: HOY,
      ppcAnterior: ppcPrev,
      compromisos: [
        comp("abierto", { fechaCompromiso: "2026-10-20" }),
        comp("vencido", { fechaCompromiso: "2026-10-01" }),
        comp("cumplido", { estado: "cumplido", fechaCompromiso: "2026-10-01" }),
      ],
      tarjetas: [
        tarjeta("bloq", "BLOQUEADA", { restricciones: ["Falta VB ITO"] }),
        tarjeta("restr", "EN_CURSO", { restricciones: ["Material retrasado"] }),
        tarjeta("ok", "TERMINADA", { restricciones: ["ya resuelta"] }),
        tarjeta("limpia", "POR_HACER"),
      ],
      tareas: [tarea("t1", "2026-10-02", 40), tarea("t2", "2026-10-30", 0), tarea("t3", "2026-09-01", 100)],
    });
    expect(items.map((i) => i.tipo)).toEqual([
      "ppc_anterior",
      "compromiso_vencido",
      "compromiso_abierto",
      "tarjeta_bloqueada",
      "restriccion",
      "partida_atrasada",
    ]);
    expect(items[1]).toMatchObject({ id: "compromiso_vencido:vencido", diasAtraso: 13, prioridad: "alta", responsable: "Juan" });
    expect(items[0].titulo).toContain("60 %");
    expect(items[0].detalle).toContain("Materiales (2 de 3)");
    expect(items[3].detalle).toContain("Falta VB ITO");
    // una tarjeta TERMINADA con restricciones viejas no genera ítem
    expect(items.some((i) => i.refId === "ok")).toBe(false);
  });

  it("no duplica: una tarjeta bloqueada con restricciones aparece una sola vez", () => {
    const items = generarAgenda({ ...vacio, tarjetas: [tarjeta("b", "BLOQUEADA", { restricciones: ["x"] })] });
    expect(items).toHaveLength(1);
    expect(items[0].tipo).toBe("tarjeta_bloqueada");
  });

  it("partidas atrasadas: días hábiles, solo si pasó el plazo y no está al 100 %", () => {
    const items = generarAgenda({
      ...vacio,
      tareas: [tarea("a", "2026-10-09", 50), tarea("b", "2026-10-14", 0), tarea("c", "2026-10-01", 100), tarea("d", "2026-10-01", 20)],
    });
    expect(items.map((i) => [i.refId, i.diasAtraso])).toEqual([
      ["d", 9],
      ["a", 3],
    ]);
  });

  it("los compromisos de la reunión que se está armando no se agendan en ella misma", () => {
    const items = generarAgenda({
      ...vacio,
      reunionId: "rActual",
      compromisos: [comp("propio", { reunionId: "rActual", fechaCompromiso: "2026-10-01" }), comp("ajeno", { fechaCompromiso: "2026-10-01" })],
    });
    expect(items.map((i) => i.refId)).toEqual(["ajeno"]);
  });

  it("un compromiso sin responsable ni fecha igual se agenda como abierto sin plazo", () => {
    const [it] = generarAgenda({ ...vacio, compromisos: [comp("x")] });
    expect(it).toMatchObject({ tipo: "compromiso_abierto", fecha: null });
    expect(it.detalle).toBe("Sin plazo definido.");
  });

  it("limita la cantidad por sección", () => {
    const muchos = Array.from({ length: 40 }, (_, i) => comp(`c${i}`, { fechaCompromiso: "2026-09-01" }));
    const items = generarAgenda({ ...vacio, compromisos: muchos });
    expect(items).toHaveLength(MAX_ITEMS_POR_SECCION);
  });

  it("incorpora restricciones externas (p. ej. del lookahead) sin perder el origen", () => {
    const items = generarAgenda({
      ...vacio,
      restriccionesExternas: [{ id: "r1", descripcion: "Hormigón sin OC", responsable: "Abastecimiento", fechaLiberacion: "2026-10-20", origen: "lookahead" }],
    });
    expect(items[0]).toMatchObject({ tipo: "restriccion", responsable: "Abastecimiento", fecha: "2026-10-20" });
    expect(items[0].detalle).toContain("lookahead");
  });

  it("es determinista: misma entrada, misma salida", () => {
    const e = { ...vacio, compromisos: [comp("a", { fechaCompromiso: "2026-10-01" }), comp("b", { fechaCompromiso: "2026-10-01" })] };
    expect(generarAgenda(e)).toEqual(generarAgenda(e));
  });

  it("PPC anterior sin actividades planificadas lo dice sin inventar un porcentaje", () => {
    const [it] = generarAgenda({ ...vacio, ppcAnterior: { ...ppcPrev, ppc: null, planificadas: 0, cumplidas: 0, causas: [], pareto: [] } });
    expect(it.titulo).toContain("sin actividades planificadas");
  });
});

describe("fusionarAgenda", () => {
  const manual: ItemAgenda = {
    id: "manual:1",
    tipo: "manual",
    titulo: "Tema del cliente",
    detalle: null,
    responsable: null,
    prioridad: "media",
    fecha: null,
    diasAtraso: null,
    refId: null,
  };
  it("reemplaza lo generado y conserva lo manual", () => {
    const viejo: ItemAgenda = { ...manual, id: "restriccion:x", tipo: "restriccion" };
    const nueva: ItemAgenda = { ...manual, id: "tarjeta_bloqueada:y", tipo: "tarjeta_bloqueada" };
    expect(fusionarAgenda([nueva], [viejo, manual]).map((i) => i.id)).toEqual(["tarjeta_bloqueada:y", "manual:1"]);
  });
});
