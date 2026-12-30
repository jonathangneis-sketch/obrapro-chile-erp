import { describe, it, expect } from "vitest";
import {
  calcularPlazoLeyKarin,
  contarDiasHabiles,
  describirPlazo,
  esDiaHabil,
  sumarDiasHabiles,
} from "@/lib/domain/hr/plazosLeyKarin";

/**
 * Todas las fechas están FIJAS e inyectadas explícitamente. Nunca se usa
 * `new Date()` sin argumentos: un test cuyo resultado dependa del día en que se
 * ejecuta caduca solo y termina desactivado.
 *
 * Fecha ancla del set de pruebas: lunes 1 de junio de 2026.
 * Cada día se arma a las 12:00 UTC: el módulo cuenta días calendario de Chile
 * y ese instante cae en el mismo día en Chile y en cualquier runner.
 */
const d = (y: number, m: number, dia: number) => new Date(Date.UTC(y, m - 1, dia, 12));

const LUN_01_JUN = d(2026, 6, 1);

describe("esDiaHabil", () => {
  it("cuenta lunes a viernes como hábiles", () => {
    expect(esDiaHabil(d(2026, 6, 1))).toBe(true); // lunes
    expect(esDiaHabil(d(2026, 6, 5))).toBe(true); // viernes
  });

  it("excluye sábado y domingo", () => {
    expect(esDiaHabil(d(2026, 6, 6))).toBe(false); // sábado
    expect(esDiaHabil(d(2026, 6, 7))).toBe(false); // domingo
  });

  it("excluye los feriados que se inyecten explícitamente", () => {
    const feriados = new Set(["2026-06-02"]);
    expect(esDiaHabil(d(2026, 6, 2), feriados)).toBe(false);
    expect(esDiaHabil(d(2026, 6, 2))).toBe(true); // sin inyección, es hábil
  });
});

describe("contarDiasHabiles", () => {
  it("no computa el día de la denuncia", () => {
    expect(contarDiasHabiles(LUN_01_JUN, LUN_01_JUN)).toBe(0);
  });

  it("cuenta un día hábil al día siguiente", () => {
    expect(contarDiasHabiles(LUN_01_JUN, d(2026, 6, 2))).toBe(1);
  });

  it("salta el fin de semana: de lunes a lunes son 5 hábiles, no 7", () => {
    expect(contarDiasHabiles(LUN_01_JUN, d(2026, 6, 8))).toBe(5);
  });

  it("descuenta feriados inyectados", () => {
    const feriados = new Set(["2026-06-02"]);
    expect(contarDiasHabiles(LUN_01_JUN, d(2026, 6, 4), feriados)).toBe(2);
    expect(contarDiasHabiles(LUN_01_JUN, d(2026, 6, 4))).toBe(3);
  });

  it("retorna 0 si la fecha final es anterior a la inicial", () => {
    expect(contarDiasHabiles(d(2026, 6, 8), LUN_01_JUN)).toBe(0);
  });

  it("ignora la hora del día (compara solo fechas)", () => {
    // 23:30 del lun 1 y 00:15 del mar 2 de junio, hora de Chile (UTC-4).
    const denunciaTarde = new Date("2026-06-01T23:30:00-04:00");
    const hoyTemprano = new Date("2026-06-02T00:15:00-04:00");
    expect(contarDiasHabiles(denunciaTarde, hoyTemprano)).toBe(1);
  });
});

describe("sumarDiasHabiles", () => {
  it("30 días hábiles desde el lunes 01-jun-2026 vencen el lunes 13-jul-2026", () => {
    expect(sumarDiasHabiles(LUN_01_JUN, 30).getTime()).toBe(d(2026, 7, 13).getTime());
  });

  it("3 días hábiles desde el lunes vencen el jueves", () => {
    expect(sumarDiasHabiles(LUN_01_JUN, 3).getTime()).toBe(d(2026, 6, 4).getTime());
  });

  it("salta el fin de semana", () => {
    // Viernes + 1 hábil = lunes siguiente.
    expect(sumarDiasHabiles(d(2026, 6, 5), 1).getTime()).toBe(d(2026, 6, 8).getTime());
  });
});

