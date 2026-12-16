/**
 * PLAZOS LEY KARÍN — cobertura de un módulo que no tenía ninguna.
 *
 * POR QUÉ IMPORTA QUE ESTÉ PROBADO
 * --------------------------------
 * `plazosLeyKarin.ts` computa los plazos del Art. 211-B y 211-C del Código del
 * Trabajo. Su propio encabezado advierte que incumplirlos "expone al empleador
 * a multas de la Dirección del Trabajo y, en sede judicial, debilita su
 * posición al no poder acreditar diligencia". Era uno de los cuatro módulos de
 * dominio de RRHH sin un solo test: la consecuencia de un error acá no es una
 * pantalla fea, es una multa.
 *
 * CALENDARIO USADO
 * ----------------
 * Todas las fechas caen en enero–febrero de 2026 y los días de la semana están
 * verificados, no supuestos:
 *
 *   lun 05-01   mar 06-01   mié 07-01   jue 08-01   vie 09-01
 *   sáb 10-01   dom 11-01   lun 12-01   ...
 *   lun 09-02 (25 hábiles desde el lun 05-01)
 *   lun 16-02 (30 hábiles)   mar 17-02 (31 hábiles)
 *
 * Se usa `new Date(año, mes, día)` —constructor local— igual que el módulo,
 * para que la zona horaria del runner no desplace ningún día.
 */
import { describe, it, expect } from "vitest";
import {
  esDiaHabil,
  contarDiasHabiles,
  sumarDiasHabiles,
  calcularPlazoLeyKarin,
  describirPlazo,
  estadoPublicoKarin,
  esEstadoDenunciaKarin,
  VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN,
  OBLIGACIONES_INFORMATIVAS_LEY_KARIN,
  ESTADOS_DENUNCIA_KARIN,
} from "../plazosLeyKarin";

/** Lunes 5 de enero de 2026: fecha de recepción de la denuncia en todos los casos. */
const DENUNCIA = new Date(2026, 0, 5);

const f = (mes1: number, dia: number) => new Date(2026, mes1 - 1, dia);

describe("esDiaHabil", () => {
  it("cuenta de lunes a viernes", () => {
    expect(esDiaHabil(f(1, 5))).toBe(true);  // lunes
    expect(esDiaHabil(f(1, 9))).toBe(true);  // viernes
  });

  it("excluye sábado y domingo", () => {
    expect(esDiaHabil(f(1, 10))).toBe(false); // sábado
    expect(esDiaHabil(f(1, 11))).toBe(false); // domingo
  });

  it("excluye los feriados que se le pasen explícitamente", () => {
    const feriados = new Set(["2026-01-07"]);
    expect(esDiaHabil(f(1, 7))).toBe(true);            // sin el set, es hábil
    expect(esDiaHabil(f(1, 7), feriados)).toBe(false); // con el set, no
  });

  it("no descuenta feriados por su cuenta — es la limitación documentada", () => {
    // 1 de enero es feriado legal en Chile, pero el módulo no lo sabe: solo
    // descuenta lo que se le inyecta. Este test fija esa conducta a propósito,
    // para que si algún día se agrega un calendario oficial, falle y obligue a
    // revisar los llamadores.
    expect(esDiaHabil(f(1, 1))).toBe(true); // jueves 1 de enero
  });
});

describe("contarDiasHabiles", () => {
  it("no cuenta el día de la denuncia — el plazo corre desde el día siguiente", () => {
    expect(contarDiasHabiles(DENUNCIA, f(1, 5))).toBe(0);
    expect(contarDiasHabiles(DENUNCIA, f(1, 6))).toBe(1);
  });

  it("salta el fin de semana", () => {
    // lun 5 → lun 12 son siete días corridos, pero solo cinco hábiles.
    expect(contarDiasHabiles(DENUNCIA, f(1, 12))).toBe(5);
  });

  it("devuelve 0 si la fecha final es anterior a la inicial", () => {
    expect(contarDiasHabiles(DENUNCIA, f(1, 2))).toBe(0);
  });

  it("descuenta los feriados inyectados", () => {
    const feriados = new Set(["2026-01-07"]); // miércoles
    expect(contarDiasHabiles(DENUNCIA, f(1, 8))).toBe(3);
    expect(contarDiasHabiles(DENUNCIA, f(1, 8), feriados)).toBe(2);
  });

  it("ignora la hora del día: compara fechas, no instantes", () => {
    const denunciaTarde = new Date(2026, 0, 5, 23, 59);
    const hoyTemprano = new Date(2026, 0, 6, 0, 1);
    expect(contarDiasHabiles(denunciaTarde, hoyTemprano)).toBe(1);
  });
});

