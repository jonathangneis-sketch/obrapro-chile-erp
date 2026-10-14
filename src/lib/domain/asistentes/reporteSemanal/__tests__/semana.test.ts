import { describe, expect, it } from "vitest";
import {
  decidirEjecucionCron,
  diaSemanaISO,
  diasDeSemana,
  diasEntre,
  esFechaISO,
  fechaChileDeValor,
  fechaEnSemana,
  fechaHoraChile,
  semanaAnterior,
  semanaDeFecha,
  semanaDesdeClave,
  sumarDias,
} from "..";

describe("fechas calendario", () => {
  it("valida fechas reales y rechaza las imposibles", () => {
    expect(esFechaISO("2026-10-14")).toBe(true);
    expect(esFechaISO("2026-02-30")).toBe(false);
    expect(esFechaISO("2024-02-29")).toBe(true);
    expect(esFechaISO("2026-2-3")).toBe(false);
    expect(esFechaISO(null)).toBe(false);
  });

  it("suma días con aritmética de calendario (meses, años y bisiesto)", () => {
    expect(sumarDias("2026-10-31", 1)).toBe("2026-11-01");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2024-02-28", 1)).toBe("2024-02-29");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(diasEntre("2026-09-05", "2026-09-07")).toBe(2);
  });

  it("el día de la semana ISO va de lunes (1) a domingo (7)", () => {
    expect(diaSemanaISO("2026-10-12")).toBe(1);
    expect(diaSemanaISO("2026-10-18")).toBe(7);
  });
});

describe("semana ISO lunes–domingo", () => {
  it("calcula la clave, el lunes y el domingo", () => {
    const s = semanaDeFecha("2026-10-14"); // miércoles
    expect(s).toEqual({ clave: "2026-W42", anio: 2026, semana: 42, inicio: "2026-10-12", fin: "2026-10-18" });
  });

  it("el domingo pertenece a la semana que termina, no a la siguiente", () => {
    expect(semanaDeFecha("2026-10-18").clave).toBe("2026-W42");
    expect(semanaDeFecha("2026-10-19").clave).toBe("2026-W43");
  });

  it("maneja el borde de año: semana 1 contiene el 4 de enero", () => {
    expect(semanaDeFecha("2026-01-01").clave).toBe("2026-W01"); // jueves
    expect(semanaDeFecha("2024-12-30").clave).toBe("2025-W01"); // lunes de la W01 de 2025
    expect(semanaDeFecha("2021-01-03").clave).toBe("2020-W53");
    expect(semanaDeFecha("2026-12-31").clave).toBe("2026-W53");
    expect(semanaDeFecha("2027-01-03").clave).toBe("2026-W53");
    expect(semanaDeFecha("2027-01-04").clave).toBe("2027-W01");
  });

  it("la semana del cambio de hora sigue teniendo 7 fechas (sábado → domingo)", () => {
    const inicioVerano = semanaDeFecha("2026-09-06"); // domingo con 23 h
    expect(inicioVerano.inicio).toBe("2026-08-31");
    expect(diasDeSemana(inicioVerano)).toHaveLength(7);
    const finVerano = semanaDeFecha("2026-04-05"); // domingo con 25 h
    expect(finVerano.inicio).toBe("2026-03-30");
    expect(finVerano.fin).toBe("2026-04-05");
    expect(diasDeSemana(finVerano).at(-1)).toBe("2026-04-05");
  });

  it("round-trip clave ↔ semana, y rechaza claves imposibles", () => {
    for (const f of ["2026-01-01", "2026-06-15", "2026-12-31", "2024-12-30", "2020-12-31"]) {
      const s = semanaDeFecha(f);
      expect(semanaDesdeClave(s.clave)).toEqual(s);
    }
    expect(semanaDesdeClave("2025-W53")).toBeNull(); // 2025 tiene 52 semanas
    expect(semanaDesdeClave("2026-W00")).toBeNull();
    expect(semanaDesdeClave("2026-W54")).toBeNull();
    expect(semanaDesdeClave("2026-42")).toBeNull();
    expect(semanaDesdeClave("_config")).toBeNull();
  });

  it("semana anterior cruza el año", () => {
    expect(semanaAnterior(semanaDeFecha("2026-01-05")).clave).toBe("2026-W01");
    expect(semanaAnterior(semanaDeFecha("2027-01-04")).clave).toBe("2026-W53");
  });

  it("fechaEnSemana es inclusiva en ambos extremos", () => {
    const s = semanaDeFecha("2026-10-14");
    expect(fechaEnSemana("2026-10-12", s)).toBe(true);
    expect(fechaEnSemana("2026-10-18", s)).toBe(true);
    expect(fechaEnSemana("2026-10-11", s)).toBe(false);
    expect(fechaEnSemana("2026-10-19", s)).toBe(false);
    expect(fechaEnSemana(null, s)).toBe(false);
  });
});

