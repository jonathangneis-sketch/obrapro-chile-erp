/**
 * OBRAPRO CHILE — DOMINIO PERMISOS · Tests
 *
 * Lógica pura: cómputo de días hábiles, alertas de vencimiento,
 * máquina de estados y completitud de expediente.
 */

import { describe, it, expect } from "vitest";
import {
  esDiaHabil,
  agregarDiasHabiles,
  contarDiasHabiles,
  calcularFechaVencimiento,
  agregarDiasCorridos,
  contarDiasCorridos,
  plazoLegalDias,
  calcularAlertaVencimiento,
  transicionarEstado,
  calcularCompletitudExpediente,
  expedienteListo,
  tieneObservacionesAbiertas,
  parsearFechaLocal,
} from "../plazos";
import { PermisosError } from "../tipos";
import { defaultExpedienteDOM } from "../defaults";
import type { DocumentoExpediente, ObservacionDOM } from "../tipos";

// ---------------------------------------------------------------------------
// esDiaHabil
// ---------------------------------------------------------------------------

describe("esDiaHabil", () => {
  it("lunes normal es hábil", () => {
    // Lunes 16 jun 2025
    expect(esDiaHabil(parsearFechaLocal("2025-06-16"))).toBe(true);
  });

  it("sábado NO es hábil", () => {
    expect(esDiaHabil(parsearFechaLocal("2025-06-14"))).toBe(false);
  });

  it("domingo NO es hábil", () => {
    expect(esDiaHabil(parsearFechaLocal("2025-06-15"))).toBe(false);
  });

  it("1 de enero (feriado fijo) NO es hábil", () => {
    expect(esDiaHabil(parsearFechaLocal("2025-01-01"))).toBe(false);
  });

  it("18 de septiembre (feriado fijo) NO es hábil", () => {
    expect(esDiaHabil(parsearFechaLocal("2025-09-18"))).toBe(false);
  });

  it("Viernes Santo 2025 (18 abr) NO es hábil", () => {
    // Viernes Santo 2025 = 18 de abril
    expect(esDiaHabil(parsearFechaLocal("2025-04-18"))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// agregarDiasHabiles
// ---------------------------------------------------------------------------

describe("agregarDiasHabiles", () => {
  it("agrega 5 días hábiles a un lunes (inicio exclusivo)", () => {
    // Inicio: lunes 9-jun-2025 (NO cuenta); día 1 = martes 10, ... día 5 = lunes 16
    const resultado = agregarDiasHabiles(parsearFechaLocal("2025-06-09"), 5);
    const y = resultado.getFullYear();
    const m = String(resultado.getMonth() + 1).padStart(2, "0");
    const d = String(resultado.getDate()).padStart(2, "0");
    expect(`${y}-${m}-${d}`).toBe("2025-06-16");
  });

  it("agrega 5 días hábiles a un miércoles → miércoles siguiente", () => {
    // Inicio: miércoles 11-jun-2025; día1=jue12, día2=vie13, día3=lun16, día4=mar17, día5=miérc18
    const resultado = agregarDiasHabiles(parsearFechaLocal("2025-06-11"), 5);
    const y = resultado.getFullYear();
    const m = String(resultado.getMonth() + 1).padStart(2, "0");
    const d = String(resultado.getDate()).padStart(2, "0");
    expect(`${y}-${m}-${d}`).toBe("2025-06-18");
  });

  it("salta feriado del 18 de septiembre correctamente", () => {
    // Inicio: miércoles 17-sep-2025; +1 hábil debería saltar 18-sep (feriado) y 19-sep (feriado Ejército) → lunes 22-sep
    const resultado = agregarDiasHabiles(parsearFechaLocal("2025-09-17"), 1);
    const y = resultado.getFullYear();
    const m = String(resultado.getMonth() + 1).padStart(2, "0");
    const d = String(resultado.getDate()).padStart(2, "0");
    expect(`${y}-${m}-${d}`).toBe("2025-09-22");
  });

  it("agrega 30 días hábiles para PERMISO_EDIFICACION desde ingreso", () => {
    // No hay feriados críticos en esa ventana; simplemente verificar que el resultado es posterior
    const inicio = parsearFechaLocal("2025-06-10");
    const resultado = agregarDiasHabiles(inicio, 30);
    expect(resultado > inicio).toBe(true);
    // 30 días hábiles desde un martes sin feriados: ~6 semanas calendario
    const diasCal = Math.round(
      (resultado.getTime() - inicio.getTime()) / 86400000,
    );
    expect(diasCal).toBeGreaterThanOrEqual(30);
    expect(diasCal).toBeLessThanOrEqual(50);
  });
});

// ---------------------------------------------------------------------------
// contarDiasHabiles
// ---------------------------------------------------------------------------

describe("contarDiasHabiles", () => {
  it("de lunes (excl) a viernes = 4 días hábiles (inicio exclusivo)", () => {
    // lun 9 (excluido) → mar 10, mié 11, jue 12, vie 13 = 4
    expect(
      contarDiasHabiles(
        parsearFechaLocal("2025-06-09"),
        parsearFechaLocal("2025-06-13"),
      ),
    ).toBe(4);
  });

  it("de domingo (excl) a viernes = 5 días hábiles", () => {
    // dom 8 (excluido) → lun 9, mar 10, mié 11, jue 12, vie 13 = 5
    expect(
      contarDiasHabiles(
        parsearFechaLocal("2025-06-08"),
        parsearFechaLocal("2025-06-13"),
      ),
    ).toBe(5);
  });

  it("semana con feriado 18-sep cuenta un día menos", () => {
    // lun 15-sep → vie 19-sep: hay 18-sep y 19-sep feriados → solo 15, 16, 17 = 3 hábiles
    expect(
      contarDiasHabiles(
        parsearFechaLocal("2025-09-14"),
        parsearFechaLocal("2025-09-19"),
      ),
    ).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// calcularFechaVencimiento
// ---------------------------------------------------------------------------

describe("calcularFechaVencimiento (días corridos, Art. 190 LGUC)", () => {
  it("PERMISO_EDIFICACION = 30 días corridos desde el ingreso", () => {
    expect(calcularFechaVencimiento("2025-06-10", "PERMISO_EDIFICACION")).toBe("2025-07-10");
  });

  it("con Revisor Independiente el plazo es la mitad: 15 días", () => {
    expect(calcularFechaVencimiento("2025-06-10", "PERMISO_EDIFICACION_RI")).toBe("2025-06-25");
  });

  it("recepción final = 30 días (Art. 144 LGUC) y anteproyecto = 15 días (OGUC 1.4.10)", () => {
    expect(calcularFechaVencimiento("2025-06-10", "RECEPCION_FINAL")).toBe("2025-07-10");
    expect(calcularFechaVencimiento("2025-06-10", "ANTEPROYECTO")).toBe("2025-06-25");
  });

  it("CERTIFICADO_INFORMACIONES_PREVIAS (plazo sin verificar) sigue siendo el más corto", () => {
    const vencCIP = calcularFechaVencimiento("2025-06-10", "CERTIFICADO_INFORMACIONES_PREVIAS");
    const vencPE = calcularFechaVencimiento("2025-06-10", "PERMISO_EDIFICACION");
    expect(vencCIP < vencPE).toBe(true);
  });

  it("cruza fin de mes y de año sin desplazar el día", () => {
    expect(calcularFechaVencimiento("2025-12-15", "PERMISO_EDIFICACION")).toBe("2026-01-14");
  });

  it("plazoLegalDias entrega los días de cada tipo", () => {
    expect(plazoLegalDias("PERMISO_EDIFICACION")).toBe(30);
    expect(plazoLegalDias("RECEPCION_FINAL")).toBe(30);
    expect(plazoLegalDias("ANTEPROYECTO")).toBe(15);
  });
});

describe("agregarDiasCorridos / contarDiasCorridos", () => {
  it("el día de inicio no cuenta y no se saltan sábados ni feriados", () => {
    const r = agregarDiasCorridos(parsearFechaLocal("2025-09-17"), 3);
    expect(r.getDate()).toBe(20); // 18 y 19 de septiembre cuentan
  });

  it("contarDiasCorridos es simétrico y no se desplaza con el cambio de horario", () => {
    expect(contarDiasCorridos(parsearFechaLocal("2025-09-01"), parsearFechaLocal("2025-10-01"))).toBe(30);
    expect(contarDiasCorridos(parsearFechaLocal("2025-10-01"), parsearFechaLocal("2025-09-01"))).toBe(-30);
    expect(contarDiasCorridos(parsearFechaLocal("2025-04-01"), parsearFechaLocal("2025-05-01"))).toBe(30);
  });

  it("parsearFechaLocal tolera fechas guardadas como ISO completo", () => {
    expect(parsearFechaLocal("2026-03-05T14:00:00.000Z").getDate()).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// calcularAlertaVencimiento
// ---------------------------------------------------------------------------

describe("calcularAlertaVencimiento", () => {
  it("sin fecha → SIN_FECHA", () => {
    const alerta = calcularAlertaVencimiento({
      estado: "INGRESADO",
      fechaVencimientoLegal: null,
    });
    expect(alerta.severidad).toBe("SIN_FECHA");
  });

  it("estado APROBADO → OK sin fecha relevante", () => {
    const alerta = calcularAlertaVencimiento({
      estado: "APROBADO",
      fechaVencimientoLegal: "2025-01-01",
    });
    expect(alerta.severidad).toBe("OK");
  });

  it("vencimiento en el pasado → VENCIDO", () => {
    const alerta = calcularAlertaVencimiento({
      estado: "EN_REVISION",
      fechaVencimientoLegal: "2020-01-01",
    });
    expect(alerta.severidad).toBe("VENCIDO");
    expect(alerta.diasRestantes).toBeLessThan(0);
    // El silencio administrativo es negativo y hay que hacerlo valer (Art. 118 LGUC).
    expect(alerta.mensaje).toMatch(/silencio administrativo negativo/);
    expect(alerta.mensaje).not.toMatch(/hábil/);
  });

  it("a 3 días del vencimiento → PROXIMO, contado en días corridos", () => {
    const hoy = new Date();
    const venc = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 3, 12);
    const iso = `${venc.getFullYear()}-${String(venc.getMonth() + 1).padStart(2, "0")}-${String(venc.getDate()).padStart(2, "0")}`;
    const alerta = calcularAlertaVencimiento({ estado: "EN_REVISION", fechaVencimientoLegal: iso });
    expect(alerta.severidad).toBe("PROXIMO");
    expect(alerta.diasRestantes).toBe(3);
  });

  it("vencimiento lejano → OK", () => {
    // Fecha lejana en el futuro
    const futuro = new Date();
    futuro.setFullYear(futuro.getFullYear() + 1);
    const alerta = calcularAlertaVencimiento({
      estado: "EN_REVISION",
      fechaVencimientoLegal: futuro.toISOString().split("T")[0],
    });
    expect(alerta.severidad).toBe("OK");
    expect(alerta.diasRestantes).toBeGreaterThan(5);
  });
});

// ---------------------------------------------------------------------------
// transicionarEstado
// ---------------------------------------------------------------------------

describe("transicionarEstado", () => {
  it("EN_PREPARACION → INGRESADO es válida", () => {
    expect(transicionarEstado("EN_PREPARACION", "INGRESADO")).toBe("INGRESADO");
  });

  it("INGRESADO → EN_REVISION es válida", () => {
    expect(transicionarEstado("INGRESADO", "EN_REVISION")).toBe("EN_REVISION");
  });

  it("EN_REVISION → OBSERVADO → RESPONDIDO → EN_REVISION (ciclo de observaciones)", () => {
    let estado = transicionarEstado("EN_REVISION", "OBSERVADO");
    estado = transicionarEstado(estado, "RESPONDIDO");
    estado = transicionarEstado(estado, "EN_REVISION");
    expect(estado).toBe("EN_REVISION");
  });

  it("APROBADO no puede transicionar → lanza PermisosError", () => {
    expect(() => transicionarEstado("APROBADO", "EN_REVISION")).toThrow(
      PermisosError,
    );
  });

  it("transición inválida lanza PermisosError", () => {
    expect(() => transicionarEstado("EN_PREPARACION", "APROBADO")).toThrow(
      PermisosError,
    );
  });
});

// ---------------------------------------------------------------------------
// calcularCompletitudExpediente
// ---------------------------------------------------------------------------

describe("calcularCompletitudExpediente", () => {
  const docs: DocumentoExpediente[] = [
    {
      id: "1",
      nombre: "Doc A",
      estado: "LISTO",
      generadoPorHerramienta: null,
      actualizadoEn: "",
    },
    {
      id: "2",
      nombre: "Doc B",
      estado: "PENDIENTE",
      generadoPorHerramienta: null,
      actualizadoEn: "",
    },
    {
      id: "3",
      nombre: "Doc C",
      estado: "ENTREGADO",
      generadoPorHerramienta: null,
      actualizadoEn: "",
    },
    {
      id: "4",
      nombre: "Doc D",
      estado: "PENDIENTE",
      generadoPorHerramienta: null,
      actualizadoEn: "",
    },
  ];

  it("2 de 4 listos = 50%", () => {
    expect(calcularCompletitudExpediente(docs)).toBe(50);
  });

  it("lista vacía = 0%", () => {
    expect(calcularCompletitudExpediente([])).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// expedienteListo
// ---------------------------------------------------------------------------

describe("expedienteListo", () => {
  it("todos LISTO → true", () => {
    const docs: DocumentoExpediente[] = [
      {
        id: "1",
        nombre: "A",
        estado: "LISTO",
        generadoPorHerramienta: null,
        actualizadoEn: "",
      },
      {
        id: "2",
        nombre: "B",
        estado: "ENTREGADO",
        generadoPorHerramienta: null,
        actualizadoEn: "",
      },
    ];
    expect(expedienteListo(docs)).toBe(true);
  });

  it("un doc PENDIENTE → false", () => {
    const docs: DocumentoExpediente[] = [
      {
        id: "1",
        nombre: "A",
        estado: "LISTO",
        generadoPorHerramienta: null,
        actualizadoEn: "",
      },
      {
        id: "2",
        nombre: "B",
        estado: "PENDIENTE",
        generadoPorHerramienta: null,
        actualizadoEn: "",
      },
    ];
    expect(expedienteListo(docs)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// tieneObservacionesAbiertas
// ---------------------------------------------------------------------------

describe("tieneObservacionesAbiertas", () => {
  const obs: ObservacionDOM[] = [
    {
      numero: 1,
      descripcion: "Obs 1",
      documentosAfectados: [],
      emitidaEn: "",
      respondidaEn: null,
      cerrada: true,
    },
    {
      numero: 2,
      descripcion: "Obs 2",
      documentosAfectados: [],
      emitidaEn: "",
      respondidaEn: null,
      cerrada: false,
    },
  ];

  it("hay una observación abierta → true", () => {
    expect(tieneObservacionesAbiertas(obs)).toBe(true);
  });

  it("todas cerradas → false", () => {
    const cerradas = obs.map((o) => ({ ...o, cerrada: true }));
    expect(tieneObservacionesAbiertas(cerradas)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// defaultExpedienteDOM
// ---------------------------------------------------------------------------

describe("defaultExpedienteDOM", () => {
  it("genera expediente con documentos del tipo solicitado", () => {
    const expediente = defaultExpedienteDOM(
      "proy-1",
      "org-1",
      "PERMISO_EDIFICACION",
      "uid-1",
    );
    expect(expediente.tipoPermiso).toBe("PERMISO_EDIFICACION");
    expect(expediente.estado).toBe("EN_PREPARACION");
    expect(expediente.documentos.length).toBeGreaterThan(0);
    expect(expediente.organizationId).toBe("org-1");
    expect(expediente.version).toBe(1);
  });

  it("todos los documentos inician en PENDIENTE", () => {
    const { documentos } = defaultExpedienteDOM("p", "o");
    expect(documentos.every((d) => d.estado === "PENDIENTE")).toBe(true);
  });
});
