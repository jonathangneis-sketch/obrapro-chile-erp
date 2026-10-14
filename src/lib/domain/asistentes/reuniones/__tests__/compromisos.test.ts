import { describe, expect, it } from "vitest";
import {
  compromisosDesdeActa,
  conEstado,
  contarPorEstado,
  cumplidoConAtraso,
  diasDeAtraso,
  estadoEfectivo,
  idCompromisoDeActa,
  marcarCumplido,
  ordenarCompromisos,
  reabrir,
} from "../compromisos";
import type { ActaCompromiso, Compromiso } from "../tipos";

const base = (id: string, extra: Partial<Compromiso> = {}): Compromiso => ({
  id,
  reunionId: "r1",
  descripcion: `Compromiso ${id}`,
  responsable: "Juan",
  fechaCompromiso: null,
  estado: "abierto",
  cumplidoEn: null,
  cumplidoPor: null,
  nota: null,
  origen: "manual",
  actaItemId: null,
  cita: null,
  creadoPor: "u1",
  creadoEn: "2026-10-01T10:00:00.000Z",
  actualizadoEn: "2026-10-01T10:00:00.000Z",
  ...extra,
});

describe("estadoEfectivo (el vencimiento se calcula por fecha)", () => {
  it("abierto mientras el plazo no haya pasado, incluido el día del plazo", () => {
    expect(estadoEfectivo(base("a", { fechaCompromiso: "2026-10-14" }), "2026-10-13")).toBe("abierto");
    expect(estadoEfectivo(base("a", { fechaCompromiso: "2026-10-14" }), "2026-10-14")).toBe("abierto");
  });
  it("vencido desde el día siguiente al plazo", () => {
    expect(estadoEfectivo(base("a", { fechaCompromiso: "2026-10-14" }), "2026-10-15")).toBe("vencido");
  });
  it("sin fecha nunca vence solo", () => {
    expect(estadoEfectivo(base("a"), "2099-01-01")).toBe("abierto");
  });
  it("cumplido manda sobre la fecha", () => {
    expect(estadoEfectivo(base("a", { estado: "cumplido", fechaCompromiso: "2020-01-01" }), "2026-10-14")).toBe("cumplido");
  });
  it("una fecha corrupta no lo marca vencido", () => {
    expect(estadoEfectivo(base("a", { fechaCompromiso: "ayer" }), "2026-10-14")).toBe("abierto");
  });
});

describe("diasDeAtraso", () => {
  it("cuenta días de calendario solo si está vencido", () => {
    expect(diasDeAtraso(base("a", { fechaCompromiso: "2026-10-10" }), "2026-10-14")).toBe(4);
    expect(diasDeAtraso(base("a", { fechaCompromiso: "2026-10-14" }), "2026-10-14")).toBeNull();
    expect(diasDeAtraso(base("a", { estado: "cumplido", fechaCompromiso: "2026-10-01" }), "2026-10-14")).toBeNull();
  });
  it("conEstado agrega ambos campos", () => {
    expect(conEstado(base("a", { fechaCompromiso: "2026-10-10" }), "2026-10-14")).toMatchObject({
      estadoEfectivo: "vencido",
      diasAtraso: 4,
    });
  });
});

describe("transiciones", () => {
  it("abierto → cumplido → abierto", () => {
    const c = base("a", { fechaCompromiso: "2026-10-10" });
    const hecho = marcarCumplido(c, "2026-10-14T12:00:00.000Z", "u2");
    expect(hecho).toMatchObject({ estado: "cumplido", cumplidoEn: "2026-10-14T12:00:00.000Z", cumplidoPor: "u2" });
    expect(c.estado).toBe("abierto"); // no muta
    const otra = reabrir(hecho, "2026-10-15T08:00:00.000Z");
    expect(otra).toMatchObject({ estado: "abierto", cumplidoEn: null, cumplidoPor: null });
  });

  it("cumplido con atraso: cuando se cierra después de la fecha", () => {
    const tarde = marcarCumplido(base("a", { fechaCompromiso: "2026-10-10" }), "2026-10-14T12:00:00.000Z", "u");
    const aTiempo = marcarCumplido(base("b", { fechaCompromiso: "2026-10-14" }), "2026-10-14T12:00:00.000Z", "u");
    expect(cumplidoConAtraso(tarde)).toBe(true);
    expect(cumplidoConAtraso(aTiempo)).toBe(false);
    expect(cumplidoConAtraso(base("c"))).toBe(false);
  });
});

