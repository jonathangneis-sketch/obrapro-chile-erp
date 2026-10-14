import { describe, expect, it } from "vitest";
import {
  calcularPpc,
  desplazarSemana,
  incumplidas,
  paretoCausas,
  semanaLean,
  semanaPorDefecto,
  validarCausas,
} from "../ppc";
import type { TarjetaPlan } from "../tipos";

const t = (id: string, estado: TarjetaPlan["estado"], fin: string | undefined, extra: Partial<TarjetaPlan> = {}): TarjetaPlan => ({
  id,
  nombreTarea: `Tarea ${id}`,
  estado,
  fechaFinPropuesta: fin,
  ...extra,
});

describe("semanaLean", () => {
  it("devuelve lunes a domingo para cualquier día de la semana", () => {
    // 2026-10-14 es miércoles
    expect(semanaLean("2026-10-14")).toEqual({ inicio: "2026-10-12", fin: "2026-10-18" });
    expect(semanaLean("2026-10-12")).toEqual({ inicio: "2026-10-12", fin: "2026-10-18" });
    expect(semanaLean("2026-10-18")).toEqual({ inicio: "2026-10-12", fin: "2026-10-18" });
    expect(semanaLean("2026-10-19")).toEqual({ inicio: "2026-10-19", fin: "2026-10-25" });
  });

  it("cruza fin de año y año bisiesto sin errores", () => {
    expect(semanaLean("2026-12-31")).toEqual({ inicio: "2026-12-28", fin: "2027-01-03" });
    expect(semanaLean("2028-02-29")).toEqual({ inicio: "2028-02-28", fin: "2028-03-05" });
  });

  it("desplazarSemana avanza y retrocede de a semanas", () => {
    const s = semanaLean("2026-10-14");
    expect(desplazarSemana(s, -1)).toEqual({ inicio: "2026-10-05", fin: "2026-10-11" });
    expect(desplazarSemana(s, 2)).toEqual({ inicio: "2026-10-26", fin: "2026-11-01" });
  });
});

describe("semanaPorDefecto", () => {
  it("de lunes a miércoles revisa la semana anterior", () => {
    expect(semanaPorDefecto("2026-10-12").inicio).toBe("2026-10-05"); // lunes
    expect(semanaPorDefecto("2026-10-14").inicio).toBe("2026-10-05"); // miércoles
  });
  it("de jueves a domingo revisa la semana en curso", () => {
    expect(semanaPorDefecto("2026-10-15").inicio).toBe("2026-10-12"); // jueves
    expect(semanaPorDefecto("2026-10-18").inicio).toBe("2026-10-12"); // domingo
  });
});