describe("hora de Chile y horario de verano", () => {
  it("traduce instantes UTC a hora local con el desfase de cada estación", () => {
    // Invierno (UTC−4)
    expect(fechaHoraChile(new Date("2026-08-30T22:00:00Z"))).toMatchObject({ fecha: "2026-08-30", hora: 18, minuto: 0, diaSemana: 7 });
    // Verano (UTC−3)
    expect(fechaHoraChile(new Date("2026-10-18T21:00:00Z"))).toMatchObject({ fecha: "2026-10-18", hora: 18, minuto: 0, diaSemana: 7 });
  });

  it("cruce de medianoche UTC: sigue siendo el mismo día en Chile", () => {
    expect(fechaHoraChile(new Date("2026-10-19T02:30:00Z")).fecha).toBe("2026-10-18");
    expect(fechaHoraChile(new Date("2026-10-19T03:00:00Z")).fecha).toBe("2026-10-19");
  });

  it("el domingo de septiembre salta de las 00:00 a las 01:00 (no existe la hora 00)", () => {
    expect(fechaHoraChile(new Date("2026-09-06T03:59:00Z"))).toMatchObject({ fecha: "2026-09-05", hora: 23, minuto: 59 });
    expect(fechaHoraChile(new Date("2026-09-06T04:00:00Z"))).toMatchObject({ fecha: "2026-09-06", hora: 1, minuto: 0 });
  });

  it("el domingo de abril repite la hora 23 del sábado", () => {
    expect(fechaHoraChile(new Date("2026-04-05T02:30:00Z"))).toMatchObject({ fecha: "2026-04-04", hora: 23, minuto: 30 });
    expect(fechaHoraChile(new Date("2026-04-05T03:30:00Z"))).toMatchObject({ fecha: "2026-04-04", hora: 23, minuto: 30 });
    expect(fechaHoraChile(new Date("2026-04-05T04:00:00Z"))).toMatchObject({ fecha: "2026-04-05", hora: 0 });
  });

  it("rechaza un instante inválido", () => {
    expect(() => fechaHoraChile(new Date("x"))).toThrow(RangeError);
  });
});

describe("fechaChileDeValor", () => {
  it("acepta fechas calendario, ISO con hora, Date, Timestamp y {seconds}", () => {
    expect(fechaChileDeValor("2026-10-14")).toBe("2026-10-14");
    expect(fechaChileDeValor("2026-10-14T01:30:00Z")).toBe("2026-10-13"); // 22:30 del día anterior en Chile
    expect(fechaChileDeValor(new Date("2026-10-14T12:00:00Z"))).toBe("2026-10-14");
    expect(fechaChileDeValor({ toDate: () => new Date("2026-10-14T12:00:00Z") })).toBe("2026-10-14");
    expect(fechaChileDeValor({ seconds: Date.parse("2026-10-14T12:00:00Z") / 1000 })).toBe("2026-10-14");
    expect(fechaChileDeValor({ _seconds: Date.parse("2026-10-14T12:00:00Z") / 1000 })).toBe("2026-10-14");
  });

  it("devuelve null ante basura, vacíos y fechas imposibles", () => {
    expect(fechaChileDeValor(null)).toBeNull();
    expect(fechaChileDeValor("")).toBeNull();
    expect(fechaChileDeValor("no es fecha")).toBeNull();
    expect(fechaChileDeValor("2026-02-30")).toBeNull();
    expect(fechaChileDeValor({})).toBeNull();
    expect(fechaChileDeValor(Number.NaN)).toBeNull();
  });
});

