/**
 * CONCILIACIÓN MARCAJE ↔ REGISTRO MANUAL — cobertura de un módulo que no tenía
 * ninguna.
 *
 * POR QUÉ IMPORTA QUE ESTÉ PROBADO
 * --------------------------------
 * Este módulo resuelve el conflicto entre las dos versiones que ObraPro guarda
 * del mismo día: el marcaje QR —que tiene respaldo legal ante la Dirección del
 * Trabajo (Res. Ex. N°38: timestamp de servidor, cadena de hashes, geocerca)— y
 * lo que el capataz digitó a mano, que es lo que termina pagando.
 *
 * Su criterio no es una preferencia de estilo, es la postura de la empresa ante
 * una fiscalización:
 *
 *   · el marcaje manda en las HORAS (es la evidencia acreditable),
 *   · el registro manual manda en la PARTIDA (el QR no sabe en qué partida se
 *     trabajó),
 *   · y las diferencias se REPORTAN en vez de resolverse en silencio.
 *
 * Si ese criterio se invirtiera por accidente, el sistema pagaría horas que no
 * puede acreditar y nadie lo notaría: la pantalla se vería igual. Era uno de
 * los cuatro módulos de dominio sin tests.
 *
 * OJO CON LOS NOMBRES DE CAMPO
 * ----------------------------
 * El módulo documenta que las dos fuentes nombran distinto lo mismo:
 * `horasExtra`/`horasExtras` y `minutosAtraso`/`atrasoMinutos`. Varios tests de
 * abajo existen precisamente para fijar que el mapeo no se cruce.
 */
import { describe, it, expect } from "vitest";
import {
  conciliarJornada,
  resumirPeriodoParaLiquidacion,
  resumirConciliacion,
  type JornadaMarcada,
  type JornadaManual,
  type DiaJornadaPeriodo,
} from "../conciliacionJornada";

const marcaje = (p: Partial<JornadaMarcada> = {}): JornadaMarcada => ({
  horasOrdinarias: 8,
  horasExtra: 0,
  minutosAtraso: 0,
  estadoJornada: "completa",
  ...p,
});

const manual = (p: Partial<JornadaManual> = {}): JornadaManual => ({
  estado: "presente",
  horasOrdinarias: 8,
  horasExtras: 0,
  atrasoMinutos: 0,
  partidaId: "part-01",
  ...p,
});

describe("conciliarJornada — día sin ninguna de las dos fuentes", () => {
  it("no inventa un día: queda ausente, en cero y sin revisión pendiente", () => {
    const c = conciliarJornada(null, null);
    expect(c).toEqual({
      horasOrdinarias: 0,
      horasExtras: 0,
      atrasoMinutos: 0,
      estado: "ausente",
      respaldadaPorMarcaje: false,
      discrepancias: [],
      requiereRevision: false,
    });
  });
});

describe("conciliarJornada — solo registro manual, sin marcaje", () => {
  it("paga lo digitado pero deja constancia de que nada lo respalda", () => {
    // Es el caso legalmente delicado: se paga un día que el sistema no puede
    // acreditar. Se permite (falla del equipo, trabajo fuera de faena) pero
    // queda marcado para que alguien se haga responsable.
    const c = conciliarJornada(null, manual({ horasOrdinarias: 9 }));
    expect(c.horasOrdinarias).toBe(9);
    expect(c.respaldadaPorMarcaje).toBe(false);
    expect(c.requiereRevision).toBe(true);
    expect(c.discrepancias.map((d) => d.tipo)).toContain("sin_marcaje");
  });

  it("conserva la partida: es el único dato que solo el capataz tiene", () => {
    const c = conciliarJornada(null, manual({ partidaId: "part-77" }));
    expect(c.partidaId).toBe("part-77");
  });

  it("una ausencia sin marcaje no necesita revisión — no hay nada que acreditar", () => {
    const c = conciliarJornada(null, manual({ estado: "ausente", horasOrdinarias: 0 }));
    expect(c.requiereRevision).toBe(false);
    expect(c.discrepancias).toHaveLength(0);
  });

  it("una licencia sin marcaje tampoco levanta alarma", () => {
    const c = conciliarJornada(null, manual({ estado: "licencia", horasOrdinarias: 0 }));
    expect(c.estado).toBe("licencia");
    expect(c.requiereRevision).toBe(false);
  });
});

