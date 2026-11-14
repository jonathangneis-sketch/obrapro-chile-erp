import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setClienteParaTests, type ClienteLLM } from "@/lib/ai/asistentes";
import { leerParametrosPreviredConIA } from "../parametrosPreviredIaService";

/** Salida completa y válida, como la devolvería el modelo para el texto real del 7-nov-2026. */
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

function clienteQueResponde(json: unknown): ClienteLLM {
  return { generar: async () => ({ texto: JSON.stringify(json) }) };
}

const LEIDO = "2026-11-07T12:30:00.000Z";

describe("leerParametrosPreviredConIA", () => {
  afterEach(() => setClienteParaTests(null));

  it("lee los 7 campos cuando el modelo devuelve todo completo", async () => {
    setClienteParaTests(clienteQueResponde(SALIDA_COMPLETA));
    const r = await leerParametrosPreviredConIA("texto cualquiera de la página", LEIDO);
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
    const r = await leerParametrosPreviredConIA("texto", LEIDO, { presupuestoMs: 5_000 });
    expect(r.faltantes).toEqual([]);
  });
});
