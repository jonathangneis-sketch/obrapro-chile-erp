import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  captureException: vi.fn(),
  setTag: vi.fn(),
  setExtra: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({
  captureException: h.captureException,
  withScope: (fn: (s: unknown) => void) => fn({ setTag: h.setTag, setExtra: h.setExtra }),
  captureRequestError: vi.fn(),
}));

import { esClaveSecreta, limpiarEventoSentry, limpiarTexto } from "../sentryScrub";
import { opcionesSentry } from "../sentryConfig";
import { ApiError, handleApiError } from "../apiError";

beforeEach(() => vi.clearAllMocks());

describe("limpiarTexto (sin datos personales)", () => {
  it("tapa RUT con y sin puntos", () => {
    expect(limpiarTexto("falló el login de 12.345.678-5 y de 9876543-K")).not.toMatch(/12\.345\.678|9876543/);
  });
  it("tapa correos, incluido el sintético del portal", () => {
    const t = limpiarTexto("usuario juan@empresa.cl y 123456785@portal.obrapro.cl");
    expect(t).not.toContain("@");
  });
  it("tapa tokens Bearer, JWT y parámetros secretos de URL", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk";
    const t = limpiarTexto(`Authorization: Bearer abcdef1234567890 jwt=${jwt} url=/x?key=AIzaSyDUMMYDUMMYDUMMYDUMMY1234&a=1`);
    expect(t).not.toContain("abcdef1234567890");
    expect(t).not.toContain(jwt);
    expect(t).not.toContain("AIzaSy");
    expect(t).toContain("a=1");
  });
  it("no toca texto normal ni números comunes", () => {
    const t = "Error al leer el proyecto 12345 en la obra, monto 1500000";
    expect(limpiarTexto(t)).toBe(t);
  });
});

describe("limpiarEventoSentry", () => {
  it("deja solo id, empresaId y rol del usuario", () => {
    const e = limpiarEventoSentry({
      user: { id: "u1", empresaId: "o1", rol: "ADMIN", email: "a@b.cl", ip_address: "1.2.3.4", username: "x" },
    });
    expect(e.user).toEqual({ id: "u1", empresaId: "o1", rol: "ADMIN" });
  });
  it("limpia mensajes, excepciones, breadcrumbs, extra y petición", () => {
    const e = limpiarEventoSentry({
      message: "rut 12.345.678-5",
      exception: { values: [{ value: "no existe 12345678-5 ni a@b.cl" }] },
      breadcrumbs: [{ message: "GET /x?token=abc123", data: { rut: "12.345.678-5", ok: 1 } }],
      extra: { password: "x", nota: "correo a@b.cl" },
      request: {
        url: "https://x.cl/api?key=secreto1234",
        headers: { authorization: "Bearer zzzzzzzzzz", cookie: "s=1", "user-agent": "ua" },
        cookies: { s: "1" },
        data: { rut: "12.345.678-5", sueldo: 1 },
      },
    });
    const s = JSON.stringify(e);
    expect(s).not.toMatch(/12\.345\.678|12345678|a@b\.cl|secreto1234|zzzzzzzzzz|abc123/);
    expect(e.request?.data).toBeUndefined();
    expect(e.request?.cookies).toBeUndefined();
    expect(e.request?.headers).toEqual({ "user-agent": "ua" });
    expect((e.extra as Record<string, unknown>).password).toBe("[oculto]");
  });
  it("no lanza con eventos raros", () => {
    expect(() => limpiarEventoSentry({} as object)).not.toThrow();
    expect(() => limpiarEventoSentry({ request: { headers: null } } as unknown as object)).not.toThrow();
  });
});

describe("nombres de clave sensibles", () => {
  it("'ruta' NO es sensible (antes salía siempre como [oculto])", () => {
    expect(esClaveSecreta("ruta")).toBe(false);
    expect(esClaveSecreta("route")).toBe(false);
    const e = limpiarEventoSentry({ extra: { ruta: "/api/billing/pagar", metodo: "POST" } });
    expect((e.extra as Record<string, unknown>).ruta).toBe("/api/billing/pagar");
  });
  it.each(["rut", "RUT", "rutTrabajador", "rut_trabajador", "token", "accessToken", "password", "apiKey", "api_key", "email", "userEmail", "correo", "cookie", "ticket", "Authorization", "private-key"])(
    "'%s' sí es sensible",
    (k) => {
      expect(esClaveSecreta(k)).toBe(true);
      const e = limpiarEventoSentry({ extra: { [k]: "valor-secreto" } });
      expect((e.extra as Record<string, unknown>)[k]).toBe("[oculto]");
    },
  );
});

