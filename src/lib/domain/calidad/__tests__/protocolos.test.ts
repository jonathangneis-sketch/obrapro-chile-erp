import { describe, expect, it } from "vitest";
import { resumenPendientesCalidad } from "../pendientes";
import {
  copiarPuntos,
  EJEMPLOS_PUNTOS,
  estadoProtocolo,
  formProtocolo,
  motivoNoAprobable,
  ncDesdePunto,
  validarProtocolo,
  type Protocolo,
  type PuntoProtocolo,
} from "../protocolos";

const pto = (resultado?: PuntoProtocolo["resultado"], id = "1"): PuntoProtocolo => ({ id, texto: "Amarras firmes", resultado });
const APROBACION = { aprobadoPor: "u1", aprobadoEn: "2026-12-29T12:00:00Z" };

describe("estado derivado del protocolo", () => {
  it("borrador mientras no se aprueba, aunque todo esté conforme", () => {
    expect(estadoProtocolo({ puntos: [pto("conforme")] })).toBe("Borrador");
  });
  it("aprobado: todos conformes o no aplica, y con aprobación", () => {
    expect(estadoProtocolo({ puntos: [pto("conforme"), pto("no_aplica", "2")], ...APROBACION })).toBe("Aprobado");
  });
  it("un punto no conforme manda sobre una aprobación cruzada", () => {
    expect(estadoProtocolo({ puntos: [pto("conforme"), pto("no_conforme", "2")], ...APROBACION })).toBe("Observado");
  });
  it("con puntos sin revisar no queda aprobado", () => {
    expect(estadoProtocolo({ puntos: [pto("conforme"), pto(undefined, "2")], ...APROBACION })).toBe("Borrador");
    expect(motivoNoAprobable([pto("conforme"), pto(undefined, "2")])).toBe("Falta revisar 1 punto.");
  });
});

describe("puntos", () => {
  it("copiar trae solo los textos, con ids nuevos", () => {
    let n = 0;
    expect(copiarPuntos(["A", "B"], () => `n${++n}`)).toEqual([{ id: "n1", texto: "A" }, { id: "n2", texto: "B" }]);
  });
  it("los ejemplos no traen cifras ni citan normas", () => {
    for (const t of Object.values(EJEMPLOS_PUNTOS).flat()) expect(t).not.toMatch(/\d|NCh|norma/i);
  });
  it("valida tipo, partida, lugar, fecha y que haya puntos con texto", () => {
    const op = { hoy: "2026-12-29", exigePartida: true };
    expect(Object.keys(validarProtocolo(formProtocolo(), op)).sort()).toEqual(["fecha", "partidaId", "puntos", "tipo", "ubicacion"]);
    const f = formProtocolo({ tipo: "otro", partidaId: "x", ubicacion: "Eje 2", fecha: "2026-12-29", puntos: [{ id: "1", texto: " " }] });
    expect(Object.keys(validarProtocolo(f, op)).sort()).toEqual(["nombre", "puntos"]);
  });
  it("la no conformidad lleva el punto, su nota y el lugar", () => {
    const nc = ncDesdePunto({ tipo: "moldaje", ubicacion: "Muro eje 2", fecha: "2026-12-29" }, { ...pto("no_conforme"), nota: "Falta alambre." });
    expect(nc).toMatchObject({ origen: "inspeccion", ubicacion: "Muro eje 2", fechaDeteccion: "2026-12-29" });
    expect(nc.descripcion).toBe("Protocolo Moldaje: punto no conforme «Amarras firmes». Falta alambre.");
  });
});

describe("resumenPendientesCalidad", () => {
  it("cuenta probetas y protocolos observados", () => {
    const h = { fecha: "2026-12-20", probetas: {
      a: { id: "a", codigo: "1", edadDias: 1 }, b: { id: "b", codigo: "2", edadDias: 14 }, c: { id: "c", codigo: "3", edadDias: 28 },
    } };
    const p: Pick<Protocolo, "puntos">[] = [{ puntos: [pto("no_conforme")] }, { puntos: [pto("conforme")] }];
    expect(resumenPendientesCalidad([h, { fecha: "2026-12-20" }], p, "2026-12-29")).toEqual({
      probetasPorEnsayar: 1, probetasVencidas: 1, protocolosObservados: 1,
    });
  });
  it("sin registros, todo en cero", () => {
    expect(resumenPendientesCalidad([], [], "2026-12-29")).toEqual({ probetasPorEnsayar: 0, probetasVencidas: 0, protocolosObservados: 0 });
  });
});
