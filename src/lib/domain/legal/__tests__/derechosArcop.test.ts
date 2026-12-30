/**
 * DERECHOS ARCOP — Ley 21.719.
 *
 * Lo que se fija acá, además del cómputo del plazo, son dos decisiones que
 * tienen consecuencia legal y que serían fáciles de romper sin darse cuenta:
 *
 *   1. El plazo se cuenta en días CORRIDOS, no hábiles. Contarlos como hábiles
 *      regalaría más de una semana de margen inexistente y llevaría a responder
 *      fuera de plazo creyendo estar dentro.
 *   2. La prórroga se pide DENTRO del plazo original. Prorrogar una solicitud
 *      ya vencida no la sanea, y dejar que el sistema lo permita crearía la
 *      apariencia de cumplimiento sobre un incumplimiento consumado.
 */
import { describe, it, expect } from "vitest";
import {
  calcularPlazoArcop,
  describirPlazoArcop,
  diasCorridos,
  sumarDiasCorridos,
  CATALOGO_DATOS,
  ORDEN_CATEGORIAS,
  categoriasSensibles,
  DIAS_PLAZO_LEGAL,
  DIAS_PRORROGA,
  LABEL_DERECHO,
  DERECHOS_CON_SOLICITUD,
  explicarCancelacionTrabajador,
  type DerechoArcop,
} from "../derechosArcop";

/**
 * Solicitud presentada el 1 de junio de 2026. Los días se arman a las 12:00
 * UTC: el módulo cuenta días calendario de Chile y ese instante cae en el
 * mismo día en Chile y en cualquier runner.
 */
const SOLICITUD = new Date(Date.UTC(2026, 5, 1, 12));
const f = (mes1: number, dia: number) => new Date(Date.UTC(2026, mes1 - 1, dia, 12));

describe("plazos legales", () => {
  it("son 30 días corridos, prorrogables por otros 30", () => {
    expect(DIAS_PLAZO_LEGAL).toBe(30);
    expect(DIAS_PRORROGA).toBe(30);
  });
});

describe("diasCorridos", () => {
  it("no cuenta el día de la solicitud", () => {
    expect(diasCorridos(SOLICITUD, f(6, 1))).toBe(0);
    expect(diasCorridos(SOLICITUD, f(6, 2))).toBe(1);
  });

  it("cuenta el fin de semana — son corridos, no hábiles", () => {
    // Del lun 1 al lun 8 de junio hay 7 días corridos. Si se contaran hábiles
    // serían 5, y la fecha límite se correría casi una semana y media.
    expect(diasCorridos(SOLICITUD, f(6, 8))).toBe(7);
  });

  it("cruza el cambio de mes sin perder días", () => {
    expect(diasCorridos(SOLICITUD, f(7, 1))).toBe(30);
  });

  it("devuelve 0 si la fecha final es anterior", () => {
    expect(diasCorridos(SOLICITUD, f(5, 20))).toBe(0);
  });

  it("ignora la hora del día", () => {
    // 23:59 del 1 y 00:01 del 2 de junio, hora de Chile (UTC-4).
    expect(
      diasCorridos(new Date("2026-06-01T23:59:00-04:00"), new Date("2026-06-02T00:01:00-04:00")),
    ).toBe(1);
  });

  it("cuenta el día calendario de Chile, no el del servidor en UTC", () => {
    // Jueves 14-01-2027 22:30 en Chile = viernes 15-01-2027 01:30 UTC: el
    // viernes 15 ya es el primer día del plazo (antes daba 0).
    const solicitud = new Date("2027-01-15T01:30:00Z");
    expect(diasCorridos(solicitud, new Date(Date.UTC(2027, 0, 15, 12)))).toBe(1);
    expect(sumarDiasCorridos(solicitud, 30).toISOString().slice(0, 10)).toBe("2027-02-13");
    // 2027-01-14T01:30:00Z es todavía el miércoles 13 en Chile.
    expect(diasCorridos(new Date("2027-01-14T01:30:00Z"), new Date(Date.UTC(2027, 0, 14, 12)))).toBe(1);
  });
});