describe("calcularPlazoLeyKarin — medidas de resguardo (Art. 211-B CT, 3 días hábiles)", () => {
  it("al día siguiente de la denuncia el plazo está ok", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 2));
    expect(p.diasHabilesPlazo).toBe(3);
    expect(p.diasHabilesTranscurridos).toBe(1);
    expect(p.diasHabilesRestantes).toBe(2);
    expect(p.severidad).toBe("ok");
    expect(p.cerrado).toBe(false);
  });

  it("el último día del plazo queda por vencer", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 4));
    expect(p.diasHabilesRestantes).toBe(0);
    expect(p.severidad).toBe("por_vencer");
    expect(describirPlazo(p)).toBe("Vence hoy");
  });

  it("pasado el plazo queda vencido con los días de atraso", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 5));
    expect(p.diasHabilesRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
    expect(describirPlazo(p)).toBe("Vencido hace 1 día hábil");
  });

  it("el fin de semana no consume plazo", () => {
    // Denuncia el viernes: el lunes solo ha transcurrido 1 día hábil.
    const p = calcularPlazoLeyKarin(d(2026, 6, 5), "ingresada", d(2026, 6, 8));
    expect(p.diasHabilesTranscurridos).toBe(1);
    expect(p.severidad).toBe("ok");
  });

  it("medidas_resguardo comparte el plazo de 3 días hábiles del Art. 211-C", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "medidas_resguardo", d(2026, 6, 4));
    expect(p.diasHabilesPlazo).toBe(3);
    expect(p.severidad).toBe("por_vencer");
  });
});

describe("calcularPlazoLeyKarin — investigación interna (30 días hábiles)", () => {
  it("a los 5 días hábiles el plazo está ok", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "en_investigacion", d(2026, 6, 8));
    expect(p.diasHabilesTranscurridos).toBe(5);
    expect(p.diasHabilesRestantes).toBe(25);
    expect(p.severidad).toBe("ok");
  });

  it("el día 30 hábil (13-jul-2026) vence exactamente", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "en_investigacion", d(2026, 7, 13));
    expect(p.diasHabilesTranscurridos).toBe(30);
    expect(p.diasHabilesRestantes).toBe(0);
    expect(p.severidad).toBe("por_vencer");
  });

  it("al día hábil siguiente queda vencido", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "en_investigacion", d(2026, 7, 14));
    expect(p.diasHabilesRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
  });

  it("una investigación de 45 días corridos ya está vencida — el caso que motivó el módulo", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "en_investigacion", d(2026, 7, 16));
    expect(p.severidad).toBe("vencido");
    expect(p.diasHabilesRestantes).toBeLessThan(0);
  });

  it("marca por_vencer dentro de los últimos 5 días hábiles", () => {
    // 13-jul es el día 30; el día 26 hábil es el 07-jul (martes).
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "en_investigacion", d(2026, 7, 7));
    expect(p.diasHabilesRestantes).toBe(4);
    expect(p.severidad).toBe("por_vencer");
    expect(describirPlazo(p)).toBe("Quedan 4 días hábiles");
  });
});

describe("calcularPlazoLeyKarin — etapas sin plazo interno", () => {
  it("derivada_dt no computa plazo del empleador", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "derivada_dt", d(2026, 8, 1));
    expect(p.diasHabilesPlazo).toBeNull();
    expect(p.diasHabilesRestantes).toBeNull();
    expect(p.severidad).toBe("ok");
    expect(p.cerrado).toBe(false);
    expect(describirPlazo(p)).toBe("Sin plazo interno");
  });

  it("resuelta se marca como cerrada y nunca vencida", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "resuelta", d(2027, 1, 1));
    expect(p.cerrado).toBe(true);
    expect(p.severidad).toBe("ok");
    expect(describirPlazo(p)).toBe("Cerrado");
  });
});

describe("describirPlazo — concordancia singular/plural", () => {
  it("usa singular con un día", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 3));
    expect(describirPlazo(p)).toBe("Quedan 1 día hábil");
  });

  it("usa plural con más de un día de atraso", () => {
    const p = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 9));
    expect(describirPlazo(p)).toBe("Vencido hace 3 días hábiles");
  });
});

describe("feriados inyectados", () => {
  it("descontar feriados alarga el plazo disponible", () => {
    const feriados = new Set(["2026-06-02", "2026-06-03"]);
    const sinFeriados = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 4));
    const conFeriados = calcularPlazoLeyKarin(LUN_01_JUN, "ingresada", d(2026, 6, 4), feriados);
    expect(sinFeriados.diasHabilesRestantes).toBe(0);
    expect(conFeriados.diasHabilesRestantes).toBe(2);
  });
});
