import { describe, expect, it } from "vitest";
import {
  calcularTasasSUSESO,
  evaluarIPER,
  generarMatrizIPER,
  resumirAccidentes,
  type AccidenteRegistro,
} from "../sso";

describe("motor SSO: casos de cálculo manual", () => {
  it("calcula IF, IG e IIF según SUSESO OD N°585 con 2 accidentes, 10 días y 200.000 HH", () => {
    const resultado = calcularTasasSUSESO({
      accidentes: 2,
      diasPerdidos: 10,
      horasHombre: 200_000,
      trabajadoresPromedio: 100,
      periodoMeses: 2,
    });

    expect(resultado).toMatchObject({
      IF: 10,
      IG: 50,
      IIF: 0.5,
      TI: 2,
      accidentesPorMes: 1,
      resumen: {
        accidentes: 2,
        diasPerdidos: 10,
        horasHombre: 200_000,
        diasPerdidosPorAccidente: 5,
      },
    });
  });

  it("no calcula tasas SUSESO cuando las horas-hombre son cero", () => {
    const resultado = calcularTasasSUSESO({
      accidentes: 0,
      diasPerdidos: 0,
      horasHombre: 0,
    });

    expect(resultado.IF).toBe(0);
    expect(resultado.observaciones).toContain(
      "Horas-hombre debe ser mayor a 0 para calcular tasas.",
    );
  });

  it("multiplica probabilidad por consecuencia en la matriz IPER de referencia", () => {
    const resultado = evaluarIPER({ probabilidad: 3, consecuencia: 4 });

    expect(resultado.nivelRiesgo).toBe(12);
    expect(resultado.clasificacion).toBe("moderado");
  });

  it("genera las 25 combinaciones de la matriz IPER 5×5", () => {
    expect(generarMatrizIPER()).toHaveLength(25);
  });

  it("resume conteo y días por gravedad sin alterar los registros", () => {
    const accidentes: AccidenteRegistro[] = [
      {
        id: "A-1",
        fecha: "2026-01-01",
        tipo: "grave",
        diasPerdidos: 4,
        descripcion: "Caso de ejemplo",
        resuelto: false,
      },
      {
        id: "A-2",
        fecha: "2026-01-02",
        tipo: "fatal",
        diasPerdidos: 0,
        descripcion: "Caso de ejemplo",
        resuelto: false,
      },
    ];

    expect(resumirAccidentes(accidentes)).toEqual({
      total: 2,
      porGravedad: {
        leve: 0,
        grave: 1,
        fatal: 1,
        enfermedad_profesional: 0,
      },
      diasPerdidosTotal: 4,
      fatal: true,
    });
  });
});
