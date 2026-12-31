import { describe, expect, it, vi } from "vitest";
import {
  consultarCmf,
  consultarSerieAnual,
  crearConsultaSerieAnual,
  diaChilenoDeFechaIso,
  obtenerIndicadorConRespaldo,
  parsearNumeroCmf,
  parsearSerieAnual,
  valorDeSerieAnual,
} from "../fuentesIndicadores";

/**
 * Fuentes de indicadores (alerta 9-dic-2026): mindicador.cl cae → responde la
 * alterna (CMF, solo con llave) → si todas caen, el error nombra qué pasó.
 * Todo con `fetch` falso: no hay red ni llaves reales.
 */
const FECHA = "2026-12-09";
const LLAVE = "llave-de-prueba-123";
const sinEspera = async () => undefined;

const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });
const mind = (valor: number) => json({ serie: [{ fecha: `${FECHA}T03:00:00.000Z`, valor }] });
const cmf = (clave: string, valor: string) => json({ [clave]: [{ Valor: valor, Fecha: FECHA }] });

describe("parsearNumeroCmf", () => {
  it("entiende el formato chileno y variantes", () => {
    expect(parsearNumeroCmf("39.123,45")).toBe(39123.45);
    expect(parsearNumeroCmf("72.802")).toBe(72802);
    expect(parsearNumeroCmf("940,5")).toBe(940.5);
    expect(parsearNumeroCmf("39123.45")).toBe(39123.45);
    expect(parsearNumeroCmf(40_000)).toBe(40_000);
  });
  it("rechaza lo que no es número", () => {
    expect(parsearNumeroCmf("")).toBeNull();
    expect(parsearNumeroCmf("abc")).toBeNull();
    expect(parsearNumeroCmf(undefined)).toBeNull();
    expect(parsearNumeroCmf(NaN)).toBeNull();
  });
});

describe("obtenerIndicadorConRespaldo", () => {
  it("usa mindicador cuando responde y no toca la fuente alterna", async () => {
    const f = vi.fn(async () => mind(41_000));
    const r = await obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r).toEqual({ valor: 41_000, fuente: "mindicador.cl" });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("1 de enero y mindicador todavía en diciembre: no guarda la UTM ni la UF viejas, usa las del SII", async () => {
    const utmSii = "<table><tr><th>Enero</th><td>73.239</td><td>878.868</td></tr></table>";
    const ufSii = "<h2>Enero</h2><table><tr><th>1</th><td>41.686,55</td><th>2</th><td>41.694,59</td></tr></table>";
    const f = vi.fn(async (url: string) => {
      if (url.includes("sii.cl")) return new Response(url.includes("/utm/") ? utmSii : ufSii);
      if (/\/2027$/.test(url)) return json({ serie: [] });
      return json({
        serie: url.endsWith("/utm")
          ? [{ fecha: "2026-12-01T03:00:00.000Z", valor: 72_802 }]
          : [{ fecha: "2026-12-31T03:00:00.000Z", valor: 41_678.5 }],
      });
    });
    const deps = { fetchFn: f as never, esperar: sinEspera };
    expect((await obtenerIndicadorConRespaldo("utm", "2027-01-01", deps)).valor).toBe(73_239);
    expect((await obtenerIndicadorConRespaldo("uf", "2027-01-01", deps)).valor).toBe(41_686.55);
  });

  it("fuente 1 cae (3 intentos) y la fuente 2 responde", async () => {
    const urls: string[] = [];
    const f = vi.fn(async (url: string) => {
      urls.push(url);
      if (url.includes("mindicador.cl")) throw new Error("fetch failed");
      return cmf("UFs", "41.000,50");
    });
    const r = await obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r).toEqual({ valor: 41_000.5, fuente: "api.cmfchile.cl" });
    // 3 intentos del diario + 2 de la serie anual, antes de pasar a la CMF.
    expect(urls.filter((u) => u.includes("mindicador.cl"))).toHaveLength(5);
    expect(urls.filter((u) => /mindicador\.cl\/api\/uf\/2026$/.test(u))).toHaveLength(2);
    expect(urls.at(-1)).toContain("api.cmfchile.cl/api-sbifv3/recursos_api/uf/2026/12");
  });

  it("la UTM mensual de la CMF también se resuelve (valor del día 1)", async () => {
    const f = vi.fn(async (url: string) =>
      url.includes("mindicador.cl")
        ? new Response("x", { status: 500 })
        : json({ UTMs: [{ Valor: "72.802", Fecha: "2026-12-01" }] }),
    );
    const r = await obtenerIndicadorConRespaldo("utm", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r).toEqual({ valor: 72_802, fuente: "api.cmfchile.cl" });
  });

  it("sin llave de la CMF no consulta la alterna y el error lo dice", async () => {
    const f = vi.fn(async () => {
      throw Object.assign(new Error("t"), { name: "TimeoutError" });
    });
    await expect(
      obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, esperar: sinEspera }),
    ).rejects.toThrow(/mindicador\.cl: uf no respondió en 8 s.*sii\.cl: uf \(2026\) no respondió en 8 s.*falta CMF_API_KEY/);
    // 3 diarias + 2 de la serie anual de mindicador + 1 del SII (respaldo oficial, un solo intento).
    expect(f).toHaveBeenCalledTimes(6);
  });

  it("si todas caen el error nombra el indicador y las dos fuentes, sin filtrar la llave", async () => {
    const f = vi.fn(async (url: string) => {
      if (url.includes("mindicador.cl")) return new Response("x", { status: 500 });
      throw new Error(`fetch failed ${url}`); // un error que incluyera la URL con la llave
    });
    const err = await obtenerIndicadorConRespaldo("utm", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera }).catch(
      (e: Error) => e,
    );
    expect(err).toBeInstanceOf(Error);
    const msg = (err as Error).message;
    expect(msg).toContain("mindicador.cl: utm → HTTP 500");
    expect(msg).toContain("api.cmfchile.cl: utm");
    expect(msg).not.toContain(LLAVE);
  });

  it("un valor 0 o negativo no se acepta como válido", async () => {
    const f = vi.fn(async (url: string) => (url.includes("mindicador.cl") ? mind(0) : cmf("UFs", "41.000,00")));
    const r = await obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r.fuente).toBe("api.cmfchile.cl");
  });
});