describe("sumarDiasCorridos", () => {
  it("entrega la fecha límite cruzando el mes", () => {
    expect(sumarDiasCorridos(SOLICITUD, 30).getTime()).toBe(f(7, 1).getTime());
  });

  it("no muta la fecha recibida", () => {
    const original = new Date(Date.UTC(2026, 5, 1, 12));
    sumarDiasCorridos(original, 45);
    expect(original.getTime()).toBe(Date.UTC(2026, 5, 1, 12));
  });
});

describe("calcularPlazoArcop — solicitud pendiente", () => {
  it("recién presentada, con el plazo completo por delante", () => {
    const p = calcularPlazoArcop(SOLICITUD, "acceso", "pendiente", f(6, 2));
    expect(p.diasPlazo).toBe(30);
    expect(p.diasTranscurridos).toBe(1);
    expect(p.diasRestantes).toBe(29);
    expect(p.severidad).toBe("ok");
    expect(p.cerrado).toBe(false);
  });

  it("entrega la fecha límite concreta, no solo los días", () => {
    // Es el dato que se le comunica al titular y el que se audita después.
    const p = calcularPlazoArcop(SOLICITUD, "acceso", "pendiente", f(6, 2));
    expect(p.fechaLimite.getTime()).toBe(f(7, 1).getTime());
  });

  it("avisa 'por vencer' en la última semana", () => {
    const p = calcularPlazoArcop(
      SOLICITUD,
      "rectificacion",
      "pendiente",
      f(6, 24),
    );
    expect(p.diasRestantes).toBe(7);
    expect(p.severidad).toBe("por_vencer");
  });

  it("el día 30 todavía está dentro de plazo", () => {
    const p = calcularPlazoArcop(
      SOLICITUD,
      "rectificacion",
      "pendiente",
      f(7, 1),
    );
    expect(p.diasRestantes).toBe(0);
    expect(p.severidad).toBe("por_vencer");
  });

  it("al día 31 la solicitud está vencida", () => {
    const p = calcularPlazoArcop(
      SOLICITUD,
      "rectificacion",
      "pendiente",
      f(7, 2),
    );
    expect(p.diasRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
  });

  it("el atraso sigue creciendo mientras no se responda", () => {
    const p = calcularPlazoArcop(SOLICITUD, "oposicion", "pendiente", f(7, 11));
    expect(p.diasRestantes).toBe(-10);
    expect(p.severidad).toBe("vencido");
  });
});

describe("calcularPlazoArcop — prórroga", () => {
  it("prorrogada, el plazo pasa a 60 días corridos", () => {
    const p = calcularPlazoArcop(SOLICITUD, "acceso", "prorrogada", f(7, 2));
    expect(p.diasPlazo).toBe(60);
    expect(p.diasRestantes).toBe(29);
    expect(p.severidad).toBe("ok");
    expect(p.fechaLimite.getTime()).toBe(f(7, 31).getTime());
  });

  it("se puede prorrogar mientras el plazo siga vigente", () => {
    expect(
      calcularPlazoArcop(SOLICITUD, "acceso", "pendiente", f(6, 20))
        .puedeProrrogarse,
    ).toBe(true);
    expect(
      calcularPlazoArcop(SOLICITUD, "acceso", "pendiente", f(7, 1))
        .puedeProrrogarse,
    ).toBe(true);
  });

  it("NO se puede prorrogar una solicitud ya vencida", () => {
    // Prorrogar después de incumplir no sanea el incumplimiento: solo lo
    // disfrazaría de cumplimiento en el panel.
    expect(
      calcularPlazoArcop(SOLICITUD, "acceso", "pendiente", f(7, 2))
        .puedeProrrogarse,
    ).toBe(false);
  });

  it("no se puede prorrogar dos veces", () => {
    expect(
      calcularPlazoArcop(SOLICITUD, "acceso", "prorrogada", f(7, 5))
        .puedeProrrogarse,
    ).toBe(false);
  });

  it("una prórroga también puede vencerse", () => {
    const p = calcularPlazoArcop(SOLICITUD, "acceso", "prorrogada", f(8, 1));
    expect(p.diasRestantes).toBe(-1);
    expect(p.severidad).toBe("vencido");
  });
});

describe("calcularPlazoArcop — solicitudes cerradas", () => {
  it("una solicitud respondida deja de correr plazo", () => {
    const p = calcularPlazoArcop(SOLICITUD, "acceso", "respondida", f(9, 1));
    expect(p.cerrado).toBe(true);
    expect(p.severidad).toBe("ok");
  });

  it("una rechazada tampoco alarma — el rechazo también es una respuesta", () => {
    const p = calcularPlazoArcop(SOLICITUD, "oposicion", "rechazada", f(9, 1));
    expect(p.cerrado).toBe(true);
    expect(p.severidad).toBe("ok");
  });

  it("una solicitud cerrada no se puede prorrogar", () => {
    expect(
      calcularPlazoArcop(SOLICITUD, "acceso", "respondida", f(6, 5))
        .puedeProrrogarse,
    ).toBe(false);
  });
});

describe("calcularPlazoArcop — obligación por derecho", () => {
  const derechos: DerechoArcop[] = [
    "acceso",
    "rectificacion",
    "cancelacion",
    "oposicion",
    "portabilidad",
  ];

  it("cada derecho declara qué obligación genera para el Responsable", () => {
    for (const d of derechos) {
      const p = calcularPlazoArcop(SOLICITUD, d, "pendiente", f(6, 5));
      expect(p.derecho).toBe(d);
      expect(p.descripcion.length).toBeGreaterThan(20);
    }
  });

  it("el plazo es el mismo para todos: lo fija la ley, no el tipo de solicitud", () => {
    const restantes = derechos.map(
      (d) =>
        calcularPlazoArcop(SOLICITUD, d, "pendiente", f(6, 11)).diasRestantes,
    );
    expect(new Set(restantes).size).toBe(1);
  });

  it("portabilidad exige un formato de lectura mecánica", () => {
    const p = calcularPlazoArcop(
      SOLICITUD,
      "portabilidad",
      "pendiente",
      f(6, 5),
    );
    expect(p.descripcion).toMatch(/lectura mecánica/i);
  });
});

describe("describirPlazoArcop", () => {
  const texto = (estado: Parameters<typeof calcularPlazoArcop>[2], hoy: Date) =>
    describirPlazoArcop(calcularPlazoArcop(SOLICITUD, "acceso", estado, hoy));

  it("dice los días que quedan, en plural y en singular", () => {
    expect(texto("pendiente", f(6, 25))).toBe("Quedan 6 días");
    expect(texto("pendiente", f(6, 30))).toBe("Quedan 1 día");
  });

  it("avisa el último día", () => {
    expect(texto("pendiente", f(7, 1))).toBe("Vence hoy");
  });

  it("informa el atraso", () => {
    expect(texto("pendiente", f(7, 2))).toBe("Vencida hace 1 día");
    expect(texto("pendiente", f(7, 6))).toBe("Vencida hace 5 días");
  });

  it("una solicitud cerrada se describe como atendida", () => {
    expect(texto("respondida", f(9, 1))).toBe("Atendida");
    expect(texto("rechazada", f(9, 1))).toBe("Atendida");
  });
});

describe("LABEL_DERECHO", () => {
  it("tiene una etiqueta legible para cada derecho", () => {
    const derechos: DerechoArcop[] = [
      "acceso",
      "rectificacion",
      "cancelacion",
      "oposicion",
      "portabilidad",
    ];
    for (const d of derechos) {
      expect(LABEL_DERECHO[d].trim().length).toBeGreaterThan(0);
    }
  });
});

describe("DERECHOS_CON_SOLICITUD", () => {
  it("Rectificación, Cancelación y Oposición pasan por solicitud formal", () => {
    // Acceso/Portabilidad se sirven directo en /api/portal/mis-datos porque no
    // requieren decisión de nadie. Cancelación SÍ la requiere: para un
    // trabajador la supresión choca con obligaciones legales de conservación
    // (Art. 54/9/177 y 33 CT, Art. 200 Código Tributario), y decidir qué se
    // conserva es del Responsable del Tratamiento, no del sistema.
    expect(DERECHOS_CON_SOLICITUD).toEqual([
      "rectificacion",
      "cancelacion",
      "oposicion",
    ]);
  });

  it("Acceso y Portabilidad NO están en la cola de solicitudes", () => {
    // Se resuelven al instante: meterlos en la cola sería pedirle al titular
    // que espere por algo que el sistema ya resuelve solo.
    expect(DERECHOS_CON_SOLICITUD).not.toContain("acceso");
    expect(DERECHOS_CON_SOLICITUD).not.toContain("portabilidad");
  });
});

describe("explicarCancelacionTrabajador", () => {
  it("advierte que no es un borrado inmediato y nombra las retenciones legales", () => {
    const texto = explicarCancelacionTrabajador();
    expect(texto).toMatch(/no borra tus datos de inmediato/i);
    // Los cuerpos normativos que obligan a conservar deben estar explícitos.
    for (const norma of [
      "Art. 9",
      "Art. 54",
      "Art. 177",
      "Art. 33",
      "Art. 200",
    ]) {
      expect(texto).toContain(norma);
    }
  });

  it("menciona el plazo de 30 días corridos, no lo deja implícito", () => {
    expect(explicarCancelacionTrabajador()).toMatch(/30 días corridos/i);
  });
});

describe("CATALOGO_DATOS — base del Registro de Actividades de Tratamiento", () => {
  it("cubre todas las categorías del orden de presentación", () => {
    for (const c of ORDEN_CATEGORIAS) {
      expect(CATALOGO_DATOS[c]).toBeDefined();
    }
    expect(ORDEN_CATEGORIAS).toHaveLength(Object.keys(CATALOGO_DATOS).length);
  });

  it("ninguna categoría queda sin base legal ni fundamento normativo", () => {
    // Ante la Agencia, un tratamiento sin base legal declarada es una
    // infracción aunque el dato sea correcto y esté bien protegido.
    for (const c of ORDEN_CATEGORIAS) {
      const d = CATALOGO_DATOS[c];
      expect(d.baseLegal.trim().length).toBeGreaterThan(0);
      expect(d.fundamento.trim().length).toBeGreaterThan(0);
    }
  });

  it("ninguna categoría queda sin finalidad ni plazo de conservación", () => {
    for (const c of ORDEN_CATEGORIAS) {
      const d = CATALOGO_DATOS[c];
      expect(d.finalidad.trim().length).toBeGreaterThan(10);
      expect(d.conservacion.trim().length).toBeGreaterThan(0);
    }
  });

  it("cada descriptor se identifica con su propia clave", () => {
    for (const c of ORDEN_CATEGORIAS) {
      expect(CATALOGO_DATOS[c].categoria).toBe(c);
    }
  });

  it("los datos previsionales están marcados como sensibles", () => {
    // Sistema de salud (Fonasa/Isapre) y condición de discapacidad
    // (Ley 21.015) son datos relativos a la salud. Que no se guarden fichas
    // médicas no vuelve común lo que sí se guarda: la calificación gatilla
    // consentimiento reforzado y evaluación de impacto.
    expect(CATALOGO_DATOS.previsional.sensible).toBe(true);
    expect(categoriasSensibles()).toContain("previsional");
  });

  it("no marca como sensible lo que no lo es", () => {
    // Inflar la lista tiene costo: cada categoría sensible arrastra
    // obligaciones reforzadas. Debe ser una decisión, no un por si acaso.
    expect(CATALOGO_DATOS.contacto.sensible).toBe(false);
    expect(CATALOGO_DATOS.remuneracional.sensible).toBe(false);
    expect(categoriasSensibles().length).toBeLessThan(ORDEN_CATEGORIAS.length);
  });
});
