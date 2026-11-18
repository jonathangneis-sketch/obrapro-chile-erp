import { afterEach, describe, expect, it } from "vitest";
import { modelosCandidatos, setClienteParaTests, type ClienteLLM } from "@/lib/ai/asistentes";
import { htmlATexto } from "@/lib/domain/hr/parametrosPrevired";
import { leerParametrosPreviredConIA } from "../parametrosPreviredIaService";

/** Salida completa y válida, como la devolvería el modelo para el texto de TEXTO_PAGINA. */
const SALIDA_COMPLETA = {
  periodo: "2026-10",
  rentaMinima: 553_553,
  topeAfpUF: 90,
  topeAfpPesos: 3_712_287,
  topeIpsUF: 60,
  topeCesantiaUF: 135.2,
  tasasAfp: [
    { clave: "capital", tasaTrabajador: 0.1144, tasaEmpleador: 0.001, tasaTotal: 0.1154 },
    { clave: "cuprum", tasaTrabajador: 0.1144, tasaEmpleador: 0.001, tasaTotal: 0.1154 },
    { clave: "habitat", tasaTrabajador: 0.1127, tasaEmpleador: 0.001, tasaTotal: 0.1137 },
    { clave: "modelo", tasaTrabajador: 0.1058, tasaEmpleador: 0.001, tasaTotal: 0.1068 },
    { clave: "planvital", tasaTrabajador: 0.1116, tasaEmpleador: 0.001, tasaTotal: 0.1126 },
    { clave: "provida", tasaTrabajador: 0.1145, tasaEmpleador: 0.001, tasaTotal: 0.1155 },
    { clave: "uno", tasaTrabajador: 0.1046, tasaEmpleador: 0.001, tasaTotal: 0.1056 },
  ],
};

/**
 * Página con los mismos valores que SALIDA_COMPLETA, con las etiquetas y los
 * valores en bloques separados (la forma que el lector por regex no puede
 * leer y por la que entra el respaldo por IA).
 */
const TEXTO_PAGINA = htmlATexto(`
<p>Para cotizaciones a pagar en noviembre 2026 (remuneraciones octubre 2026).</p>
<p>Trab. Dependientes e Independientes:</p><p>$ 553.553</p>
<p>Para afiliados a una AFP (90 UF):</p><p>$ 3.712.287</p>
<p>Para afiliados al IPS (ex INP) (60 UF):</p><p>$ 2.463.432</p>
<p>Para Seguro de Cesantía (135,2 UF):</p><p>$ 5.576.680</p>
<p>Capital</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>
<p>Cuprum</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>
<p>Habitat</p><p>11,27%</p><p>0,1%</p><p>11,37%</p>
<p>PlanVital</p><p>11,16%</p><p>0,1%</p><p>11,26%</p>
<p>ProVida</p><p>11,45%</p><p>0,1%</p><p>11,55%</p>
<p>Modelo</p><p>10,58%</p><p>0,1%</p><p>10,68%</p>
<p>Uno</p><p>10,46%</p><p>0,1%</p><p>10,56%</p>`);

function clienteQueResponde(json: unknown): ClienteLLM {
  return { generar: async () => ({ texto: JSON.stringify(json) }) };
}

const LEIDO = "2026-11-07T12:30:00.000Z";

