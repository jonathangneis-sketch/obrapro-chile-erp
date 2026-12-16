import { describe, it, expect } from "vitest";
import {
  calcularCostoDia,
  calcularDeltaImputacion,
  valorHoraOrdinaria,
  DIAS_MES_REMUNERACIONAL,
} from "@/lib/domain/hr/costoManoObra";
import {
  getTasaSIS,
  TASA_MUTUAL_BASICA,
  TASA_CESANTIA_EMPLEADOR_INDEFINIDO,
  TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO,
  resolverJornadaSemanalMaxima,
} from "@/lib/domain/hr/previredIndicadores";

/**
 * Costo de mano de obra imputable a partida.
 *
 * Esta pieza NO existía: la mano de obra nunca llegaba al costo de obra, así
 * que el "costo real" de una partida solo reflejaba materiales y maquinaria.
 * Los tests fijan tanto la aritmética como los criterios de negocio que la
 * justifican, para que un cambio futuro sea deliberado.
 */

const SUELDO = 900_000; // sueldo base mensual de referencia

describe("calcularCostoDia", () => {
  describe("qué días generan costo de obra", () => {
    it("un día presente genera costo", () => {
      expect(
        calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" }).total,
      ).toBeGreaterThan(0);
    });

    it("un día ausente no genera costo", () => {
      expect(
        calcularCostoDia({ sueldoBase: SUELDO, estado: "ausente" }).total,
      ).toBe(0);
    });

    it("licencia médica no se imputa a la obra (la paga la entidad previsional)", () => {
      expect(
        calcularCostoDia({ sueldoBase: SUELDO, estado: "licencia" }).total,
      ).toBe(0);
    });

    it("vacaciones no se imputan a la partida ejecutada ese día", () => {
      // El feriado es costo de la empresa, no de la partida en la que el
      // trabajador NO estuvo. Imputarlo distorsionaría el costo unitario.
      expect(
        calcularCostoDia({ sueldoBase: SUELDO, estado: "vacaciones" }).total,
      ).toBe(0);
    });

    it("sin sueldo base no inventa un costo", () => {
      expect(
        calcularCostoDia({ sueldoBase: 0, estado: "presente" }).total,
      ).toBe(0);
    });
  });

  describe("el costo NO es sueldoBase/30 — incluye leyes sociales del empleador", () => {
    it("supera el sueldo diario en la proporción de las cotizaciones patronales", () => {
      // Período fijo (jul-2026): el SIS se paga aparte y la reforma es 1 %.
      const r = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente", fecha: "2026-07-15" });
      const sueldoDia = SUELDO / DIAS_MES_REMUNERACIONAL;

      expect(r.sueldoDia).toBeCloseTo(sueldoDia, 6);
      expect(r.total).toBeGreaterThan(sueldoDia);

      const tasaEsperada =
        getTasaSIS("2026-07") +
        TASA_MUTUAL_BASICA +
        0.01 +
        TASA_CESANTIA_EMPLEADOR_INDEFINIDO;
      expect(r.leyesSociales).toBeCloseTo(sueldoDia * tasaEsperada, 6);
      expect(r.total).toBe(Math.round(sueldoDia * (1 + tasaEsperada)));
    });

    it("un contrato a plazo fijo cuesta más (AFC empleador 3% vs 2,4%)", () => {
      const indefinido = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        tipoContrato: "indefinido",
      });
      const plazoFijo = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        tipoContrato: "plazo_fijo",
      });
      expect(plazoFijo.total).toBeGreaterThan(indefinido.total);
      expect(TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO).toBeGreaterThan(
        TASA_CESANTIA_EMPLEADOR_INDEFINIDO,
      );
    });

    it("NO suma las cotizaciones del trabajador (saldrían del mismo sueldo)", () => {
      // Si se sumaran AFP (~11%) y salud (7%), el total superaría 1,2× el
      // sueldo diario. Eso sería doble conteo.
      const r = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" });
      expect(r.total).toBeLessThan((SUELDO / DIAS_MES_REMUNERACIONAL) * 1.1);
    });
  });

  describe("horas extraordinarias (Art. 32 CT)", () => {
    it("aplica el recargo mínimo del 50%", () => {
      const sinExtras = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
      });
      const conExtras = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        horasExtras: 2,
        fecha: "2026-10-23",
      });
      const valorHora = valorHoraOrdinaria(SUELDO, 42);
      expect(conExtras.sobresueldo).toBeCloseTo(2 * valorHora * 1.5, 6);
      expect(conExtras.total).toBeGreaterThan(sinExtras.total);
    });

    it("el sobresueldo también cotiza (es imponible)", () => {
      const r = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        horasExtras: 4,
        fecha: "2026-10-23",
      });
      const imponible = r.sueldoDia + r.sobresueldo;
      // oct-2026: reforma 3,5 % que ya incluye el SIS (no se suma aparte).
      const tasa =
        TASA_MUTUAL_BASICA +
        0.035 +
        TASA_CESANTIA_EMPLEADOR_INDEFINIDO;
      expect(r.leyesSociales).toBeCloseTo(imponible * tasa, 6);
    });

    it("horas extras negativas se ignoran", () => {
      const r = calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        horasExtras: -5,
      });
      expect(r.sobresueldo).toBe(0);
    });
  });

  describe("valor hora ordinaria", () => {
    it("resuelve la jornada máxima vigente según la fecha (Ley 21.561)", () => {
      const jornadaActual = resolverJornadaSemanalMaxima("2026-10-23");
      expect(valorHoraOrdinaria(SUELDO, jornadaActual)).toBeCloseTo(
        ((SUELDO / 30) * 28) / (jornadaActual * 4),
        6,
      );
    });

    it("respeta una jornada parcial pactada distinta", () => {
      const parcial = valorHoraOrdinaria(SUELDO, 20);
      expect(parcial).toBeGreaterThan(valorHoraOrdinaria(SUELDO, 42));
    });

    it("no divide por cero", () => {
      expect(valorHoraOrdinaria(SUELDO, 0)).toBe(0);
      expect(valorHoraOrdinaria(0, 42)).toBe(0);
    });
  });
});