describe("ticket de Mercado Público, spans y migas", () => {
  const TICKET = "F8537A18-6766-4DEF-9E59-426B4FEE0E5D";
  it("tapa ticket= en texto, URL de petición, breadcrumbs y spans", () => {
    const url = `https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?fecha=01012026&ticket=${TICKET}`;
    const e = limpiarEventoSentry({
      message: `falló ${url}`,
      request: { url },
      breadcrumbs: [{ message: `GET ${url}`, data: { url, status_code: 500 } }],
      spans: [{ description: `GET ${url}`, data: { "http.url": url, "http.query": `ticket=${TICKET}` } }],
    });
    const s = JSON.stringify(e);
    expect(s).not.toContain(TICKET);
    expect(s).toContain("fecha=01012026");
    expect(s).toContain("status_code");
  });
  it("no falla con spans raros", () => {
    expect(() => limpiarEventoSentry({ spans: [{}, { description: 1 }] } as unknown as object)).not.toThrow();
  });
});

describe("opcionesSentry", () => {
  it("sin DSN no se activa, aunque sea producción", () => {
    const o = opcionesSentry({ VERCEL_ENV: "production" });
    expect(o.dsn).toBeUndefined();
    expect(o.enabled).toBe(false);
  });
  it("producción con DSN: activo, 10 % de trazas, release = SHA del commit", () => {
    const o = opcionesSentry({
      NEXT_PUBLIC_SENTRY_DSN: "https://k@o0.ingest.sentry.io/1",
      VERCEL_ENV: "production",
      VERCEL_GIT_COMMIT_SHA: "abc1234",
    });
    expect(o.enabled).toBe(true);
    expect(o.tracesSampleRate).toBe(0.1);
    expect(o.release).toBe("abc1234");
    expect(o.environment).toBe("production");
    expect(o.sendDefaultPii).toBe(false);
  });
  it("preview con DSN: no envía y sin trazas", () => {
    const o = opcionesSentry({ NEXT_PUBLIC_SENTRY_DSN: "https://k@o0.ingest.sentry.io/1", VERCEL_ENV: "preview" });
    expect(o.enabled).toBe(false);
    expect(o.tracesSampleRate).toBe(0);
  });
  it("beforeSend limpia el evento", () => {
    const o = opcionesSentry({});
    const e = o.beforeSend({ message: "a@b.cl" } as { message: string });
    expect(e?.message).not.toContain("@");
  });
});

describe("handleApiError → Sentry", () => {
  it("un 500 se envía a Sentry con su contexto y requestId", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = handleApiError("billing/pagar", new Error("falló para 12.345.678-5"));
    expect(res.status).toBe(500);
    expect(h.captureException).toHaveBeenCalledTimes(1);
    expect(h.setTag).toHaveBeenCalledWith("api.contexto", "billing/pagar");
    const { requestId } = (await res.json()) as { requestId: string };
    expect(h.setTag).toHaveBeenCalledWith("request_id", requestId);
  });
  it("un 4xx (ApiError) NO se envía", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    handleApiError("x", new ApiError(403, "no"));
    expect(h.captureException).not.toHaveBeenCalled();
  });
  it("severidad warn NO se envía", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    handleApiError("x", new Error("e"), undefined, "warn");
    expect(h.captureException).not.toHaveBeenCalled();
  });
  it("si Sentry mismo falla, la respuesta al usuario no cambia", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.captureException.mockImplementationOnce(() => {
      throw new Error("sentry caído");
    });
    expect(handleApiError("x", new Error("e")).status).toBe(500);
  });
  it("el texto del error del cliente no cambia", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const body = (await handleApiError("x", new Error("secreto")).json()) as { error: string };
    expect(body.error).toBe("Error interno del servidor");
  });
});