describe("sumarDiasHabiles", () => {
  it("entrega la fecha de vencimiento saltando el fin de semana", () => {
    // vie 9 + 1 hábil = lun 12, no sáb 10.
    expect(sumarDiasHabiles(f(1, 9), 1).getTime()).toBe(f(1, 12).getTime());
  });

  it("tres días hábiles desde el lunes de la denuncia caen el jueves", () => {
    expect(sumarDiasHabiles(DENUNCIA, 3).getTime()).toBe(f(1, 8).getTime());
  });

  it("no muta la fecha que recibe", () => {
    const original = new Date(2026, 0, 5);
    sumarDiasHabiles(original, 10);
    expect(original.getTime()).toBe(new Date(2026, 0, 5).getTime());
  });

  it("un feriado corre el vencimiento un día más", () => {
    const feriados = new Set(["2026-01-07"]);
    expect(sumarDiasHabiles(DENUNCIA, 3, feriados).getTime()).toBe(f(1, 9).getTime());
  });
});

describe("calcularPlazoLeyKarin — medidas de resguardo (Art. 211-B, 3 días hábiles)", () => {
  it("recién ingresada, con dos días por delante, está ok", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "ingresada", f(1, 6));
    expect(p.diasHabilesPlazo).toBe(3);
    expect(p.diasHabilesTranscurridos).toBe(1);
    expect(p.diasHabilesRestantes).toBe(2);
    expect(p.severidad).toBe("ok");
    expect(p.cerrado).toBe(false);
    expect(p.fundamento).toContain("Ley Karin (Ley 21.643)");
    expect(p.fundamento).toContain("unidad no verificada");
  });

  it("a un día hábil del vencimiento avisa 'por_vencer'", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "ingresada", f(1, 7));
    expect(p.diasHabilesRestantes).toBe(1);
    expect(p.severidad).toBe("por_vencer");
  });

  it("el último día también es 'por_vencer', no 'vencido'", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "ingresada", f(1, 8));
    expect(p.diasHabilesRestantes).toBe(0);
    expect(p.severidad).toBe("por_vencer");
  });

  it("pasado el plazo queda 'vencido' con los días de atraso en negativo", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "ingresada", f(1, 9));
    expect(p.diasHabilesRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
  });

  it("el fin de semana no consume plazo", () => {
    // Del jue 8 al lun 12 pasan cuatro días corridos, pero solo dos hábiles:
    // el atraso crece de -1 (vie) a -2 (lun), no a -4.
    const p = calcularPlazoLeyKarin(DENUNCIA, "ingresada", f(1, 12));
    expect(p.diasHabilesRestantes).toBe(-2);
  });
});

describe("calcularPlazoLeyKarin — remisión a la DT (Art. 211-C, 3 días hábiles)", () => {
  it("mantiene el plazo de 3 días y cambia la obligación descrita", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "medidas_resguardo", f(1, 6));
    expect(p.diasHabilesPlazo).toBe(3);
    expect(p.descripcion).toMatch(/investigación|DT/i);
    expect(p.fundamento).toContain("211-C");
  });

  it("el plazo se cuenta desde la denuncia, no desde el cambio de estado", () => {
    // Es la lectura conservadora del Art. 211-C: los 3 días corren desde que el
    // empleador recibe la denuncia. Si se contaran desde que se adoptaron las
    // medidas, el empleador podría estirar el procedimiento cambiando de estado.
    const p = calcularPlazoLeyKarin(DENUNCIA, "medidas_resguardo", f(1, 9));
    expect(p.diasHabilesTranscurridos).toBe(4);
    expect(p.severidad).toBe("vencido");
  });
});

describe("calcularPlazoLeyKarin — investigación interna (Art. 211-C, 30 días hábiles)", () => {
  it("a diez días hábiles de la denuncia todavía sobra plazo", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "en_investigacion", f(1, 19));
    expect(p.diasHabilesPlazo).toBe(30);
    expect(p.diasHabilesTranscurridos).toBe(10);
    expect(p.diasHabilesRestantes).toBe(20);
    expect(p.severidad).toBe("ok");
  });

  it("avisa 'por_vencer' recién a cinco días hábiles del final, no antes", () => {
    // El umbral es proporcional al plazo: avisar a 5 días de una obligación de
    // 30 tiene sentido; avisar a 5 de una de 3 no lo tendría.
    const p = calcularPlazoLeyKarin(DENUNCIA, "en_investigacion", f(2, 9));
    expect(p.diasHabilesTranscurridos).toBe(25);
    expect(p.diasHabilesRestantes).toBe(5);
    expect(p.severidad).toBe("por_vencer");
  });

  it("el día 30 aún no está vencido", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "en_investigacion", f(2, 16));
    expect(p.diasHabilesRestantes).toBe(0);
    expect(p.severidad).toBe("por_vencer");
  });

  it("al día 31 hábil la investigación está fuera de plazo", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "en_investigacion", f(2, 17));
    expect(p.diasHabilesRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
  });
});

