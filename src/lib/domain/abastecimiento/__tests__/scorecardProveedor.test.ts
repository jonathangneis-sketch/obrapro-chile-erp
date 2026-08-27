/**
 * Scorecard de proveedores — pruebas.
 *
 * Las propiedades que importan aquí son las que evitan que el score engañe:
 * que un proveedor con una sola entrega no aparezca como el mejor de todos,
 * que un proveedor nuevo no quede condenado por falta de historial, y que
 * recibir 999 de 1.000 no se cuente igual que recibir 1 de 1.000.
 */
import { describe, it, expect } from "vitest";
import {
  calcularScorecard,
  rankearProveedores,
  MUESTRAS_MINIMAS_CONFIABLE,
  TOLERANCIA_ATRASO_DIAS,
  type RecepcionMedible,
} from "@/lib/domain/abastecimiento/scorecardProveedor";

const d = (iso: string) => new Date(iso);

function recepcion(
  proveedorId: string,
  comprometida: string | null,
  recibida: string | null,
  pedida = 100,
  recibidaCant = 100,
): RecepcionMedible {
  return {
    ocId: `oc-${Math.random()}`,
    proveedorId,
    fechaComprometida: comprometida ? d(comprometida) : null,
    fechaRecepcion: recibida ? d(recibida) : null,
    cantidadPedida: pedida,
    cantidadRecibida: recibidaCant,
  };
}

describe("calcularScorecard — cumplimiento de plazo", () => {
  it("cuenta como cumplida la entrega recibida antes de la fecha comprometida", () => {
    const s = calcularScorecard("p1", [
      recepcion("p1", "2026-08-10", "2026-08-08"),
    ]);

    expect(s.entregasATiempo).toBe(1);
    expect(s.metricas.find((m) => m.clave === "cumplimiento_plazo")?.valor).toBe(100);
  });

  it("tolera un día de atraso sin contarlo como incumplimiento", () => {
    // Un camión que llega a las 8 AM del día siguiente no es un incumplimiento.
    const s = calcularScorecard("p1", [
      recepcion("p1", "2026-08-10", "2026-08-11"),
    ]);

    expect(s.entregasATiempo).toBe(1);
    expect(s.diasAtrasoPromedio).toBe(0);
    expect(TOLERANCIA_ATRASO_DIAS).toBe(1);
  });

  it("cuenta como atraso lo que excede la tolerancia y reporta el promedio", () => {
    const s = calcularScorecard("p1", [
      recepcion("p1", "2026-08-10", "2026-08-20"), // 10 días
      recepcion("p1", "2026-08-10", "2026-08-14"), // 4 días
      recepcion("p1", "2026-08-10", "2026-08-10"), // a tiempo
    ]);

    expect(s.entregasATiempo).toBe(1);
    expect(s.diasAtrasoPromedio).toBe(7);
    expect(s.peorAtrasoDias).toBe(10);
    expect(s.metricas.find((m) => m.clave === "cumplimiento_plazo")?.valor).toBeCloseTo(33.3, 1);
  });

  it("ignora recepciones sin fecha comprometida en la métrica de plazo", () => {
    const s = calcularScorecard("p1", [
      recepcion("p1", null, "2026-08-20"),
      recepcion("p1", "2026-08-10", "2026-08-09"),
    ]);

    expect(s.entregasConFechaComparable).toBe(1);
    expect(s.metricas.find((m) => m.clave === "cumplimiento_plazo")?.valor).toBe(100);
  });

  it("no penaliza el plazo cuando ninguna recepción tiene fechas comparables", () => {
    // Sin evidencia, la métrica no entra al ponderado en vez de puntuar 0.
    const s = calcularScorecard("p1", [recepcion("p1", null, null)], 5);

    expect(s.metricas.find((m) => m.clave === "cumplimiento_plazo")?.muestras).toBe(0);
    // Solo pesan completitud (100) y calidad (100) → score 100.
    expect(s.scoreGlobal).toBe(100);
  });
});

describe("calcularScorecard — completitud", () => {
  it("mide sobre cantidades, no sobre número de OC incompletas", () => {
    // Recibir 999 de 1.000 no es lo mismo que recibir 1 de 1.000, aunque
    // ambas sean "una OC incompleta".
    const casiCompleto = calcularScorecard("p1", [
      recepcion("p1", null, null, 1_000, 999),
    ]);
    const casiNada = calcularScorecard("p2", [
      recepcion("p2", null, null, 1_000, 1),
    ]);

    expect(casiCompleto.metricas.find((m) => m.clave === "completitud")?.valor).toBeCloseTo(99.9, 1);
    expect(casiNada.metricas.find((m) => m.clave === "completitud")?.valor).toBeCloseTo(0.1, 1);
  });

  it("acumula cantidades entre varias recepciones", () => {
    const s = calcularScorecard("p1", [
      recepcion("p1", null, null, 100, 50),
      recepcion("p1", null, null, 100, 100),
    ]);

    expect(s.metricas.find((m) => m.clave === "completitud")?.valor).toBe(75);
  });

  it("no premia recibir de más: la sobre-recepción se topa en lo pedido", () => {
    const s = calcularScorecard("p1", [
      recepcion("p1", null, null, 100, 500),
    ]);

    expect(s.metricas.find((m) => m.clave === "completitud")?.valor).toBe(100);
  });

  it("trata una cantidad recibida negativa como cero", () => {
    const s = calcularScorecard("p1", [recepcion("p1", null, null, 100, -50)]);
    expect(s.metricas.find((m) => m.clave === "completitud")?.valor).toBe(0);
  });
});