describe("conciliarJornada — solo marcaje, sin registro manual", () => {
  it("acredita las horas pero avisa que no se pueden imputar a costo", () => {
    const c = conciliarJornada(marcaje({ horasOrdinarias: 8, horasExtra: 2 }), null);
    expect(c.horasOrdinarias).toBe(8);
    expect(c.horasExtras).toBe(2);
    expect(c.respaldadaPorMarcaje).toBe(true);
    expect(c.partidaId).toBeUndefined();
    expect(c.requiereRevision).toBe(true);
    expect(c.discrepancias.map((d) => d.tipo)).toContain("sin_registro_manual");
  });

  it("un marcaje de ausencia se traduce a estado ausente", () => {
    const c = conciliarJornada(marcaje({ estadoJornada: "ausente", horasOrdinarias: 0 }), null);
    expect(c.estado).toBe("ausente");
  });
});

describe("conciliarJornada — el marcaje manda en las horas", () => {
  it("cuando difieren, prevalecen las horas del marcaje y se reporta la diferencia", () => {
    // Ésta es LA regla del módulo. Si se invirtiera, el marcaje sería
    // decorativo y se pagarían horas no acreditables.
    const c = conciliarJornada(
      marcaje({ horasOrdinarias: 8 }),
      manual({ horasOrdinarias: 10 }),
    );
    expect(c.horasOrdinarias).toBe(8);
    const d = c.discrepancias.find((x) => x.tipo === "horas_ordinarias");
    expect(d?.valorMarcaje).toBe(8);
    expect(d?.valorManual).toBe(10);
    expect(c.requiereRevision).toBe(true);
  });

  it("lo mismo con las horas extraordinarias, pese al cambio de nombre del campo", () => {
    // `horasExtra` en el marcaje, `horasExtras` en el manual: si el mapeo se
    // cruzara, las extras se compararían contra el campo equivocado.
    const c = conciliarJornada(
      marcaje({ horasExtra: 1 }),
      manual({ horasExtras: 3 }),
    );
    expect(c.horasExtras).toBe(1);
    const d = c.discrepancias.find((x) => x.tipo === "horas_extras");
    expect(d?.valorMarcaje).toBe(1);
    expect(d?.valorManual).toBe(3);
  });

  it("toma la partida del registro manual aunque las horas vengan del marcaje", () => {
    const c = conciliarJornada(marcaje(), manual({ partidaId: "part-42" }));
    expect(c.partidaId).toBe("part-42");
    expect(c.respaldadaPorMarcaje).toBe(true);
  });

  it("si coinciden, no reporta nada y el día queda limpio", () => {
    const c = conciliarJornada(marcaje(), manual());
    expect(c.discrepancias).toHaveLength(0);
    expect(c.requiereRevision).toBe(false);
  });
});

describe("conciliarJornada — tolerancias", () => {
  it("ignora una diferencia de horas menor a tres minutos", () => {
    // Ruido de redondeo entre dos formas de calcular la misma jornada. Reportarlo
    // llenaría el panel de falsos positivos y nadie miraría los reales.
    const c = conciliarJornada(
      marcaje({ horasOrdinarias: 8 }),
      manual({ horasOrdinarias: 8.04 }),
    );
    expect(c.discrepancias).toHaveLength(0);
  });

  it("sí reporta cuando la diferencia supera la tolerancia", () => {
    const c = conciliarJornada(
      marcaje({ horasOrdinarias: 8 }),
      manual({ horasOrdinarias: 8.5 }),
    );
    expect(c.discrepancias.map((d) => d.tipo)).toContain("horas_ordinarias");
  });

  it("ignora hasta cinco minutos de diferencia en el atraso", () => {
    const c = conciliarJornada(
      marcaje({ minutosAtraso: 10 }),
      manual({ atrasoMinutos: 14 }),
    );
    expect(c.discrepancias).toHaveLength(0);
  });

  it("un atraso discrepante se informa pero no bloquea la liquidación", () => {
    const c = conciliarJornada(
      marcaje({ minutosAtraso: 10 }),
      manual({ atrasoMinutos: 40 }),
    );
    const d = c.discrepancias.find((x) => x.tipo === "atraso");
    expect(d?.severidad).toBe("info");
    expect(c.requiereRevision).toBe(false);
  });

  it("no compara un campo que el capataz no llenó", () => {
    const c = conciliarJornada(
      marcaje({ horasOrdinarias: 8, horasExtra: 2, minutosAtraso: 15 }),
      { estado: "presente", partidaId: "part-01" },
    );
    expect(c.discrepancias).toHaveLength(0);
    expect(c.horasExtras).toBe(2);
  });
});

