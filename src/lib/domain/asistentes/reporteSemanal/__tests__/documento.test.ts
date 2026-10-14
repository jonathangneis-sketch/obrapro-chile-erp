import { describe, expect, it } from "vitest";
import {
  aplicarCambioReporte,
  aplicarConfig,
  armarCifras,
  CONFIG_POR_DEFECTO,
  cronPuedeEnviar,
  envioManualHabilitado,
  ErrorReporte,
  esEmailValido,
  fechaCalendarioDeGantt,
  reporteEnviable,
  resumenPlantilla,
  validarDestinatarios,
  type ReporteSemanalDoc,
} from "..";
import { entradaCompleta } from "./fixtures";

const AHORA = "2026-10-19T12:00:00.000Z";

function reporte(over: Partial<ReporteSemanalDoc> = {}): ReporteSemanalDoc {
  const cifras = armarCifras(entradaCompleta());
  const r = resumenPlantilla(cifras);
  return {
    clave: cifras.semana.clave,
    proyectoId: "obra-1",
    organizationId: "org-1",
    semana: cifras.semana,
    estado: "borrador",
    origen: "cron",
    version: 1,
    cifras,
    cifrasHash: "abc",
    resumen: { ...r, origen: "plantilla", editado: false, iaNoUsada: { motivo: "no_solicitada" } },
    trazabilidad: { modelo: null, versionPrompt: null, creadoPor: "cron", creadoEn: AHORA, entradasHash: "h" },
    envios: [],
    creadoEn: AHORA,
    actualizadoEn: AHORA,
    ...over,
  };
}

describe("destinatarios", () => {
  it("normaliza, deduplica y separa los inválidos", () => {
    const r = validarDestinatarios("Ana@Empresa.cl, ana@empresa.cl; jefe@obra.cl  mal@@x.cl sin-arroba");
    expect(r.validos).toEqual(["ana@empresa.cl", "jefe@obra.cl"]);
    expect(r.invalidos).toEqual(["mal@@x.cl", "sin-arroba"]);
  });
  it("rechaza cabeceras inyectadas y direcciones con saltos de línea", () => {
    expect(esEmailValido("a@b.cl\nBcc: x@y.cl")).toBe(false);
    expect(esEmailValido("a@b..cl")).toBe(false);
    expect(esEmailValido("a b@c.cl")).toBe(false);
    expect(esEmailValido("persona@empresa.cl")).toBe(true);
  });
  it("acepta arreglo, texto o basura sin lanzar", () => {
    expect(validarDestinatarios(["a@b.cl", 5, null]).validos).toEqual(["a@b.cl"]);
    expect(validarDestinatarios(undefined)).toEqual({ validos: [], invalidos: [] });
  });
});

