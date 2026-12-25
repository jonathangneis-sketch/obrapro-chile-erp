import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHmac } from "crypto";

/**
 * Pasarela de pagos Flow: la firma HMAC-SHA256 y la forma de los requests son
 * el contrato con un tercero que cobra dinero real. El módulo lee las variables
 * de entorno al importarse, por eso cada prueba lo carga de nuevo con su entorno.
 */
const avisar = vi.hoisted(() => vi.fn(async () => ({ alertaNueva: true, correoEnviado: false })));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: avisar }));

const KEY = "KEY_TEST";
const SECRET = "SECRET_TEST";
const BASE = "https://flow.test/api";

const fetchMock = vi.fn();

async function cargar(env: { key?: string; secret?: string; base?: string | null } = {}) {
  vi.resetModules();
  vi.stubEnv("FLOW_API_KEY", env.key ?? KEY);
  vi.stubEnv("FLOW_SECRET_KEY", env.secret ?? SECRET);
  if (env.base === null) delete process.env.FLOW_BASE_URL;
  else vi.stubEnv("FLOW_BASE_URL", env.base ?? BASE);
  return import("../flowService");
}

const respuesta = (opts: { ok?: boolean; status?: number; texto?: string | Error; json?: unknown } = {}) => ({
  ok: opts.ok ?? true,
  status: opts.status ?? 200,
  text: async () => {
    if (opts.texto instanceof Error) throw opts.texto;
    return opts.texto ?? "";
  },
  json: async () => opts.json,
});

/** Recalcula la firma de forma independiente: parámetros ordenados por nombre, «nombrevalor» concatenados. */
const firmar = (params: URLSearchParams | Record<string, string>, secreto = SECRET) => {
  const pares = params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params);
  const sinFirma = pares.filter(([k]) => k !== "s").sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return createHmac("sha256", secreto).update(sinFirma.map(([k, v]) => `${k}${v}`).join("")).digest("hex");
};

const orden = {
  commerceOrder: "OC-1",
  subject: "Plan Pro",
  amount: 1500,
  email: "ana@x.cl",
  urlConfirmation: "https://a.cl/cb",
  urlReturn: "https://a.cl/ret",
};