describe("conciliarJornada — justificaciones administrativas", () => {
  it("una licencia manda sobre el marcaje y deja el día en cero horas", () => {
    // El marcaje no puede conocer una licencia médica. Si las horas marcadas
    // ganaran, se pagaría como trabajado un día que paga la entidad previsional.
    const c = conciliarJornada(marcaje({ horasOrdinarias: 8 }), manual({ estado: "licencia" }));
    expect(c.estado).toBe("licencia");
    expect(c.horasOrdinarias).toBe(0);
    expect(c.horasExtras).toBe(0);
    expect(c.requiereRevision).toBe(false);
  });

  it("vacaciones se comporta igual y se marca como informativo, no como conflicto", () => {
    const c = conciliarJornada(marcaje(), manual({ estado: "vacaciones" }));
    expect(c.estado).toBe("vacaciones");
    expect(c.horasOrdinarias).toBe(0);
    const d = c.discrepancias.find((x) => x.tipo === "estado");
    expect(d?.severidad).toBe("info");
  });

  it("un día justificado conserva su partida y su respaldo", () => {
    const c = conciliarJornada(marcaje(), manual({ estado: "vacaciones", partidaId: "part-09" }));
    expect(c.partidaId).toBe("part-09");
    expect(c.respaldadaPorMarcaje).toBe(true);
  });

  it("una contradicción real sí exige revisión", () => {
    // El marcaje dice que la persona estuvo; el capataz la anotó ausente. Eso
    // no es una justificación administrativa, es un conflicto.
    const c = conciliarJornada(marcaje({ estadoJornada: "completa" }), manual({ estado: "ausente" }));
    const d = c.discrepancias.find((x) => x.tipo === "estado");
    expect(d?.severidad).toBe("revisar");
    expect(c.requiereRevision).toBe(true);
  });
});

describe("conciliarJornada — anomalías del marcaje", () => {
  it("un marcaje fuera de la geocerca bloquea", () => {
    // Es la anomalía que más se usa para impugnar un registro de asistencia.
    const c = conciliarJornada(marcaje({ anomalias: ["fuera_geocerca"] }), manual());
    const d = c.discrepancias.find((x) => x.tipo === "anomalia_marcaje");
    expect(d?.severidad).toBe("bloqueante");
    expect(c.requiereRevision).toBe(true);
  });

  it("otras anomalías piden revisión sin llegar a bloquear", () => {
    const c = conciliarJornada(marcaje({ anomalias: ["sin_salida"] }), manual());
    const d = c.discrepancias.find((x) => x.tipo === "anomalia_marcaje");
    expect(d?.severidad).toBe("revisar");
  });

  it("reporta todas las anomalías, no solo la primera", () => {
    const c = conciliarJornada(
      marcaje({ anomalias: ["sin_salida", "fuera_geocerca"] }),
      manual(),
    );
    expect(c.discrepancias.filter((d) => d.tipo === "anomalia_marcaje")).toHaveLength(2);
  });

  it("una lista de anomalías vacía no genera ruido", () => {
    const c = conciliarJornada(marcaje({ anomalias: [] }), manual());
    expect(c.discrepancias).toHaveLength(0);
  });
});