describe("configuración: el envío está apagado por defecto", () => {
  it("el valor por defecto no envía nada", () => {
    expect(CONFIG_POR_DEFECTO.envioHabilitado).toBe(false);
    expect(CONFIG_POR_DEFECTO.envioAutomatico).toBe(false);
    expect(envioManualHabilitado(CONFIG_POR_DEFECTO)).toBe(false);
    expect(cronPuedeEnviar(CONFIG_POR_DEFECTO)).toBe(false);
    expect(cronPuedeEnviar(null)).toBe(false);
    expect(envioManualHabilitado(undefined)).toBe(false);
  });

  it("no se puede habilitar sin destinatarios", () => {
    expect(() => aplicarConfig(null, { envioHabilitado: true }, "u1", AHORA)).toThrow(ErrorReporte);
  });

  it("no hay envío automático sin envío habilitado", () => {
    expect(() => aplicarConfig(null, { envioAutomatico: true, destinatarios: ["a@b.cl"] }, "u1", AHORA)).toThrow(/automático/);
  });

  it("rechaza destinatarios inválidos y más de 10", () => {
    expect(() => aplicarConfig(null, { destinatarios: ["mal"] }, "u1", AHORA)).toThrow(/no son válidas/);
    const muchos = Array.from({ length: 11 }, (_, i) => `u${i}@x.cl`);
    expect(() => aplicarConfig(null, { destinatarios: muchos }, "u1", AHORA)).toThrow(/demasiados/);
  });

  it("registra quién y cuándo activó cada cosa, y lo conserva en cambios posteriores", () => {
    const c1 = aplicarConfig(null, { envioHabilitado: true, destinatarios: ["a@b.cl"] }, "u1", AHORA);
    expect(c1).toMatchObject({ envioHabilitado: true, envioAutomatico: false, habilitadoPor: "u1", habilitadoEn: AHORA, automaticoPor: null });
    expect(cronPuedeEnviar(c1)).toBe(false); // habilitado ≠ automático
    expect(envioManualHabilitado(c1)).toBe(true);

    const c2 = aplicarConfig(c1, { envioAutomatico: true }, "u2", "2026-10-20T00:00:00.000Z");
    expect(c2).toMatchObject({ habilitadoPor: "u1", automaticoPor: "u2", automaticoEn: "2026-10-20T00:00:00.000Z" });
    expect(cronPuedeEnviar(c2)).toBe(true);

    const c3 = aplicarConfig(c2, { destinatarios: ["a@b.cl", "c@d.cl"] }, "u3", "2026-10-21T00:00:00.000Z");
    expect(c3.automaticoPor).toBe("u2"); // cambiar destinatarios no re-atribuye la activación
    expect(c3.actualizadoPor).toBe("u3");
  });

  it("apagar el envío apaga también el automático y limpia la atribución", () => {
    const c = aplicarConfig(null, { envioHabilitado: true, envioAutomatico: true, destinatarios: ["a@b.cl"] }, "u1", AHORA);
    expect(() => aplicarConfig(c, { envioHabilitado: false }, "u1", AHORA)).toThrow(/automático/);
    const apagado = aplicarConfig(c, { envioHabilitado: false, envioAutomatico: false }, "u1", AHORA);
    expect(apagado).toMatchObject({ envioHabilitado: false, envioAutomatico: false, habilitadoPor: null, automaticoPor: null });
  });

  it("un documento guardado sin la marca de quién activó el automático no lo ejecuta", () => {
    const manipulado = { ...CONFIG_POR_DEFECTO, envioHabilitado: true, envioAutomatico: true, destinatarios: ["a@b.cl"], automaticoPor: null };
    expect(cronPuedeEnviar(manipulado)).toBe(false);
  });
});