describe("calcularDeltaImputacion — corregir asistencia no debe duplicar costo", () => {
  it("primer registro imputa el costo completo", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 0,
        partidaAnterior: undefined,
        costoNuevo: 32_000,
        partidaNueva: "p1",
      }),
    ).toEqual([{ partidaId: "p1", delta: 32_000 }]);
  });

  it("corregir presente → ausente REVIERTE el costo", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 32_000,
        partidaAnterior: "p1",
        costoNuevo: 0,
        partidaNueva: "p1",
      }),
    ).toEqual([{ partidaId: "p1", delta: -32_000 }]);
  });

  it("reguardar sin cambios no mueve nada (idempotente)", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 32_000,
        partidaAnterior: "p1",
        costoNuevo: 32_000,
        partidaNueva: "p1",
      }),
    ).toEqual([]);
  });

  it("cambiar de partida resta en la vieja y suma en la nueva", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 32_000,
        partidaAnterior: "p1",
        costoNuevo: 32_000,
        partidaNueva: "p2",
      }),
    ).toEqual([
      { partidaId: "p1", delta: -32_000 },
      { partidaId: "p2", delta: 32_000 },
    ]);
  });

  it("cambiar de partida Y de costo aplica ambos valores correctos", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 32_000,
        partidaAnterior: "p1",
        costoNuevo: 40_000,
        partidaNueva: "p2",
      }),
    ).toEqual([
      { partidaId: "p1", delta: -32_000 },
      { partidaId: "p2", delta: 40_000 },
    ]);
  });

  it("quitar la partida revierte sin imputar a ninguna otra", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 32_000,
        partidaAnterior: "p1",
        costoNuevo: 32_000,
        partidaNueva: undefined,
      }),
    ).toEqual([{ partidaId: "p1", delta: -32_000 }]);
  });

  it("un día sin partida en ambos extremos no genera movimientos", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 0,
        partidaAnterior: undefined,
        costoNuevo: 32_000,
        partidaNueva: undefined,
      }),
    ).toEqual([]);
  });
});

describe("calcularCostoDia — la tasa de leyes sociales depende del período (Ley 21.735)", () => {
  const tasaDe = (fecha: string) => {
    const r = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente", fecha });
    return r.leyesSociales / r.sueldoDia;
  };
  const afc = TASA_CESANTIA_EMPLEADOR_INDEFINIDO;

  it("antes de ago-2025: SIS + mutual + AFC, sin reforma", () => {
    expect(tasaDe("2025-07-31")).toBeCloseTo(getTasaSIS("2025-07") + TASA_MUTUAL_BASICA + afc, 9);
  });

  it("ago-2025 a jul-2026: se suma el 1 % de la reforma y el SIS sigue aparte", () => {
    expect(tasaDe("2025-08-01")).toBeCloseTo(getTasaSIS("2025-08") + TASA_MUTUAL_BASICA + 0.01 + afc, 9);
    expect(tasaDe("2026-07-31")).toBeCloseTo(getTasaSIS("2026-07") + TASA_MUTUAL_BASICA + 0.01 + afc, 9);
  });

  it("desde ago-2026: 3,5 % que ABSORBE el SIS (no se cuenta dos veces)", () => {
    expect(tasaDe("2026-08-01")).toBeCloseTo(TASA_MUTUAL_BASICA + 0.035 + afc, 9);
    expect(tasaDe("2027-07-31")).toBeCloseTo(TASA_MUTUAL_BASICA + 0.035 + afc, 9);
  });

  it("desde ago-2027 sube el escalón a 4,25 %", () => {
    expect(tasaDe("2027-08-01")).toBeCloseTo(TASA_MUTUAL_BASICA + 0.0425 + afc, 9);
  });
});