describe("calcularScorecard — calidad manual", () => {
  it("convierte el rating 1–5 a base 100", () => {
    const s = calcularScorecard("p1", [recepcion("p1", null, null)], 4);
    expect(s.metricas.find((m) => m.clave === "calidad")?.valor).toBe(80);
  });

  it("omite la calidad del ponderado si nunca se calificó a mano", () => {
    // Inventar un 3/5 y ponderarlo al 20% distorsionaría a todo proveedor
    // que nunca fue calificado.
    const s = calcularScorecard("p1", [recepcion("p1", "2026-08-10", "2026-08-10")]);

    expect(s.metricas.find((m) => m.clave === "calidad")?.muestras).toBe(0);
    // Plazo 100 y completitud 100, sin calidad → 100, no 80.
    expect(s.scoreGlobal).toBe(100);
  });

  it("una calidad baja arrastra el score global aunque cumpla plazo y cantidad", () => {
    const s = calcularScorecard("p1", [recepcion("p1", "2026-08-10", "2026-08-10")], 1);
    expect(s.scoreGlobal).toBeLessThan(100);
    expect(s.scoreGlobal).toBeGreaterThan(70);
  });
});

describe("calcularScorecard — confiabilidad del dato", () => {
  it("marca sin_datos al proveedor sin recepciones", () => {
    const s = calcularScorecard("p1", []);
    expect(s.confiabilidad).toBe("sin_datos");
    expect(s.scoreGlobal).toBe(0);
    expect(s.resumen).toContain("Sin recepciones");
  });

  it("marca preliminar bajo el mínimo de muestras", () => {
    const s = calcularScorecard("p1", [recepcion("p1", "2026-08-10", "2026-08-10")]);
    expect(s.confiabilidad).toBe("preliminar");
    expect(s.resumen).toContain("Preliminar");
  });

  it("marca confiable a partir del mínimo de muestras", () => {
    const recepciones = Array.from({ length: MUESTRAS_MINIMAS_CONFIABLE }, () =>
      recepcion("p1", "2026-08-10", "2026-08-10"),
    );
    const s = calcularScorecard("p1", recepciones);

    expect(s.confiabilidad).toBe("confiable");
    expect(s.resumen).toContain(`Sobre ${MUESTRAS_MINIMAS_CONFIABLE} recepciones`);
  });

  it("un 100% con una sola entrega queda marcado como preliminar, no como excelente", () => {
    // El engaño clásico del scorecard: una casualidad presentada como dato.
    const s = calcularScorecard("p1", [recepcion("p1", "2026-08-10", "2026-08-09")]);
    expect(s.scoreGlobal).toBe(100);
    expect(s.confiabilidad).toBe("preliminar");
  });
});

describe("calcularScorecard — aislamiento entre proveedores", () => {
  it("solo considera las recepciones del proveedor consultado", () => {
    const recepciones = [
      recepcion("p1", "2026-08-10", "2026-08-10"),
      recepcion("p2", "2026-08-10", "2026-09-30"), // desastre ajeno
    ];

    const s = calcularScorecard("p1", recepciones);
    expect(s.totalRecepciones).toBe(1);
    expect(s.scoreGlobal).toBe(100);
  });

  it("expone el equivalente en estrellas para la UI existente", () => {
    const s = calcularScorecard("p1", [recepcion("p1", "2026-08-10", "2026-08-10")]);
    expect(s.scoreEstrellas).toBe(5);
  });
});

describe("rankearProveedores", () => {
  const recepciones: RecepcionMedible[] = [
    recepcion("bueno", "2026-08-10", "2026-08-10", 100, 100),
    recepcion("bueno", "2026-08-12", "2026-08-12", 100, 100),
    recepcion("bueno", "2026-08-14", "2026-08-14", 100, 100),
    recepcion("malo", "2026-08-10", "2026-09-10", 100, 40),
    recepcion("malo", "2026-08-12", "2026-09-12", 100, 50),
    recepcion("malo", "2026-08-14", "2026-09-14", 100, 60),
  ];

  it("ordena de mejor a peor desempeño", () => {
    const ranking = rankearProveedores(
      [{ id: "malo" }, { id: "bueno" }],
      recepciones,
    );

    expect(ranking[0].proveedorId).toBe("bueno");
    expect(ranking[1].proveedorId).toBe("malo");
  });

  it("deja al final a los proveedores sin datos, no los trata como los peores", () => {
    // Un proveedor nuevo no tiene mal historial: no tiene historial. Ordenarlo
    // como el peor lo condenaría a no ser elegido nunca.
    const ranking = rankearProveedores(
      [{ id: "nuevo" }, { id: "malo" }, { id: "bueno" }],
      recepciones,
    );

    expect(ranking.map((r) => r.proveedorId)).toEqual(["bueno", "malo", "nuevo"]);
    expect(ranking[2].confiabilidad).toBe("sin_datos");
  });

  it("incorpora la evaluación manual de cada proveedor al ranking", () => {
    const sinManual = rankearProveedores([{ id: "bueno" }], recepciones)[0];
    const conManualMala = rankearProveedores(
      [{ id: "bueno", evaluacionManual: 1 }],
      recepciones,
    )[0];

    expect(conManualMala.scoreGlobal).toBeLessThan(sinManual.scoreGlobal);
  });

  it("devuelve un scorecard por proveedor, sin perder ninguno", () => {
    const ranking = rankearProveedores(
      [{ id: "a" }, { id: "b" }, { id: "c" }],
      [],
    );
    expect(ranking).toHaveLength(3);
  });
});