describe("edición del reporte", () => {
  it("editar el resumen lo marca como editado y NO toca cifras ni trazabilidad", () => {
    const doc = reporte();
    const r = aplicarCambioReporte(doc, { resumenTexto: "Texto del residente." }, "u1", AHORA);
    expect(r.resumen).toMatchObject({ texto: "Texto del residente.", editado: true, editadoPor: "u1", editadoEn: AHORA, origen: "plantilla" });
    expect(r.cifras).toBe(doc.cifras);
    expect(r.cifrasHash).toBe("abc");
    expect(r.trazabilidad).toBe(doc.trazabilidad);
    expect(r.estado).toBe("borrador");
  });

  it("flujo borrador → revisado → emitido registra quién y cuándo", () => {
    let d = reporte();
    d = aplicarCambioReporte(d, { estado: "revisado" }, "u1", AHORA);
    expect(d).toMatchObject({ estado: "revisado", revisadoPor: "u1", revisadoEn: AHORA });
    expect(reporteEnviable(d)).toBe(true);
    d = aplicarCambioReporte(d, { estado: "emitido" }, "u2", "2026-10-20T00:00:00.000Z");
    expect(d).toMatchObject({ estado: "emitido", emitidoPor: "u2" });
  });

  it("no se salta pasos: borrador → emitido es inválido", () => {
    expect(() => aplicarCambioReporte(reporte(), { estado: "emitido" }, "u1", AHORA)).toThrow(/No se puede pasar/);
  });

  it("un reporte emitido es final: no se edita ni cambia de estado", () => {
    const e = reporte({ estado: "emitido" });
    expect(() => aplicarCambioReporte(e, { resumenTexto: "x" }, "u", AHORA)).toThrow(/emitido/);
    expect(() => aplicarCambioReporte(e, { estado: "borrador" }, "u", AHORA)).toThrow(/emitido/);
  });

  it("editar un reporte revisado invalida la revisión (vuelve a borrador)", () => {
    const rev = reporte({ estado: "revisado", revisadoPor: "u1", revisadoEn: AHORA });
    const r = aplicarCambioReporte(rev, { resumenTexto: "Cambio posterior" }, "u2", AHORA);
    expect(r.estado).toBe("borrador");
    expect(r.revisadoPor).toBeUndefined();
    expect("revisadoPor" in r).toBe(false);
  });

  it("editar y revisar en la misma operación deja el reporte revisado por quien lo editó", () => {
    const rev = reporte({ estado: "revisado", revisadoPor: "u1", revisadoEn: AHORA });
    const r = aplicarCambioReporte(rev, { resumenTexto: "Cambio", estado: "revisado" }, "u2", AHORA);
    expect(r).toMatchObject({ estado: "revisado", revisadoPor: "u2" });
  });

  it("un 'cambio' idéntico no marca editado ni baja el estado", () => {
    const rev = reporte({ estado: "revisado" });
    const r = aplicarCambioReporte(rev, { resumenTexto: rev.resumen.texto }, "u", AHORA);
    expect(r.estado).toBe("revisado");
    expect(r.resumen.editado).toBe(false);
  });

  it("valida el texto: vacío, demasiado largo, demasiados puntos", () => {
    const d = reporte();
    expect(() => aplicarCambioReporte(d, { resumenTexto: "   " }, "u", AHORA)).toThrow(/vacío/);
    expect(() => aplicarCambioReporte(d, { resumenTexto: "x".repeat(4001) }, "u", AHORA)).toThrow(/4000/);
    expect(() => aplicarCambioReporte(d, { puntosAtencion: Array(6).fill("a") }, "u", AHORA)).toThrow(/Máximo/);
    expect(() => aplicarCambioReporte(d, { puntosAtencion: ["x".repeat(301)] }, "u", AHORA)).toThrow(/300/);
    expect(() => aplicarCambioReporte(d, {}, "u", AHORA)).toThrow(/nada que cambiar/);
  });

  it("no muta el documento original", () => {
    const d = reporte();
    const copia = JSON.stringify(d);
    aplicarCambioReporte(d, { resumenTexto: "otro", estado: "revisado" }, "u", AHORA);
    expect(JSON.stringify(d)).toBe(copia);
  });
});

describe("fechaCalendarioDeGantt", () => {
  it("medianoche UTC se lee como fecha calendario; medianoche local de Chile también", () => {
    expect(fechaCalendarioDeGantt(new Date("2026-10-05T00:00:00.000Z"))).toBe("2026-10-05");
    expect(fechaCalendarioDeGantt(new Date("2026-10-05T03:00:00.000Z"))).toBe("2026-10-05"); // 00:00 Chile (verano)
    expect(fechaCalendarioDeGantt(new Date("2026-08-05T04:00:00.000Z"))).toBe("2026-08-05"); // 00:00 Chile (invierno)
    expect(fechaCalendarioDeGantt({ toDate: () => new Date("2026-10-05T00:00:00.000Z") })).toBe("2026-10-05");
    expect(fechaCalendarioDeGantt("2026-10-05T00:00:00.000Z")).toBe("2026-10-05");
    expect(fechaCalendarioDeGantt("2026-10-05")).toBe("2026-10-05");
  });
  it("basura devuelve null", () => {
    expect(fechaCalendarioDeGantt(undefined)).toBeNull();
    expect(fechaCalendarioDeGantt("zzz")).toBeNull();
  });
});