describe("calcularPpc (definición Lean: cumplidas ÷ planificadas)", () => {
  const semana = semanaLean("2026-10-14");

  it("cuenta solo las tarjetas cuyo término cae en la semana", () => {
    const r = calcularPpc(
      [
        t("a", "TERMINADA", "2026-10-12"),
        t("b", "TERMINADA", "2026-10-18"),
        t("c", "EN_CURSO", "2026-10-15"),
        t("d", "BLOQUEADA", "2026-10-16"),
        t("fuera1", "TERMINADA", "2026-10-11"),
        t("fuera2", "POR_HACER", "2026-10-19"),
      ],
      semana,
    );
    expect(r.planificadas).toBe(4);
    expect(r.cumplidas).toBe(2);
    expect(r.ppc).toBe(50);
    expect(r.tarjetas.map((x) => x.id)).toEqual(["a", "c", "d", "b"]);
  });

  it("el PPC tiene un decimal y no redondea de más", () => {
    const tarjetas = [
      t("1", "TERMINADA", "2026-10-13"),
      t("2", "TERMINADA", "2026-10-13"),
      t("3", "POR_HACER", "2026-10-13"),
    ];
    expect(calcularPpc(tarjetas, semana).ppc).toBe(66.7);
  });

  it("100 % cuando todo se cumplió y 0 % cuando nada", () => {
    expect(calcularPpc([t("a", "TERMINADA", "2026-10-13")], semana).ppc).toBe(100);
    expect(calcularPpc([t("a", "EN_CURSO", "2026-10-13")], semana).ppc).toBe(0);
  });

  it("sin tarjetas planificadas el PPC es null (ni 0 ni 100)", () => {
    const r = calcularPpc([t("a", "TERMINADA", "2026-09-01")], semana);
    expect(r.planificadas).toBe(0);
    expect(r.ppc).toBeNull();
    expect(calcularPpc([], semana).ppc).toBeNull();
  });

  it("las tarjetas sin fecha válida no entran y se informan", () => {
    const r = calcularPpc(
      [t("a", "TERMINADA", undefined), t("b", "TERMINADA", "no-es-fecha"), t("c", "TERMINADA", "2026-02-31"), t("d", "TERMINADA", "2026-10-13")],
      semana,
    );
    expect(r.sinFecha).toBe(3);
    expect(r.planificadas).toBe(1);
  });

  it("acepta fechas ISO con hora (toma la parte de calendario)", () => {
    const r = calcularPpc([t("a", "TERMINADA", "2026-10-18T23:30:00.000Z")], semana);
    expect(r.planificadas).toBe(1);
  });

  it("incumplidas devuelve las que no están TERMINADA, con sus restricciones", () => {
    const r = calcularPpc(
      [t("a", "TERMINADA", "2026-10-13"), t("b", "BLOQUEADA", "2026-10-14", { restricciones: ["Falta VB ITO", "  "] })],
      semana,
    );
    const inc = incumplidas(r);
    expect(inc).toHaveLength(1);
    expect(inc[0]).toMatchObject({ id: "b", restricciones: ["Falta VB ITO"] });
  });
});

describe("paretoCausas", () => {
  it("ordena por frecuencia y acumula porcentajes", () => {
    const p = paretoCausas([
      { causa: "materiales" },
      { causa: "clima" },
      { causa: "materiales" },
      { causa: "materiales" },
      { causa: "equipos" },
    ]);
    expect(p).toEqual([
      { causa: "materiales", cantidad: 3, porcentaje: 60, acumulado: 60 },
      { causa: "equipos", cantidad: 1, porcentaje: 20, acumulado: 80 },
      { causa: "clima", cantidad: 1, porcentaje: 20, acumulado: 100 },
    ]);
  });
  it("lista vacía → Pareto vacío", () => {
    expect(paretoCausas([])).toEqual([]);
  });
});

describe("validarCausas (el servidor no cree en el cliente)", () => {
  const r = calcularPpc(
    [t("ok", "TERMINADA", "2026-10-13"), t("mal", "BLOQUEADA", "2026-10-13"), t("mal2", "EN_CURSO", "2026-10-14")],
    semanaLean("2026-10-14"),
  );

  it("acepta causas de tarjetas incumplidas y descarta el resto con motivo", () => {
    const { validas, descartadas } = validarCausas(
      [
        { tarjetaId: "mal", causa: "materiales", nota: "  llegó tarde  ", origen: "ia" },
        { tarjetaId: "mal", causa: "clima" }, // repetida
        { tarjetaId: "ok", causa: "equipos" }, // la tarjeta SÍ se cumplió
        { tarjetaId: "inventada", causa: "equipos" },
        { tarjetaId: "mal2", causa: "inexistente" },
      ],
      r,
    );
    expect(validas).toEqual([{ tarjetaId: "mal", causa: "materiales", nota: "llegó tarde", origen: "ia" }]);
    expect(descartadas.map((d) => d.tarjetaId)).toEqual(["mal", "ok", "inventada", "mal2"]);
  });

  it("el origen por defecto es manual", () => {
    expect(validarCausas([{ tarjetaId: "mal2", causa: "permisos" }], r).validas[0].origen).toBe("manual");
  });
});
