import { describe, it, expect } from "vitest";
import {
  conciliarJornada,
  resumirConciliacion,
  type JornadaMarcada,
  type JornadaManual,
} from "@/lib/domain/hr/conciliacionJornada";

/**
 * Conciliación marcaje legal ↔ asistencia que paga (gap G-02).
 *
 * Fija el criterio: el marcaje manda en las HORAS (es la evidencia ante la DT),
 * el registro manual manda en la PARTIDA (el QR no puede conocerla), y las
 * diferencias se reportan en vez de resolverse en silencio.
 */

const marcaje = (over: Partial<JornadaMarcada> = {}): JornadaMarcada => ({
  horasOrdinarias: 8.4,
  horasExtra: 0,
  minutosAtraso: 0,
  estadoJornada: "completa",
  ...over,
});

const manual = (over: Partial<JornadaManual> = {}): JornadaManual => ({
  estado: "presente",
  horasOrdinarias: 8.4,
  horasExtras: 0,
  atrasoMinutos: 0,
  partidaId: "p1",
  ...over,
});

describe("conciliarJornada", () => {
  describe("el marcaje manda en las horas", () => {
    it("cuando coinciden, no hay discrepancias", () => {
      const r = conciliarJornada(marcaje(), manual());
      expect(r.discrepancias).toHaveLength(0);
      expect(r.requiereRevision).toBe(false);
      expect(r.respaldadaPorMarcaje).toBe(true);
      expect(r.horasOrdinarias).toBe(8.4);
    });

    it("si difieren, PREVALECE el marcaje y se reporta", () => {
      // El capataz anotó 9 horas; el marcaje dice 8,4.
      const r = conciliarJornada(marcaje({ horasOrdinarias: 8.4 }), manual({ horasOrdinarias: 9 }));
      expect(r.horasOrdinarias).toBe(8.4); // gana el marcaje
      expect(r.discrepancias.some((d) => d.tipo === "horas_ordinarias")).toBe(true);
      expect(r.requiereRevision).toBe(true);
    });

    it("lo mismo con las horas extraordinarias", () => {
      const r = conciliarJornada(marcaje({ horasExtra: 2 }), manual({ horasExtras: 4 }));
      expect(r.horasExtras).toBe(2);
      expect(r.discrepancias.some((d) => d.tipo === "horas_extras")).toBe(true);
    });

    it("ignora diferencias menores a 3 minutos (ruido de redondeo)", () => {
      const r = conciliarJornada(marcaje({ horasOrdinarias: 8.4 }), manual({ horasOrdinarias: 8.42 }));
      expect(r.discrepancias).toHaveLength(0);
    });
  });

  describe("la partida solo puede venir del registro manual", () => {
    it("conserva la partida del capataz", () => {
      expect(conciliarJornada(marcaje(), manual({ partidaId: "p9" })).partidaId).toBe("p9");
    });

    it("marcaje sin registro manual → no se puede imputar costo", () => {
      const r = conciliarJornada(marcaje(), null);
      expect(r.partidaId).toBeUndefined();
      expect(r.discrepancias.some((d) => d.tipo === "sin_registro_manual")).toBe(true);
      expect(r.requiereRevision).toBe(true);
      // Las horas sí valen: existen y están respaldadas.
      expect(r.horasOrdinarias).toBe(8.4);
      expect(r.respaldadaPorMarcaje).toBe(true);
    });
  });

  describe("día presente SIN marcaje — el caso legalmente delicado", () => {
    it("se permite pero queda marcado para revisión", () => {
      const r = conciliarJornada(null, manual({ horasOrdinarias: 8 }));
      expect(r.horasOrdinarias).toBe(8);
      expect(r.respaldadaPorMarcaje).toBe(false);
      expect(r.discrepancias.some((d) => d.tipo === "sin_marcaje")).toBe(true);
      expect(r.requiereRevision).toBe(true);
    });

    it("un día ausente sin marcaje NO requiere revisión (es lo esperable)", () => {
      const r = conciliarJornada(null, manual({ estado: "ausente", horasOrdinarias: 0 }));
      expect(r.requiereRevision).toBe(false);
      expect(r.discrepancias).toHaveLength(0);
    });
  });

  describe("justificaciones administrativas", () => {
    it("licencia médica manda sobre el marcaje y no genera horas", () => {
      // Puede haber marcaje (el trabajador pasó a dejar la licencia) pero el
      // día no se trabaja ni se costea a la obra.
      const r = conciliarJornada(marcaje(), manual({ estado: "licencia" }));
      expect(r.estado).toBe("licencia");
      expect(r.horasOrdinarias).toBe(0);
      expect(r.requiereRevision).toBe(false);
      expect(r.discrepancias.some((d) => d.severidad === "info")).toBe(true);
    });

    it("vacaciones se tratan igual", () => {
      const r = conciliarJornada(marcaje(), manual({ estado: "vacaciones" }));
      expect(r.estado).toBe("vacaciones");
      expect(r.horasOrdinarias).toBe(0);
      expect(r.requiereRevision).toBe(false);
    });

    it("una contradicción real SÍ requiere revisión", () => {
      // El marcaje dice que estuvo; el capataz lo marcó ausente. Eso no es una
      // justificación, es una contradicción.
      const r = conciliarJornada(marcaje({ estadoJornada: "completa" }), manual({ estado: "ausente" }));
      expect(r.discrepancias.some((d) => d.tipo === "estado" && d.severidad === "revisar")).toBe(true);
      expect(r.requiereRevision).toBe(true);
    });
  });

  describe("anomalías del marcaje", () => {
    it("fuera de geocerca es BLOQUEANTE", () => {
      const r = conciliarJornada(marcaje({ anomalias: ["fuera_geocerca"] }), manual());
      const d = r.discrepancias.find((x) => x.tipo === "anomalia_marcaje");
      expect(d?.severidad).toBe("bloqueante");
      expect(r.requiereRevision).toBe(true);
    });

    it("otras anomalías solo piden revisión", () => {
      const r = conciliarJornada(marcaje({ anomalias: ["marcaje_doble"] }), manual());
      const d = r.discrepancias.find((x) => x.tipo === "anomalia_marcaje");
      expect(d?.severidad).toBe("revisar");
    });
  });

  describe("bordes", () => {
    it("sin marcaje ni registro no inventa nada", () => {
      const r = conciliarJornada(null, null);
      expect(r.horasOrdinarias).toBe(0);
      expect(r.estado).toBe("ausente");
      expect(r.requiereRevision).toBe(false);
    });

    it("el atraso se reporta como info, no bloquea la liquidación", () => {
      const r = conciliarJornada(marcaje({ minutosAtraso: 30 }), manual({ atrasoMinutos: 0 }));
      const d = r.discrepancias.find((x) => x.tipo === "atraso");
      expect(d?.severidad).toBe("info");
      expect(r.atrasoMinutos).toBe(30);
    });
  });
});

describe("resumirConciliacion", () => {
  it("cuenta respaldadas, sin respaldo, a revisar y bloqueantes", () => {
    const jornadas = [
      conciliarJornada(marcaje(), manual()),                                  // ok
      conciliarJornada(null, manual()),                                       // sin respaldo
      conciliarJornada(marcaje({ anomalias: ["fuera_geocerca"] }), manual()), // bloqueante
    ];
    const r = resumirConciliacion(jornadas);
    expect(r.total).toBe(3);
    expect(r.conRespaldo).toBe(2);
    expect(r.sinRespaldo).toBe(1);
    expect(r.requierenRevision).toBe(2);
    expect(r.bloqueantes).toBe(1);
  });
});
