/**
 * Tests del adaptador OpenFactura con `fetch` simulado (sin red, sin credenciales).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenFacturaProveedor, URL_BASE_OPENFACTURA, mapearEstadoProveedor } from "./openfactura";
import { ProveedorDTEError } from "./errores";
import { API_KEY_FALSA, documentoFacturaAfecta } from "./fixtures.test-util";

type Llamada = { url: string; init: RequestInit };

function fetchSimulado(respuestas: Array<Response | Error | (() => Response | Error)>) {
  const llamadas: Llamada[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    llamadas.push({ url: String(url), init: init ?? {} });
    const r = respuestas[Math.min(llamadas.length - 1, respuestas.length - 1)];
    const v = typeof r === "function" ? r() : r;
    if (v instanceof Error) throw v;
    return v.clone();
  });
  return { fn: fn as unknown as typeof fetch, llamadas };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const nuevo = (fetchImpl: typeof fetch, extra: Partial<ConstructorParameters<typeof OpenFacturaProveedor>[0]> = {}) =>
  new OpenFacturaProveedor({
    apiKey: API_KEY_FALSA,
    ambiente: "sandbox",
    fetchImpl,
    sleep: async () => undefined,
    ...extra,
  });

const OK = { TOKEN: "tok-123", FOLIO: 4521, RESOLUCION: { fecha: "2024-01-01", numero: 80 }, PDF: "JVBERi0xLjQK", XML: "PHhtbD4=" };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OpenFactura — emisión", () => {
  it("POST a /v2/dte/document del ambiente sandbox con apikey e Idempotency-Key", async () => {
    const { fn, llamadas } = fetchSimulado([json(OK)]);
    const doc = documentoFacturaAfecta("aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb");
    const r = await nuevo(fn).emitir(doc);

    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].url).toBe("https://dev-api.haulmer.com/v2/dte/document");
    expect(llamadas[0].init.method).toBe("POST");
    const h = llamadas[0].init.headers as Record<string, string>;
    expect(h.apikey).toBe(API_KEY_FALSA);
    expect(h["Idempotency-Key"]).toBe("aaaaaaaa-1111-2222-3333-bbbbbbbbbbbb");
    const body = JSON.parse(llamadas[0].init.body as string);
    expect(body.dte.Encabezado.IdDoc.TipoDTE).toBe(33);
    expect(body.dte.Encabezado.Totales.MntTotal).toBe(119_000);
    // La key va SOLO en el header, nunca en el cuerpo.
    expect(llamadas[0].init.body as string).not.toContain(API_KEY_FALSA);

    expect(r).toMatchObject({ folio: 4521, tipo: 33, estado: "pendiente", trackId: "tok-123" });
    expect(r.pdfBase64).toBe("JVBERi0xLjQK");
  });

  it("usa la URL de producción en ambiente produccion", async () => {
    const { fn, llamadas } = fetchSimulado([json(OK)]);
    await nuevo(fn, { ambiente: "produccion" }).emitir(documentoFacturaAfecta());
    expect(llamadas[0].url).toBe(`${URL_BASE_OPENFACTURA.produccion}/v2/dte/document`);
    expect(llamadas[0].url.startsWith("https://api.haulmer.com/")).toBe(true);
  });

  it("lee la respuesta sin importar mayúsculas y acepta el folio como texto", async () => {
    const { fn } = fetchSimulado([json({ token: "t", folio: "77" })]);
    const r = await nuevo(fn).emitir(documentoFacturaAfecta());
    expect(r.folio).toBe(77);
    expect(r.trackId).toBe("t");
  });

  it("2xx sin folio → resultado INCIERTO (el documento pudo emitirse), no un éxito", async () => {
    const { fn } = fetchSimulado([json({ TOKEN: "t" })]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e).toBeInstanceOf(ProveedorDTEError);
    expect(e.codigo).toBe("RESPUESTA_INVALIDA");
    expect(e.resultadoIncierto).toBe(true);
  });

  it("2xx con cuerpo ilegible → resultado incierto", async () => {
    const { fn } = fetchSimulado([new Response("<html>ok</html>", { status: 200 })]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.resultadoIncierto).toBe(true);
  });
});

describe("OpenFactura — errores del proveedor", () => {
  it("401 → AUTENTICACION, mensaje en español, definitivo (no incierto)", async () => {
    const { fn } = fetchSimulado([
      json({ statusCode: 401, message: "Access denied due to invalid subscription key. Make sure to provide a valid key for an active subscription." }, 401),
    ]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("AUTENTICACION");
    expect(e.status).toBe(401);
    expect(e.resultadoIncierto).toBe(false);
    expect(e.message).toMatch(/API key/);
    expect(e.message).toMatch(/Configuración → Integraciones/);
  });

  it("422 → VALIDACION con el detalle del proveedor, sin reintentos", async () => {
    const { fn, llamadas } = fetchSimulado([json({ error: { code: "OF-07", message: "RUT receptor inválido" } }, 422)]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("VALIDACION");
    expect(e.codigoProveedor).toBe("OF-07");
    expect(e.message).toContain("RUT receptor inválido");
    expect(e.resultadoIncierto).toBe(false);
    expect(llamadas).toHaveLength(1);
  });

  it("timeout al emitir → TIEMPO_AGOTADO, resultado incierto y SIN reintento automático", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "TimeoutError" });
    const { fn, llamadas } = fetchSimulado([abort]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("TIEMPO_AGOTADO");
    expect(e.resultadoIncierto).toBe(true);
    expect(e.reintentable).toBe(true);
    expect(e.message).toMatch(/no lo emitas de nuevo/i);
    expect(llamadas).toHaveLength(1);
  });

  it("el timeout real aborta la petición", async () => {
    vi.useFakeTimers();
    try {
      const fnColgado = vi.fn((_u: unknown, init?: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener("abort", () =>
            rej(Object.assign(new Error("abort"), { name: "AbortError" })),
          );
        }),
      ) as unknown as typeof fetch;
      const p = nuevo(fnColgado, { timeoutEmisionMs: 1000 }).emitir(documentoFacturaAfecta()).catch((x) => x);
      await vi.advanceTimersByTimeAsync(1100);
      const e = await p;
      expect(e.codigo).toBe("TIEMPO_AGOTADO");
    } finally {
      vi.useRealTimers();
    }
  });

  it("corte de red al emitir → RED, incierto, sin reintento automático", async () => {
    const { fn, llamadas } = fetchSimulado([new TypeError("fetch failed")]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("RED");
    expect(e.resultadoIncierto).toBe(true);
    expect(llamadas).toHaveLength(1);
  });

  it("500 al emitir → PROVEEDOR incierto, sin reintento automático (podría haber emitido)", async () => {
    const { fn, llamadas } = fetchSimulado([json({ message: "boom" }, 500)]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("PROVEEDOR");
    expect(e.resultadoIncierto).toBe(true);
    expect(llamadas).toHaveLength(1);
  });

  it("409 con Idempotency-Key → incierto (emisión previa o en curso), no 'rechazado'", async () => {
    const { fn } = fetchSimulado([json({ message: "conflict" }, 409)]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.resultadoIncierto).toBe(true);
  });

  it("429 se reintenta con la MISMA clave de idempotencia y termina emitiendo", async () => {
    const esperas: number[] = [];
    const { fn, llamadas } = fetchSimulado([
      json({ statusCode: 429, message: "Rate limit is exceeded. Try again in 1 seconds." }, 429, { "retry-after": "1" }),
      json(OK),
    ]);
    const r = await nuevo(fn, { sleep: async (ms) => void esperas.push(ms) }).emitir(documentoFacturaAfecta("kkkkkkkk-1111-2222-3333-444444444444"));
    expect(r.folio).toBe(4521);
    expect(llamadas).toHaveLength(2);
    expect((llamadas[1].init.headers as Record<string, string>)["Idempotency-Key"]).toBe(
      "kkkkkkkk-1111-2222-3333-444444444444",
    );
    expect(esperas).toEqual([1000]);
  });

  it("429 persistente → LIMITE tras agotar reintentos (definitivo, no incierto)", async () => {
    const { fn, llamadas } = fetchSimulado([json({ message: "Rate limit" }, 429)]);
    const e = await nuevo(fn, { maxReintentos: 2 }).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.codigo).toBe("LIMITE");
    expect(e.resultadoIncierto).toBe(false);
    expect(llamadas).toHaveLength(3);
  });
});

describe("OpenFactura — secretos", () => {
  it("la API key no aparece en mensajes de error ni siquiera si el proveedor la repite", async () => {
    const { fn } = fetchSimulado([json({ message: `Invalid key ${API_KEY_FALSA} for subscription` }, 401)]);
    const e = await nuevo(fn).emitir(documentoFacturaAfecta()).catch((x) => x);
    expect(e.message).not.toContain(API_KEY_FALSA);
    expect(e.message).toContain("***");
    expect(JSON.stringify(e)).not.toContain(API_KEY_FALSA);
  });

  it("la key no aparece en el objeto proveedor (JSON, inspect, spread) ni en la consola", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const p = nuevo(fetchSimulado([json(OK)]).fn);
    expect(JSON.stringify(p)).not.toContain(API_KEY_FALSA);
    expect(JSON.stringify({ ...p })).not.toContain(API_KEY_FALSA);
    expect(Object.values(p).join("|")).not.toContain(API_KEY_FALSA);
    expect(String(p)).not.toContain(API_KEY_FALSA);
    console.log(p);
    // El adaptador no escribe en consola en ningún camino de error.
    expect(log.mock.calls.flat().map(String).join(" ")).not.toContain(API_KEY_FALSA);
    expect(err).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("sin API key no se puede construir", () => {
    expect(() => new OpenFacturaProveedor({ apiKey: "  ", ambiente: "sandbox" })).toThrow(/API key/);
  });

  it("no escribe nada en consola al fallar la emisión", async () => {
    const spies = (["log", "error", "warn", "info", "debug"] as const).map((k) =>
      vi.spyOn(console, k).mockImplementation(() => undefined),
    );
    const { fn } = fetchSimulado([json({ message: "x" }, 401)]);
    await nuevo(fn).emitir(documentoFacturaAfecta()).catch(() => undefined);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});

describe("OpenFactura — estado, PDF y prueba de conexión", () => {
  const ref = { trackId: "t", tipo: 33 as const, folio: 4521, rutEmisor: "76.795.561-8" };

  it("consultarEstado: arma la ruta con RUT sin puntos, tipo y folio", async () => {
    const { fn, llamadas } = fetchSimulado([json({ status: "Aceptado por el SII" })]);
    const r = await nuevo(fn).consultarEstado(ref);
    expect(llamadas[0].url).toBe("https://dev-api.haulmer.com/v2/dte/document/76795561-8/33/4521/status");
    expect(llamadas[0].init.method).toBe("GET");
    expect(r.estado).toBe("aceptado");
  });

  it("las lecturas sí se reintentan ante 503", async () => {
    const { fn, llamadas } = fetchSimulado([json({}, 503), json({ status: "rechazado" })]);
    const r = await nuevo(fn).consultarEstado(ref);
    expect(llamadas).toHaveLength(2);
    expect(r.estado).toBe("rechazado");
  });

  it("estado desconocido NUNCA se marca aceptado por suposición", () => {
    expect(mapearEstadoProveedor("EN PROCESO")).toBe("pendiente");
    expect(mapearEstadoProveedor(undefined)).toBe("pendiente");
    expect(mapearEstadoProveedor("")).toBe("pendiente");
    expect(mapearEstadoProveedor("Aceptado")).toBe("aceptado");
    expect(mapearEstadoProveedor("Rechazado por el SII")).toBe("rechazado");
  });

  it("obtenerPDF devuelve base64 o falla con mensaje claro", async () => {
    const pdf = "A".repeat(200);
    const ok = await nuevo(fetchSimulado([json({ pdf })]).fn).obtenerPDF(ref);
    expect(ok.base64).toBe(pdf);
    const e = await nuevo(fetchSimulado([json({ otro: 1 })]).fn).obtenerPDF(ref).catch((x) => x);
    expect(e.codigo).toBe("RESPUESTA_INVALIDA");
  });

  it("probarConexion: 200 → ok; 401 → mensaje de key rechazada; sin filtrar la key", async () => {
    const ok = await nuevo(fetchSimulado([json({ razonSocial: "X" })]).fn).probarConexion();
    expect(ok.ok).toBe(true);
    const mal = await nuevo(fetchSimulado([json({ message: "invalid subscription key" }, 401)]).fn).probarConexion();
    expect(mal.ok).toBe(false);
    expect(mal.mensaje).toMatch(/API key/);
    expect(mal.mensaje).not.toContain(API_KEY_FALSA);
  });
});