beforeEach(() => {
  fetchMock.mockReset();
  avisar.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("flowConfigured", () => {
  it("true solo con clave y secreto reales", async () => {
    expect((await cargar()).flowConfigured()).toBe(true);
  });

  it.each([
    ["clave vacía", { key: "" }],
    ["secreto vacío", { secret: "" }],
    ["clave PENDIENTE", { key: "PENDIENTE" }],
    ["secreto PENDIENTE", { secret: "PENDIENTE" }],
    ["clave de plantilla YOUR_…", { key: "YOUR_FLOW_API_KEY" }],
    ["secreto de plantilla YOUR_…", { secret: "YOUR_FLOW_SECRET" }],
  ])("false con %s (valores de relleno de la instalación no cuentan como configurado)", async (_nombre, env) => {
    expect((await cargar(env)).flowConfigured()).toBe(false);
  });
});

describe("createFlowPayment", () => {
  it("firma con HMAC-SHA256 sobre los parámetros ordenados (vector conocido)", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "https://flow.test/pay" } }));
    const { createFlowPayment } = await cargar();
    await createFlowPayment({
      commerceOrder: "OC-1",
      subject: "Pago ñandú",
      amount: 1500,
      email: "ana@x.cl",
      urlConfirmation: "https://a.cl/cb",
      urlReturn: "https://a.cl/ret",
    });
    const body = fetchMock.mock.calls[0][1].body as URLSearchParams;
    expect(body.get("s")).toBe("1303c6b8d709f875d5bf7d31f3923409351e2f506f7f5e3fd5efa2c578764663");
    expect(body.get("s")).toBe(firmar(body));
  });

  it("hace POST form-urlencoded a /payment/create con todos los campos y moneda CLP / medio 9 por defecto", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "TOK", url: "https://flow.test/pay" } }));
    const { createFlowPayment } = await cargar();
    await createFlowPayment(orden);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/payment/create`);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/x-www-form-urlencoded" });
    const b = init.body as URLSearchParams;
    expect(Object.fromEntries(b.entries())).toEqual({
      apiKey: KEY,
      commerceOrder: "OC-1",
      subject: "Plan Pro",
      currency: "CLP",
      amount: "1500",
      email: "ana@x.cl",
      paymentMethod: "9",
      urlConfirmation: "https://a.cl/cb",
      urlReturn: "https://a.cl/ret",
      s: firmar(b),
    });
  });

  it("moneda y medio de pago explícitos reemplazan los valores por defecto (y entran en la firma)", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "https://flow.test/pay" } }));
    const { createFlowPayment } = await cargar();
    await createFlowPayment({ ...orden, currency: "UF", paymentMethod: 1 });
    const b = fetchMock.mock.calls[0][1].body as URLSearchParams;
    expect(b.get("currency")).toBe("UF");
    expect(b.get("paymentMethod")).toBe("1");
    expect(b.get("s")).toBe(firmar(b));
  });

  it("la firma depende del secreto y de cada campo: cambiar el monto la invalida", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "https://flow.test/pay" } }));
    const { createFlowPayment } = await cargar();
    await createFlowPayment(orden);
    await createFlowPayment({ ...orden, amount: 1501 });
    const f1 = (fetchMock.mock.calls[0][1].body as URLSearchParams).get("s");
    const f2 = (fetchMock.mock.calls[1][1].body as URLSearchParams).get("s");
    expect(f1).not.toBe(f2);
    expect(f1).not.toBe(firmar(fetchMock.mock.calls[0][1].body as URLSearchParams, "otro-secreto"));
  });

  it("devuelve el token, la URL y el enlace de redirección con el token", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "ABC123", url: "https://flow.test/pay" } }));
    const { createFlowPayment } = await cargar();
    expect(await createFlowPayment(orden)).toEqual({
      token: "ABC123",
      url: "https://flow.test/pay",
      redirectUrl: "https://flow.test/pay?token=ABC123",
    });
  });

  it("sin FLOW_BASE_URL usa el ambiente de pruebas (sandbox), nunca producción por omisión", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "u" } }));
    const { createFlowPayment } = await cargar({ base: null });
    await createFlowPayment(orden);
    expect(fetchMock.mock.calls[0][0]).toBe("https://sandbox.flow.cl/api/payment/create");
  });

  it("un rechazo de Flow se informa con el texto que devolvió", async () => {
    fetchMock.mockResolvedValue(respuesta({ ok: false, status: 400, texto: '{"code":105,"message":"monto inválido"}' }));
    const { createFlowPayment } = await cargar();
    await expect(createFlowPayment(orden)).rejects.toThrow('Flow /payment/create falló: {"code":105,"message":"monto inválido"}');
  });

  it("si ni siquiera se puede leer el cuerpo del error, informa el código HTTP", async () => {
    fetchMock.mockResolvedValue(respuesta({ ok: false, status: 502, texto: new Error("socket cerrado") }));
    const { createFlowPayment } = await cargar();
    await expect(createFlowPayment(orden)).rejects.toThrow("Flow /payment/create falló: 502");
  });

  it("un fallo de red sube como error (no devuelve un pago a medias)", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { createFlowPayment } = await cargar();
    await expect(createFlowPayment(orden)).rejects.toThrow("fetch failed");
  });

  it("los mensajes de error no filtran la clave secreta", async () => {
    fetchMock.mockResolvedValue(respuesta({ ok: false, status: 401, texto: "no autorizado" }));
    const { createFlowPayment } = await cargar();
    const error = await createFlowPayment(orden).catch((e: Error) => e);
    expect((error as Error).message).not.toContain(SECRET);
  });
});

describe("getFlowPaymentStatus", () => {
  const estado = { flowOrder: 99, commerceOrder: "OC-1", status: 2, amount: 1500, currency: "CLP" };

  it("consulta con GET, apiKey + token y la firma en la query (vector conocido)", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: estado }));
    const { getFlowPaymentStatus } = await cargar();
    await getFlowPaymentStatus("TOK123");
    const [url, init] = fetchMock.mock.calls[0];
    expect(init).toMatchObject({ method: "GET" });
    const u = new URL(url as string);
    expect(`${u.origin}${u.pathname}`).toBe(`${BASE}/payment/getStatus`);
    expect(Object.fromEntries(u.searchParams.entries())).toEqual({
      apiKey: KEY,
      token: "TOK123",
      s: "12e268a2ae1c0120e7cb91a6dfcb7e1791d1433667a52b1356ed290269b80a6e",
    });
    expect(u.searchParams.get("s")).toBe(firmar(u.searchParams));
  });

  it("un token con caracteres especiales viaja codificado en la URL pero se firma tal cual", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: estado }));
    const { getFlowPaymentStatus } = await cargar();
    await getFlowPaymentStatus("a b&c=d");
    const u = new URL(fetchMock.mock.calls[0][0] as string);
    expect(u.searchParams.get("token")).toBe("a b&c=d");
    expect(u.searchParams.get("s")).toBe(firmar(u.searchParams));
  });

  it("devuelve el estado tal como lo entrega Flow", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: estado }));
    const { getFlowPaymentStatus } = await cargar();
    expect(await getFlowPaymentStatus("T")).toEqual(estado);
  });

  it("un error HTTP se informa con el texto de Flow o, si no se puede leer, con el código", async () => {
    const { getFlowPaymentStatus } = await cargar();
    fetchMock.mockResolvedValueOnce(respuesta({ ok: false, status: 404, texto: "token inexistente" }));
    await expect(getFlowPaymentStatus("T")).rejects.toThrow("Flow /payment/getStatus falló: token inexistente");
    fetchMock.mockResolvedValueOnce(respuesta({ ok: false, status: 503, texto: new Error("x") }));
    await expect(getFlowPaymentStatus("T")).rejects.toThrow("Flow /payment/getStatus falló: 503");
  });
});

describe("SEC-05 / COB-19: ambiente de Flow", () => {
  const ok = () => fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "https://flow.cl/pay" } }));

  it("en producción real sin FLOW_BASE_URL falla de forma visible: error claro, aviso crítico y NO llama a Flow", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    const { createFlowPayment, FlowConfigError } = await cargar({ base: null });
    await expect(createFlowPayment(orden)).rejects.toBeInstanceOf(FlowConfigError);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledTimes(1);
    const falla = (avisar.mock.calls[0] as unknown as [{ gravedad: string; detalle: string[] }])[0];
    expect(falla.gravedad).toBe("critica");
    expect(falla.detalle.join(" ")).toContain("FLOW_BASE_URL");
  });

  it("en producción real con una URL de sandbox tampoco cobra", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    const { getFlowPaymentStatus, FlowConfigError } = await cargar({ base: "https://sandbox.flow.cl/api" });
    await expect(getFlowPaymentStatus("T")).rejects.toBeInstanceOf(FlowConfigError);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  it("en producción real con la URL de producción funciona", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    ok();
    const { createFlowPayment } = await cargar({ base: "https://www.flow.cl/api" });
    await createFlowPayment(orden);
    expect(fetchMock.mock.calls[0][0]).toBe("https://www.flow.cl/api/payment/create");
    expect(avisar).not.toHaveBeenCalled();
  });

  it("en Preview (NODE_ENV=production pero VERCEL_ENV=preview) sin FLOW_BASE_URL sigue usando el sandbox", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    ok();
    const { createFlowPayment } = await cargar({ base: null });
    await createFlowPayment(orden);
    expect(fetchMock.mock.calls[0][0]).toBe("https://sandbox.flow.cl/api/payment/create");
    expect(avisar).not.toHaveBeenCalled();
  });

  it("en desarrollo sin FLOW_BASE_URL usa el sandbox", async () => {
    vi.stubEnv("NODE_ENV", "development");
    ok();
    const { createFlowPayment } = await cargar({ base: null });
    await createFlowPayment(orden);
    expect(fetchMock.mock.calls[0][0]).toBe("https://sandbox.flow.cl/api/payment/create");
  });
});

describe("EST-09: tiempos de espera y errores de Flow", () => {
  it("toda llamada a Flow lleva un tope de tiempo (AbortSignal)", async () => {
    fetchMock.mockResolvedValue(respuesta({ json: { token: "T", url: "u" } }));
    const { createFlowPayment, getFlowPaymentStatus, FLOW_TIMEOUT_MS } = await cargar();
    await createFlowPayment(orden);
    fetchMock.mockResolvedValue(respuesta({ json: { status: 2 } }));
    await getFlowPaymentStatus("T");
    for (const [, init] of fetchMock.mock.calls) {
      expect((init as { signal?: unknown }).signal).toBeInstanceOf(AbortSignal);
    }
    expect(FLOW_TIMEOUT_MS).toBe(10_000);
  });

  it("si Flow no responde a tiempo, el error es controlado (FlowApiError sin código HTTP)", async () => {
    const t = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    fetchMock.mockRejectedValue(t);
    const { getFlowPaymentStatus, FlowApiError } = await cargar();
    const e = await getFlowPaymentStatus("T").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(FlowApiError);
    expect((e as { status: number | null }).status).toBeNull();
    expect((e as Error).message).toContain("no respondió");
  });

  it("un 4xx de Flow se distingue de un 5xx (token desconocido vs. Flow caído)", async () => {
    const { getFlowPaymentStatus } = await cargar();
    fetchMock.mockResolvedValue(respuesta({ ok: false, status: 400, texto: '{"code":108}' }));
    const e4 = await getFlowPaymentStatus("T").catch((x: unknown) => x as { esClienteError: boolean; status: number });
    expect(e4).toMatchObject({ status: 400, esClienteError: true });
    fetchMock.mockResolvedValue(respuesta({ ok: false, status: 503, texto: "caído" }));
    const e5 = await getFlowPaymentStatus("T").catch((x: unknown) => x as { esClienteError: boolean; status: number });
    expect(e5).toMatchObject({ status: 503, esClienteError: false });
  });
});