describe("calcularPlazoLeyKarin — etapas sin plazo del empleador", () => {
  it("derivada a la DT no computa plazo interno pero sigue abierta", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "derivada_dt", f(2, 17));
    expect(p.diasHabilesPlazo).toBeNull();
    expect(p.diasHabilesRestantes).toBeNull();
    expect(p.severidad).toBe("ok");
    expect(p.cerrado).toBe(false);
  });

  it("nunca marca vencido lo que ya está en sede administrativa", () => {
    // Aunque hayan pasado meses: el plazo que corre es el del órgano
    // fiscalizador, no el del empleador. Marcarlo vencido sería una alarma
    // falsa sobre una obligación que ya no es suya.
    const p = calcularPlazoLeyKarin(DENUNCIA, "derivada_dt", new Date(2026, 11, 31));
    expect(p.severidad).toBe("ok");
  });

  it("resuelta queda cerrada", () => {
    const p = calcularPlazoLeyKarin(DENUNCIA, "resuelta", f(2, 17));
    expect(p.cerrado).toBe(true);
    expect(p.diasHabilesRestantes).toBeNull();
  });

  it("sigue informando los días transcurridos aunque no haya plazo", () => {
    // El dato sirve para auditoría: cuánto tardó realmente el procedimiento.
    const p = calcularPlazoLeyKarin(DENUNCIA, "resuelta", f(1, 12));
    expect(p.diasHabilesTranscurridos).toBe(5);
  });
});

describe("describirPlazo", () => {
  const conRestantes = (estado: Parameters<typeof calcularPlazoLeyKarin>[1], hoy: Date) =>
    describirPlazo(calcularPlazoLeyKarin(DENUNCIA, estado, hoy));

  it("dice cuántos días hábiles quedan, en plural", () => {
    expect(conRestantes("ingresada", f(1, 6))).toBe("Quedan 2 días hábiles");
  });

  it("usa el singular cuando queda uno solo", () => {
    expect(conRestantes("ingresada", f(1, 7))).toBe("Quedan 1 día hábil");
  });

  it("avisa el último día", () => {
    expect(conRestantes("ingresada", f(1, 8))).toBe("Vence hoy");
  });

  it("informa el atraso en singular y en plural", () => {
    expect(conRestantes("ingresada", f(1, 9))).toBe("Vencido hace 1 día hábil");
    expect(conRestantes("ingresada", f(1, 12))).toBe("Vencido hace 2 días hábiles");
  });

  it("distingue 'sin plazo interno' de 'cerrado'", () => {
    expect(conRestantes("derivada_dt", f(1, 12))).toBe("Sin plazo interno");
    expect(conRestantes("resuelta", f(1, 12))).toBe("Cerrado");
  });
});

describe("estadoPublicoKarin / esEstadoDenunciaKarin", () => {
  it("mapea el estado interno al público sin exponer el detalle", () => {
    expect(estadoPublicoKarin("ingresada")).toBe("recibida");
    expect(estadoPublicoKarin("medidas_resguardo")).toBe("en_investigacion");
    expect(estadoPublicoKarin("en_investigacion")).toBe("en_investigacion");
    expect(estadoPublicoKarin("derivada_dt")).toBe("en_investigacion");
    expect(estadoPublicoKarin("resuelta")).toBe("resuelta");
  });

  it("valida solo los cinco estados del procedimiento", () => {
    for (const e of ESTADOS_DENUNCIA_KARIN) expect(esEstadoDenunciaKarin(e)).toBe(true);
    expect(esEstadoDenunciaKarin("archivada")).toBe(false);
    expect(esEstadoDenunciaKarin(undefined)).toBe(false);
  });
});

describe("Ley Karin — lo que NO está verificado queda visible", () => {
  it("la unidad (hábiles/corridos) de los plazos está marcada por verificar", () => {
    expect(VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN).toBe(true);
  });

  it("las obligaciones informativas traen fuente oficial de la DT y unidad no verificada", () => {
    expect(OBLIGACIONES_INFORMATIVAS_LEY_KARIN.length).toBeGreaterThanOrEqual(2);
    for (const o of OBLIGACIONES_INFORMATIVAS_LEY_KARIN) {
      expect(o.fuente.startsWith("https://www.dt.gob.cl/")).toBe(true);
      expect(o.unidad).toBe("no verificada");
      expect(o.dias).toBeGreaterThan(0);
    }
    const aviso = OBLIGACIONES_INFORMATIVAS_LEY_KARIN.find((o) => o.id === "aviso_inicio_investigacion_dt");
    expect(aviso?.dias).toBe(3);
  });
});