describe("decidirEjecucionCron (domingo ≥ 18:00 hora de Chile y aún no generado)", () => {
  const d = (iso: string, yaGenerado = false) => decidirEjecucionCron({ ahora: new Date(iso), yaGenerado });

  it("INVIERNO: 22:00 UTC del domingo son las 18:00 locales → ejecuta", () => {
    const r = d("2026-08-30T22:00:00Z");
    expect(r).toMatchObject({ ejecutar: true, motivo: "ejecutar", horaLocal: "18:00" });
    expect(r.semana.clave).toBe("2026-W35");
  });

  it("INVIERNO: a las 21:59 UTC todavía son las 17:59 → no ejecuta", () => {
    expect(d("2026-08-30T21:59:00Z")).toMatchObject({ ejecutar: false, motivo: "antes_de_hora", horaLocal: "17:59" });
  });

  it("VERANO: 22:00 UTC son las 19:00 locales → ejecuta; 21:00 UTC (18:00) también", () => {
    expect(d("2026-10-18T22:00:00Z")).toMatchObject({ ejecutar: true, horaLocal: "19:00" });
    expect(d("2026-10-18T21:00:00Z")).toMatchObject({ ejecutar: true, horaLocal: "18:00" });
    expect(d("2026-10-18T20:59:00Z")).toMatchObject({ ejecutar: false, motivo: "antes_de_hora" });
  });

  it("DÍA DEL CAMBIO a verano (6-sep-2026, domingo de 23 h): 22:00 UTC = 19:00 local", () => {
    const r = d("2026-09-06T22:00:00Z");
    expect(r).toMatchObject({ ejecutar: true, horaLocal: "19:00" });
    expect(r.semana).toMatchObject({ clave: "2026-W36", inicio: "2026-08-31", fin: "2026-09-06" });
  });

  it("DÍA DEL CAMBIO a invierno (5-abr-2026, domingo de 25 h): 22:00 UTC = 18:00 local", () => {
    expect(d("2026-04-05T22:00:00Z")).toMatchObject({ ejecutar: true, horaLocal: "18:00" });
    expect(d("2026-04-05T21:59:00Z")).toMatchObject({ ejecutar: false, motivo: "antes_de_hora" });
  });

  it("el sábado 23:30 (hora repetida de abril, dos instantes UTC) nunca ejecuta", () => {
    expect(d("2026-04-05T02:30:00Z").motivo).toBe("no_es_domingo");
    expect(d("2026-04-05T03:30:00Z").motivo).toBe("no_es_domingo");
  });

  it("lunes UTC 02:00 sigue siendo domingo en Chile: ejecuta si falta (reintento) y no si ya existe", () => {
    expect(d("2026-10-19T02:00:00Z")).toMatchObject({ ejecutar: true });
    expect(d("2026-10-19T02:00:00Z", true)).toMatchObject({ ejecutar: false, motivo: "ya_generado" });
    expect(d("2026-10-19T02:00:00Z").semana.clave).toBe("2026-W42");
  });

  it("a las 00:00 locales del lunes ya no corresponde (la ventana es solo el domingo)", () => {
    expect(d("2026-08-31T04:00:00Z")).toMatchObject({ ejecutar: false, motivo: "no_es_domingo" }); // lunes 00:00 (UTC−4)
    expect(d("2026-10-19T03:00:00Z")).toMatchObject({ ejecutar: false, motivo: "no_es_domingo" }); // lunes 00:00 (UTC−3)
  });

  it("otros días nunca ejecutan, aunque sean las 22:00 UTC", () => {
    for (const iso of ["2026-10-12T22:00:00Z", "2026-10-14T22:00:00Z", "2026-10-17T22:00:00Z"]) {
      expect(d(iso).motivo).toBe("no_es_domingo");
    }
  });

  it("ya generado gana sobre la hora: no duplica", () => {
    expect(d("2026-10-18T22:00:00Z", true)).toMatchObject({ ejecutar: false, motivo: "ya_generado" });
  });

  it("fin de año: el domingo 3-ene-2027 pertenece a la semana 53 de 2026", () => {
    const r = d("2027-01-03T21:00:00Z");
    expect(r).toMatchObject({ ejecutar: true, horaLocal: "18:00" });
    expect(r.semana.clave).toBe("2026-W53");
  });

  it("la hora mínima es configurable", () => {
    const r = decidirEjecucionCron({ ahora: new Date("2026-10-18T19:00:00Z"), yaGenerado: false, horaMinima: 16 });
    expect(r.ejecutar).toBe(true); // 16:00 locales
  });
});