describe("resumirPeriodoParaLiquidacion", () => {
  const dia = (fecha: string, p: Partial<JornadaMarcada> = {}): DiaJornadaPeriodo => ({
    fecha,
    jornada: marcaje(p),
  });

  it("clasifica los días por estado del marcaje", () => {
    const r = resumirPeriodoParaLiquidacion([
      dia("2026-06-01", { estadoJornada: "completa" }),
      dia("2026-06-02", { estadoJornada: "parcial" }),
      dia("2026-06-03", { estadoJornada: "ausente" }),
      dia("2026-06-04", { estadoJornada: "justificada" }),
    ]);
    expect(r.diasConMarcaje).toBe(4);
    expect(r.diasCompletos).toBe(1);
    expect(r.diasParciales).toBe(1);
    expect(r.diasAusentes).toBe(1);
    expect(r.diasJustificados).toBe(1);
  });

  it("un día ausente no cuenta como trabajado aunque tenga marcaje", () => {
    // Un marcaje suelto sin salida puede quedar como "ausente": sumarlo a los
    // días trabajados inflaría el prorrateo del sueldo base.
    const r = resumirPeriodoParaLiquidacion([
      dia("2026-06-01", { estadoJornada: "completa" }),
      dia("2026-06-02", { estadoJornada: "parcial" }),
      dia("2026-06-03", { estadoJornada: "justificada" }),
      dia("2026-06-04", { estadoJornada: "ausente" }),
    ]);
    expect(r.diasTrabajadosSugeridos).toBe(3);
  });

  it("suma horas ordinarias del periodo y solo las horas extra APROBADAS", () => {
    const r = resumirPeriodoParaLiquidacion([
      { ...dia("2026-06-01", { horasOrdinarias: 8, horasExtra: 2 }), estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 },
      { ...dia("2026-06-02", { horasOrdinarias: 7.5, horasExtra: 1.5 }), estadoHorasExtra: "aprobado", horasExtraAprobadas: 1 },
    ]);
    expect(r.horasOrdinariasTotales).toBe(15.5);
    expect(r.horasExtrasTotales).toBe(3);
    expect(r.horasExtrasPendientes).toBe(0);
  });

  it("las horas extra pendientes o rechazadas NO se sugieren para pagar", () => {
    // Antes se sumaban las 12 h marcadas aunque RR.HH. hubiera rechazado 8.
    const r = resumirPeriodoParaLiquidacion([
      { ...dia("2026-06-01", { horasExtra: 4 }), estadoHorasExtra: "aprobado", horasExtraAprobadas: 4 },
      { ...dia("2026-06-02", { horasExtra: 8 }), estadoHorasExtra: "rechazado", horasExtraAprobadas: 0 },
      dia("2026-06-03", { horasExtra: 3 }), // sin decisión = pendiente
    ]);
    expect(r.horasExtrasTotales).toBe(4);
    expect(r.horasExtrasPendientes).toBe(3);
  });

  it("nunca aprueba más horas que las marcadas", () => {
    const r = resumirPeriodoParaLiquidacion([
      { ...dia("2026-06-01", { horasExtra: 2 }), estadoHorasExtra: "aprobado", horasExtraAprobadas: 9 },
    ]);
    expect(r.horasExtrasTotales).toBe(2);
  });

  it("redondea a dos decimales para no arrastrar error de coma flotante", () => {
    const r = resumirPeriodoParaLiquidacion([
      dia("2026-06-01", { horasOrdinarias: 0.1 }),
      dia("2026-06-02", { horasOrdinarias: 0.2 }),
    ]);
    expect(r.horasOrdinariasTotales).toBe(0.3);
  });

  it("lista las fechas con anomalía bloqueante para poder ir a revisarlas", () => {
    const r = resumirPeriodoParaLiquidacion([
      dia("2026-06-01", { anomalias: ["fuera_geocerca"] }),
      dia("2026-06-02", { anomalias: ["sin_salida"] }),
      dia("2026-06-03"),
    ]);
    expect(r.diasConAnomalias).toBe(2);
    expect(r.fechasConAnomaliaBloqueante).toEqual(["2026-06-01"]);
  });

  it("un periodo sin marcajes devuelve todo en cero, sin reventar", () => {
    const r = resumirPeriodoParaLiquidacion([]);
    expect(r.diasConMarcaje).toBe(0);
    expect(r.diasTrabajadosSugeridos).toBe(0);
    expect(r.horasOrdinariasTotales).toBe(0);
    expect(r.fechasConAnomaliaBloqueante).toEqual([]);
  });
});

describe("resumirConciliacion", () => {
  it("cuenta respaldo, revisiones y bloqueos del panel del día", () => {
    const jornadas = [
      conciliarJornada(marcaje(), manual()),                               // limpia
      conciliarJornada(null, manual()),                                    // sin respaldo, revisar
      conciliarJornada(marcaje({ anomalias: ["fuera_geocerca"] }), manual()), // bloqueante
    ];
    const r = resumirConciliacion(jornadas);
    expect(r.total).toBe(3);
    expect(r.conRespaldo).toBe(2);
    expect(r.sinRespaldo).toBe(1);
    expect(r.requierenRevision).toBe(2);
    expect(r.bloqueantes).toBe(1);
  });

  it("una lista vacía devuelve todo en cero", () => {
    expect(resumirConciliacion([])).toEqual({
      total: 0, conRespaldo: 0, sinRespaldo: 0, requierenRevision: 0, bloqueantes: 0,
    });
  });
});