describe("ordenarCompromisos / contarPorEstado", () => {
  const hoy = "2026-10-14";
  const lista = [
    base("sinFecha"),
    base("futuro", { fechaCompromiso: "2026-10-20" }),
    base("poco", { fechaCompromiso: "2026-10-13" }),
    base("mucho", { fechaCompromiso: "2026-10-01" }),
    base("hecho", { estado: "cumplido", cumplidoEn: "2026-10-12T10:00:00.000Z", fechaCompromiso: "2026-10-12" }),
  ].map((c) => conEstado(c, hoy));

  it("vencidos (más atrasado primero), abiertos por fecha (sin fecha al final), cumplidos al último", () => {
    expect(ordenarCompromisos(lista).map((c) => c.id)).toEqual(["mucho", "poco", "futuro", "sinFecha", "hecho"]);
  });
  it("cuenta por estado efectivo", () => {
    expect(contarPorEstado(lista)).toEqual({ vencido: 2, abierto: 2, cumplido: 1 });
  });
});

describe("compromisosDesdeActa", () => {
  const item = (id: string, extra: Partial<ActaCompromiso> = {}): ActaCompromiso => ({
    id,
    descripcion: " Entregar planos ",
    responsable: "María",
    plazoTexto: "el viernes",
    fechaCompromiso: "2026-10-16",
    cita: null,
    ...extra,
  });
  const ctx = { uid: "u9", ahoraISO: "2026-10-14T12:00:00.000Z" };

  it("crea entidades con id determinista y estado abierto", () => {
    const [c] = compromisosDesdeActa("rAbC", [item("c1")], new Map(), ctx);
    expect(c).toMatchObject({
      id: "rAbC_c1",
      reunionId: "rAbC",
      descripcion: "Entregar planos",
      responsable: "María",
      fechaCompromiso: "2026-10-16",
      estado: "abierto",
      origen: "acta",
      actaItemId: "c1",
      creadoPor: "u9",
    });
    expect(idCompromisoDeActa("rAbC", "c1")).toBe("rAbC_c1");
  });

  it("reemitir no duplica ni reabre: conserva el estado cumplido y la fecha de creación", () => {
    const previo = base("rAbC_c1", { estado: "cumplido", cumplidoEn: "2026-10-15T09:00:00.000Z", cumplidoPor: "u3", creadoEn: "2026-10-01T00:00:00.000Z", creadoPor: "u1" });
    const [c] = compromisosDesdeActa("rAbC", [item("c1", { descripcion: "Texto corregido" })], new Map([[previo.id, previo]]), ctx);
    expect(c).toMatchObject({ descripcion: "Texto corregido", estado: "cumplido", cumplidoPor: "u3", creadoPor: "u1", creadoEn: "2026-10-01T00:00:00.000Z" });
  });

  it("omite ítems sin descripción o sin responsable y descarta fechas inválidas", () => {
    const r = compromisosDesdeActa(
      "r1",
      [item("c1", { descripcion: "  " }), item("c2", { responsable: "" }), item("c3", { fechaCompromiso: "2026-13-45" })],
      new Map(),
      ctx,
    );
    expect(r.map((c) => c.actaItemId)).toEqual(["c3"]);
    expect(r[0].fechaCompromiso).toBeNull();
  });
});