describe("IPC", () => {
  it("el IPC puede ser 0 o negativo y se acepta; el resto de indicadores exige > 0", async () => {
    const f = vi.fn(async () => mind(-0.1));
    const r = await obtenerIndicadorConRespaldo("ipc", FECHA, { fetchFn: f as never, esperar: sinEspera });
    expect(r).toEqual({ valor: -0.1, fuente: "mindicador.cl" });
    const g = vi.fn(async () => mind(-1));
    await expect(obtenerIndicadorConRespaldo("dolar", FECHA, { fetchFn: g as never, esperar: sinEspera })).rejects.toThrow(
      /valor no válido/,
    );
  });
});

describe("consultarCmf", () => {
  it("HTTP de error o respuesta sin datos fallan con mensaje claro", async () => {
    await expect(consultarCmf("uf", FECHA, LLAVE, (async () => new Response("", { status: 403 })) as never)).rejects.toThrow(
      "api.cmfchile.cl: uf → HTTP 403",
    );
    await expect(consultarCmf("uf", FECHA, LLAVE, (async () => json({ UFs: [] })) as never)).rejects.toThrow(
      /sin valor de uf/,
    );
  });
});

describe("serie anual de mindicador", () => {
  it("diaChilenoDeFechaIso: la medianoche chilena (03:00Z verano, 04:00Z invierno) es el mismo día", () => {
    expect(diaChilenoDeFechaIso("2026-12-31T03:00:00.000Z")).toBe("2026-12-31");
    expect(diaChilenoDeFechaIso("2027-01-01T03:00:00.000Z")).toBe("2027-01-01");
    expect(diaChilenoDeFechaIso("2026-07-01T04:00:00.000Z")).toBe("2026-07-01");
    expect(diaChilenoDeFechaIso("2026-01-01T03:00:00.000Z")).toBe("2026-01-01");
  });
  it("diaChilenoDeFechaIso: T03:00Z y T04:00Z según el horario de Chile (verano UTC-3, invierno UTC-4)", () => {
    // Verano (UTC-3): 03:00Z es la medianoche; 04:00Z son las 01:00 del mismo día.
    expect(diaChilenoDeFechaIso("2026-01-15T03:00:00.000Z")).toBe("2026-01-15");
    expect(diaChilenoDeFechaIso("2026-01-15T04:00:00.000Z")).toBe("2026-01-15");
    // Invierno (UTC-4): 04:00Z es la medianoche; 03:00Z serían las 23:00 del día anterior → se descarta.
    expect(diaChilenoDeFechaIso("2026-07-15T04:00:00.000Z")).toBe("2026-07-15");
    expect(diaChilenoDeFechaIso("2026-07-15T03:00:00.000Z")).toBeNull();
  });
  it("diaChilenoDeFechaIso: cambios de horario (abril y septiembre)", () => {
    // Domingo 5-abr-2026: el reloj se retrasó el sábado a las 24:00, la medianoche llega como 04:00Z.
    expect(diaChilenoDeFechaIso("2026-04-05T04:00:00.000Z")).toBe("2026-04-05");
    // Domingo 6-sep-2026: se adelantó el reloj, no hay medianoche; la primera hora es 01:00 = 04:00Z.
    expect(diaChilenoDeFechaIso("2026-09-06T04:00:00.000Z")).toBe("2026-09-06");
    expect(diaChilenoDeFechaIso("2026-09-05T04:00:00.000Z")).toBe("2026-09-05");
  });
  it("diaChilenoDeFechaIso: una hora que no es la medianoche chilena se DESCARTA, no se adivina el día", () => {
    expect(diaChilenoDeFechaIso("2026-12-15T00:00:00.000Z")).toBeNull(); // 21:00 del día anterior
    expect(diaChilenoDeFechaIso("2026-12-15T02:00:00.000Z")).toBeNull(); // 23:00 del día anterior
    expect(diaChilenoDeFechaIso("2026-12-15T12:00:00.000Z")).toBeNull(); // 09:00
    expect(diaChilenoDeFechaIso("2026-12-15T06:00:00.000Z")).toBeNull(); // 03:00 local: fuera de 00:00-02:59
    expect(parsearSerieAnual({ serie: [{ fecha: "2026-12-15T12:00:00.000Z", valor: 40_000 }, { fecha: "2026-12-16T03:00:00.000Z", valor: 40_010 }] })).toEqual([
      { fecha: "2026-12-16", valor: 40_010 },
    ]);
  });
  it("diaChilenoDeFechaIso: fecha sin hora se toma tal cual; basura es null", () => {
    expect(diaChilenoDeFechaIso("2026-12-31")).toBe("2026-12-31");
    expect(diaChilenoDeFechaIso("2026-13-45")).toBeNull();
    expect(diaChilenoDeFechaIso("hola")).toBeNull();
    expect(diaChilenoDeFechaIso(undefined)).toBeNull();
    expect(diaChilenoDeFechaIso(20261231)).toBeNull();
  });

  it("parsearSerieAnual: conserva válidos, descarta ceros, negativos, texto y fechas rotas, y ordena por día", () => {
    const r = parsearSerieAnual({
      serie: [
        { fecha: "2026-12-31T03:00:00.000Z", valor: 41_678.5 },
        { fecha: "2026-01-01T03:00:00.000Z", valor: 39_700.1 },
        { fecha: "2026-01-02T03:00:00.000Z", valor: 0 },
        { fecha: "2026-01-03T03:00:00.000Z", valor: -5 },
        { fecha: "2026-01-04T03:00:00.000Z", valor: "39700" },
        { fecha: "2026-01-05T03:00:00.000Z", valor: null },
        { fecha: "2026-01-06T03:00:00.000Z", valor: Number.NaN },
        { fecha: "no es fecha", valor: 39_000 },
        { valor: 39_000 },
        null,
      ],
    });
    expect(r).toEqual([
      { fecha: "2026-01-01", valor: 39_700.1 },
      { fecha: "2026-12-31", valor: 41_678.5 },
    ]);
  });
  it("parsearSerieAnual: cuerpos que no son una serie dan lista vacía", () => {
    expect(parsearSerieAnual(null)).toEqual([]);
    expect(parsearSerieAnual({})).toEqual([]);
    expect(parsearSerieAnual({ serie: "x" })).toEqual([]);
    expect(parsearSerieAnual("texto")).toEqual([]);
  });

  it("fin de año: la serie del año trae el 31-dic y el 1-ene del año siguiente viene en la serie siguiente", () => {
    const s2026 = parsearSerieAnual({ serie: [{ fecha: "2026-12-31T03:00:00.000Z", valor: 41_678.5 }] });
    const s2027 = parsearSerieAnual({ serie: [{ fecha: "2027-01-01T03:00:00.000Z", valor: 41_690 }] });
    expect(valorDeSerieAnual("uf", s2026, "2026-12-31")).toBe(41_678.5);
    expect(valorDeSerieAnual("uf", s2026, "2027-01-01")).toBeNull();
    expect(valorDeSerieAnual("uf", s2027, "2027-01-01")).toBe(41_690);
  });

  it("valorDeSerieAnual: la UF exige el mismo día y la UTM el mismo mes (no arrastra valores viejos)", () => {
    const uf = [{ fecha: "2026-12-08", valor: 1 }];
    expect(valorDeSerieAnual("uf", uf, "2026-12-09")).toBeNull();
    const utm = [{ fecha: "2026-11-01", valor: 70_000 }, { fecha: "2026-12-01", valor: 70_500 }];
    expect(valorDeSerieAnual("utm", utm, "2026-12-15")).toBe(70_500);
    expect(valorDeSerieAnual("utm", utm, "2026-11-30")).toBe(70_000);
    expect(valorDeSerieAnual("utm", utm, "2027-01-02")).toBeNull();
    expect(valorDeSerieAnual("utm", utm, "2026-10-31")).toBeNull();
  });

  it("consultarSerieAnual pide /api/{codigo}/{año} con tope de tiempo y errores claros sin URL", async () => {
    const f = vi.fn(async () => json({ serie: [{ fecha: "2026-12-09T03:00:00.000Z", valor: 41_000 }] }));
    expect(await consultarSerieAnual("uf", "2026", f as never)).toEqual([{ fecha: "2026-12-09", valor: 41_000 }]);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://mindicador.cl/api/uf/2026");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    await expect(consultarSerieAnual("uf", "2026", (async () => new Response("", { status: 500 })) as never)).rejects.toThrow(
      "mindicador.cl: uf (serie 2026) → HTTP 500",
    );
    await expect(consultarSerieAnual("utm", "2026", (async () => json({ serie: [{ valor: 0 }] })) as never)).rejects.toThrow(
      /sin valores válidos/,
    );
    await expect(
      consultarSerieAnual("uf", "2026", (async () => {
        throw Object.assign(new Error("t"), { name: "TimeoutError" });
      }) as never),
    ).rejects.toThrow("mindicador.cl: uf (serie 2026) no respondió en 8 s");
  });

  it("crearConsultaSerieAnual reutiliza la misma consulta (caché) y reintenta 2 veces", async () => {
    let n = 0;
    const f = vi.fn(async () => {
      n++;
      return n === 1 ? new Response("x", { status: 500 }) : json({ serie: [{ fecha: "2026-12-09T03:00:00.000Z", valor: 41_000 }] });
    });
    const consulta = crearConsultaSerieAnual(f as never, sinEspera);
    const [a, b] = await Promise.all([consulta("uf", "2026"), consulta("uf", "2026")]);
    expect(a).toBe(b);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("tercer intento: el diario cae y la serie anual da el valor de hoy (fuente anotada), sin tocar la CMF", async () => {
    const urls: string[] = [];
    const f = vi.fn(async (url: string) => {
      urls.push(url);
      if (url.endsWith("/api/uf")) return new Response("x", { status: 500 });
      return json({ serie: [{ fecha: "2026-12-08T03:00:00.000Z", valor: 40_990 }, { fecha: `${FECHA}T03:00:00.000Z`, valor: 41_000 }] });
    });
    const r = await obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r).toEqual({ valor: 41_000, fuente: "serie anual (mindicador.cl o sii.cl)" });
    expect(urls.some((u) => u.includes("cmfchile"))).toBe(false);
  });

  it("si la serie anual no trae el día de hoy, sigue a la CMF; con la UTM del mes basta el día 1", async () => {
    const f = vi.fn(async (url: string) => {
      if (url.includes("cmfchile")) return cmf("UFs", "41.000,50");
      if (url.endsWith("/api/uf")) return new Response("x", { status: 500 });
      return json({ serie: [{ fecha: "2026-12-08T03:00:00.000Z", valor: 40_990 }] });
    });
    const r = await obtenerIndicadorConRespaldo("uf", FECHA, { fetchFn: f as never, cmfApiKey: LLAVE, esperar: sinEspera });
    expect(r.fuente).toBe("api.cmfchile.cl");

    const g = vi.fn(async (url: string) =>
      url.endsWith("/api/utm") ? new Response("x", { status: 500 }) : json({ serie: [{ fecha: "2026-12-01T03:00:00.000Z", valor: 70_500 }] }),
    );
    expect(await obtenerIndicadorConRespaldo("utm", FECHA, { fetchFn: g as never, esperar: sinEspera })).toEqual({
      valor: 70_500,
      fuente: "serie anual (mindicador.cl o sii.cl)",
    });
  });

  it("dólar, euro e IPC no usan la serie anual", async () => {
    const f = vi.fn(async () => new Response("x", { status: 500 }));
    await expect(obtenerIndicadorConRespaldo("dolar", FECHA, { fetchFn: f as never, esperar: sinEspera })).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(3);
  });
});