describe("leerParametrosPreviredConIA", () => {
  afterEach(() => setClienteParaTests(null));

  it("lee los 7 campos cuando el modelo devuelve todo completo", async () => {
    setClienteParaTests(clienteQueResponde(SALIDA_COMPLETA));
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO);
    expect(r.faltantes).toEqual([]);
    expect(r.parametros).toMatchObject({
      periodo: "2026-10",
      rentaMinima: 553_553,
      topeAfpUF: 90,
      topeIpsUF: 60,
      topeCesantiaUF: 135.2,
    });
    expect(r.parametros?.tasasAfp).toHaveLength(7);
    const habitat = r.parametros?.tasasAfp.find((t) => t.clave === "habitat");
    expect(habitat).toMatchObject({ tasaTrabajador: 0.1127, tasaEmpleador: 0.001, tasaTotal: 0.1137 });
  });

  it("si el modelo deja el período en null, lo reporta como faltante y no inventa nada", async () => {
    setClienteParaTests(clienteQueResponde({ ...SALIDA_COMPLETA, periodo: null }));
    const r = await leerParametrosPreviredConIA("texto sin período reconocible", LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toContain("período de las remuneraciones");
  });

  it("si falta una AFP completa, la reporta con el mismo rótulo que usa la lectura por regex", async () => {
    setClienteParaTests(
      clienteQueResponde({
        ...SALIDA_COMPLETA,
        tasasAfp: SALIDA_COMPLETA.tasasAfp.filter((t) => t.clave !== "habitat"),
      }),
    );
    const r = await leerParametrosPreviredConIA("texto sin Habitat", LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toContain("tasa de Habitat");
  });

  it("si una AFP viene con un porcentaje en null, la trata como faltante (no inventa el número)", async () => {
    setClienteParaTests(
      clienteQueResponde({
        ...SALIDA_COMPLETA,
        tasasAfp: SALIDA_COMPLETA.tasasAfp.map((t) =>
          t.clave === "uno" ? { ...t, tasaTotal: null } : t,
        ),
      }),
    );
    const r = await leerParametrosPreviredConIA("texto con Uno incompleto", LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toContain("tasa de Uno");
  });

  it("sin cliente inyectado y sin GEMINI_API_KEY, lanza antes de cualquier red (nunca llama a la IA real en tests)", async () => {
    const original = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      await expect(leerParametrosPreviredConIA("texto", LEIDO)).rejects.toThrow();
    } finally {
      if (original) process.env.GEMINI_API_KEY = original;
    }
  });
});

describe("leerParametrosPreviredConIA — cada cifra debe estar escrita en la página", () => {
  afterEach(() => setClienteParaTests(null));

  it("rechaza una renta mínima que el modelo inventó (no aparece en la página)", async () => {
    setClienteParaTests(clienteQueResponde({ ...SALIDA_COMPLETA, rentaMinima: 600_000 }));
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toEqual([
      "renta mínima imponible: el valor leído ($600.000) no aparece en la página",
    ]);
  });

  it("rechaza una tasa que la página no trae, nombrando la AFP y el porcentaje", async () => {
    setClienteParaTests(
      clienteQueResponde({
        ...SALIDA_COMPLETA,
        tasasAfp: SALIDA_COMPLETA.tasasAfp.map((t) =>
          t.clave === "provida" ? { ...t, tasaTrabajador: 0.1146, tasaTotal: 0.1156 } : t,
        ),
      }),
    );
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toEqual([
      "tasa de ProVida (cargo del trabajador): el valor leído (11,46%) no aparece en la página",
      "tasa de ProVida (total): el valor leído (11,56%) no aparece en la página",
    ]);
  });

  it("rechaza un período que contradice el encabezado de la página", async () => {
    setClienteParaTests(clienteQueResponde({ ...SALIDA_COMPLETA, periodo: "2026-09" }));
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toEqual([
      "período de las remuneraciones: se leyó 2026-09 pero el encabezado dice 2026-10",
    ]);
  });
});

describe("leerParametrosPreviredConIA — presupuesto de tiempo", () => {
  afterEach(() => setClienteParaTests(null));

  it("si el modelo no responde dentro del presupuesto, rechaza con ia_timeout (el cron alcanza a alertar)", async () => {
    setClienteParaTests({ generar: () => new Promise(() => {}) });
    const t0 = Date.now();
    await expect(
      leerParametrosPreviredConIA("texto", LEIDO, { presupuestoMs: 1_000 }),
    ).rejects.toMatchObject({ codigo: "ia_timeout" });
    expect(Date.now() - t0).toBeLessThan(5_000);
  });

  it("dentro del presupuesto devuelve la lectura normal", async () => {
    setClienteParaTests(clienteQueResponde(SALIDA_COMPLETA));
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO, { presupuestoMs: 5_000 });
    expect(r.faltantes).toEqual([]);
  });
});

describe("leerParametrosPreviredConIA — un modelo colgado no deja al cron sin lectura", () => {
  afterEach(() => setClienteParaTests(null));

  it("si el primer modelo se cuelga, prueba el siguiente de la cadena y lee", async () => {
    const llamados: string[] = [];
    setClienteParaTests({
      generar: (solicitud) => {
        llamados.push(solicitud.modelo);
        if (llamados.length === 1) return new Promise(() => {}); // modelo saturado: no responde
        return Promise.resolve({ texto: JSON.stringify(SALIDA_COMPLETA) });
      },
    });
    const r = await leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO, {
      presupuestoMs: 5_000,
      timeoutPorModeloMs: 100,
    });
    expect(r.faltantes).toEqual([]);
    expect(r.parametros?.periodo).toBe("2026-10");
    expect(llamados).toEqual(modelosCandidatos().slice(0, 2));
  });

  it("si todos se cuelgan, agota el presupuesto y rechaza con ia_timeout sin pasarse de tiempo", async () => {
    const llamados: string[] = [];
    setClienteParaTests({
      generar: (solicitud) => {
        llamados.push(solicitud.modelo);
        return new Promise(() => {});
      },
    });
    const t0 = Date.now();
    await expect(
      leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO, { presupuestoMs: 1_000, timeoutPorModeloMs: 300 }),
    ).rejects.toMatchObject({ codigo: "ia_timeout" });
    expect(Date.now() - t0).toBeLessThan(3_000);
    expect(llamados.length).toBeGreaterThanOrEqual(2);
    expect(llamados.length).toBeLessThanOrEqual(4);
  });

  it("un error que no es de tiempo (clave inválida) no rota de modelo: se propaga a la primera", async () => {
    const llamados: string[] = [];
    setClienteParaTests({
      generar: (solicitud) => {
        llamados.push(solicitud.modelo);
        return Promise.reject(new Error("400 API key not valid"));
      },
    });
    await expect(
      leerParametrosPreviredConIA(TEXTO_PAGINA, LEIDO, { presupuestoMs: 5_000, timeoutPorModeloMs: 100 }),
    ).rejects.toMatchObject({ codigo: "ia_no_disponible" });
    expect(llamados).toHaveLength(1);
  });
});
