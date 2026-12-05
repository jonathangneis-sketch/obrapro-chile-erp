import { beforeEach, afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";

/**
 * ObraPro Chile — Rutas de facturación electrónica (proveedor externo).
 *
 * Cubre de punta a punta (ruta → fachada → orquestador → adaptador, con `fetch`
 * y Firestore simulados): sesión/rol, 409 sin proveedor configurado, tenant del
 * token, emisión idempotente, errores del proveedor y — lo más importante — que
 * la API key NUNCA aparece en respuestas, en logs ni en texto plano en Firestore.
 */

const API_KEY = "KEY_SECRETA_RUTA_0123456789abcdef";

const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const docs = new Map<string, Doc>();
  const sesion: { actual: null | { uid: string; organizationId: string; role: string; rolAplicacion: string } } = {
    actual: null,
  };

  const refDe = (path: string) => ({
    path,
    id: path.split("/").pop()!,
    get: async () => ({ exists: docs.has(path), data: () => (docs.has(path) ? { ...docs.get(path)! } : undefined) }),
    set: async (data: Doc, opts?: { merge?: boolean }) => {
      docs.set(path, opts?.merge ? { ...(docs.get(path) ?? {}), ...data } : { ...data });
    },
    delete: async () => void docs.delete(path),
    collection: (sub: string) => colDe(`${path}/${sub}`),
  });
  const colDe = (path: string) => ({ doc: (id: string) => refDe(`${path}/${id}`) });

  const adminDb = () => ({
    collection: colDe,
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (r: { path: string }) => ({ exists: docs.has(r.path), data: () => ({ ...docs.get(r.path)! }) }),
        create: (r: { path: string }, d: Doc) => {
          if (docs.has(r.path)) throw new Error("ALREADY_EXISTS");
          docs.set(r.path, { ...d });
        },
        set: (r: { path: string }, d: Doc, o?: { merge?: boolean }) => {
          docs.set(r.path, o?.merge ? { ...(docs.get(r.path) ?? {}), ...d } : { ...d });
        },
      };
      return fn(tx);
    },
  });

  const verificarSesionStaff = async (_req: unknown, roles?: readonly string[]) => {
    const s = sesion.actual;
    if (!s) return { ok: false, status: 401, error: "Token de sesión requerido." };
    if (roles && !roles.includes(s.rolAplicacion)) {
      return { ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." };
    }
    return { ok: true, sesion: { ...s } };
  };

  return { docs, sesion, adminDb, verificarSesionStaff };
});

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: h.verificarSesionStaff }));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: h.adminDb }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
  EXPORT_RATE_LIMIT: { windowMs: 300_000, max: 20 },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: async () => undefined }));

import { POST as emitir } from "@/app/api/integraciones/sii-dte/route";
import { POST as estado } from "@/app/api/integraciones/sii-dte/estado/route";
import { GET as pdf } from "@/app/api/integraciones/sii-dte/pdf/route";
import { GET as getConfig, PUT as putConfig } from "@/app/api/integraciones/proveedor-dte/route";
import { POST as probar } from "@/app/api/integraciones/proveedor-dte/probar/route";

const ORG = "org_A";
const PERFIL = {
  rut: "76.795.561-8",
  razonSocial: "CONSTRUCTORA DEMO SPA",
  giro: "CONSTRUCCION",
  direccion: "AV. SIEMPRE VIVA 123",
  comuna: "Santiago",
  codigoActividadSII: "412001",
};
const staff = (over: Partial<NonNullable<typeof h.sesion.actual>> = {}) => ({
  uid: "uid_admin",
  organizationId: ORG,
  role: "owner",
  rolAplicacion: "ADMIN",
  ...over,
});

const req = (url: string, body?: unknown, method = body === undefined ? "GET" : "POST") =>
  new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json", Authorization: "Bearer x" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const cuerpoFactura = (clave = "clave-ruta-0001") => ({
  documento: "factura",
  claveIdempotencia: clave,
  afecta: true,
  monto: 119_000,
  entidad: "HOSTY SPA",
  fechaVencimiento: "2099-12-31",
  receptor: { rut: "76.430.498-5", giro: "SERVICIOS", direccion: "ARTURO PRAT 527", comuna: "Curicó" },
});

const PDF_B64 = Buffer.from("%PDF-1.4 prueba").toString("base64");
const respuestaOK = () =>
  new Response(JSON.stringify({ TOKEN: "tok-9", FOLIO: 5005, PDF: PDF_B64, XML: "PHhtbC8+" }), { status: 200 });

/** Facturas (no sus subcolecciones de archivos) en la BD simulada. */
const facturasEnDb = () => [...h.docs.entries()].filter(([k]) => /^finanzas_facturacion\/[^/]+$/.test(k));

let fetchMock: Mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;
let consola: string[];

function configurarProveedor() {
  // Guarda la integración por la ruta real (cifra con la clave de servidor).
  return putConfig(req("/api/integraciones/proveedor-dte", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY }, "PUT"));
}

beforeEach(() => {
  h.docs.clear();
  h.sesion.actual = staff();
  h.docs.set(`organizaciones/${ORG}`, { ...PERFIL });
  process.env.INTEGRACIONES_SECRET_KEY = "ab".repeat(32);
  fetchMock = vi.fn(async () => respuestaOK()) as unknown as typeof fetchMock;
  vi.stubGlobal("fetch", fetchMock);
  consola = [];
  for (const k of ["log", "error", "warn", "info", "debug"] as const) {
    vi.spyOn(console, k).mockImplementation((...a: unknown[]) => void consola.push(a.map(String).join(" ")));
  }
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/integraciones/sii-dte — acceso", () => {
  it("sin sesión → 401", async () => {
    h.sesion.actual = null;
    expect((await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).status).toBe(401);
  });

  it("rol de aplicación sin permiso de facturación → 403", async () => {
    h.sesion.actual = staff({ rolAplicacion: "BODEGUERO" });
    expect((await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).status).toBe(403);
  });

  it("miembro de solo lectura (tenancy 'lector') → 403 aunque su rol sea ADMIN", async () => {
    await configurarProveedor();
    h.sesion.actual = staff({ role: "lector" });
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    expect(r.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("sin proveedor configurado → 409 (no 501)", () => {
  it("responde 409 con el mensaje de configuración y no llama a ningún proveedor", async () => {
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    expect(r.status).toBe(409);
    const d = await r.json();
    expect(d.error).toBe("Configura tu proveedor de facturación en Configuración → Integraciones.");
    expect(d.codigo).toBe("SIN_PROVEEDOR");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(facturasEnDb()).toEqual([]);
  });

  it("también para notas", async () => {
    const r = await emitir(req("/api/integraciones/sii-dte", { documento: "nota", notaId: "n1" }));
    expect(r.status).toBe(409);
  });

  it("una integración sin API key (doc a medias) cuenta como no configurada", async () => {
    h.docs.set(`organizaciones/${ORG}/integraciones/openfactura`, { ambiente: "sandbox" });
    expect((await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).status).toBe(409);
  });

  it("la integración de OTRA organización no habilita a esta", async () => {
    h.sesion.actual = staff({ organizationId: "org_B" });
    await configurarProveedor();
    h.sesion.actual = staff({ organizationId: ORG });
    expect((await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).status).toBe(409);
  });
});

describe("validación del body", () => {
  beforeEach(async () => void (await configurarProveedor()));

  it("body inválido / sin documento → 400", async () => {
    expect((await emitir(req("/api/integraciones/sii-dte", { foo: 1 }))).status).toBe(400);
  });

  it("factura sin receptor o con monto no entero → 400", async () => {
    expect((await emitir(req("/api/integraciones/sii-dte", { ...cuerpoFactura(), receptor: undefined }))).status).toBe(400);
    expect((await emitir(req("/api/integraciones/sii-dte", { ...cuerpoFactura(), monto: 100.5 }))).status).toBe(400);
  });

  it("RUT inválido del receptor → 400 con mensaje claro y sin llamar al proveedor", async () => {
    const b = cuerpoFactura();
    b.receptor.rut = "11.111.111-2";
    const r = await emitir(req("/api/integraciones/sii-dte", b));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/RUT del cliente/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("emisión real (proveedor simulado vía fetch)", () => {
  beforeEach(async () => void (await configurarProveedor()));

  it("emite, persiste en la factura y devuelve folio/estado/PDF — sin la API key", async () => {
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    expect(r.status).toBe(200);
    const texto = JSON.stringify(await r.json());
    const d = JSON.parse(texto);
    expect(d).toMatchObject({ folio: 5005, tipo: 33, estado: "pendiente", yaEmitido: false, total: 119_000 });
    expect(texto).not.toContain(API_KEY);

    const facturas = facturasEnDb();
    expect(facturas).toHaveLength(1);
    expect(facturas[0][1]).toMatchObject({
      organizationId: ORG,
      folioDTE: 5005,
      estadoDTE: "pendiente",
      trackIdDTE: "tok-9",
      numeroFactura: "5005",
    });
    expect(String(facturas[0][1].urlPdfDTE)).toContain("/api/integraciones/sii-dte/pdf");

    // La key viajó SOLO en el header hacia el proveedor.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://dev-api.haulmer.com/v2/dte/document");
    expect((init.headers as Record<string, string>).apikey).toBe(API_KEY);
    expect(String(init.body)).not.toContain(API_KEY);
  });

  it("el organizationId sale del token, no del body", async () => {
    await emitir(req("/api/integraciones/sii-dte", { ...cuerpoFactura(), organizationId: "org_EVIL", tenantId: "org_EVIL" }));
    const f = facturasEnDb()[0];
    expect(f[1].organizationId).toBe(ORG);
  });

  it("idempotente: la misma clave dos veces no emite dos documentos", async () => {
    const a = await (await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).json();
    const rb = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    const b = await rb.json();
    expect(rb.status).toBe(200);
    expect(b).toMatchObject({ id: a.id, folio: 5005, yaEmitido: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(facturasEnDb()).toHaveLength(1);
  });

  it("proveedor 401 → 502 con mensaje en español; nada queda creado; la key no se filtra", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ statusCode: 401, message: `Access denied ${API_KEY}` }), { status: 401 }),
    );
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    const texto = await r.text();
    expect(r.status).toBe(502);
    expect(JSON.parse(texto).codigo).toBe("AUTENTICACION");
    expect(texto).not.toContain(API_KEY);
    expect(facturasEnDb()).toEqual([]);
    expect(consola.join("\n")).not.toContain(API_KEY);
  });

  it("proveedor 422 → 422 con el detalle", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "OF-07", message: "Receptor inválido" } }), { status: 422 }));
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    expect(r.status).toBe(422);
    expect((await r.json()).error).toContain("Receptor inválido");
  });

  it("timeout → 504 'resultado incierto', la factura queda 'emitiendo' y se puede reintentar sin duplicar", async () => {
    fetchMock.mockRejectedValueOnce(Object.assign(new Error("t"), { name: "TimeoutError" }));
    const r = await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    const d = await r.json();
    expect(r.status).toBe(504);
    expect(d).toMatchObject({ resultadoIncierto: true, reintentable: true });

    const [id, doc] = facturasEnDb()[0];
    expect(doc.estadoDTE).toBe("emitiendo");

    const r2 = await emitir(req("/api/integraciones/sii-dte", { documento: "factura", facturaId: id.split("/")[1] }));
    expect(r2.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const claves = fetchMock.mock.calls.map((c) => ((c[1] as RequestInit).headers as Record<string, string>)["Idempotency-Key"]);
    expect(claves[0]).toBe(claves[1]);
  });

  it("la key no aparece en ningún log aunque todo salga bien", async () => {
    await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()));
    expect(consola.join("\n")).not.toContain(API_KEY);
  });
});

describe("PDF y estado", () => {
  beforeEach(async () => void (await configurarProveedor()));

  it("GET pdf entrega application/pdf del documento propio", async () => {
    const { id } = await (await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).json();
    const r = await pdf(req(`/api/integraciones/sii-dte/pdf?documento=factura&id=${id}`));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await r.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("no se puede pedir el PDF de otra organización", async () => {
    const { id } = await (await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).json();
    h.sesion.actual = staff({ organizationId: "org_B" });
    await configurarProveedor();
    const r = await pdf(req(`/api/integraciones/sii-dte/pdf?documento=factura&id=${id}`));
    expect(r.status).toBe(400);
  });

  it("parámetros inválidos → 400", async () => {
    expect((await pdf(req("/api/integraciones/sii-dte/pdf?documento=otra&id=x"))).status).toBe(400);
  });

  it("POST estado actualiza pendiente → aceptado", async () => {
    const { id } = await (await emitir(req("/api/integraciones/sii-dte", cuerpoFactura()))).json();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ status: "Aceptado" }), { status: 200 }));
    const r = await estado(req("/api/integraciones/sii-dte/estado", { documento: "factura", id }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ estado: "aceptado", actualizado: true });
    expect(h.docs.get(`finanzas_facturacion/${id}`)?.estadoDTE).toBe("aceptado");
  });
});

describe("configuración del proveedor — la key nunca vuelve al cliente", () => {
  it("solo ADMIN/SUPER_ADMIN guardan la configuración", async () => {
    h.sesion.actual = staff({ rolAplicacion: "CONTADOR" });
    const r = await putConfig(req("/api/integraciones/proveedor-dte", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY }, "PUT"));
    expect(r.status).toBe(403);
    expect([...h.docs.keys()].some((k) => k.includes("integraciones"))).toBe(false);
  });

  it("PUT guarda CIFRADA y responde sin la key; GET devuelve solo el estado enmascarado", async () => {
    const r = await configurarProveedor();
    expect(r.status).toBe(200);
    const cuerpo = await r.text();
    expect(cuerpo).not.toContain(API_KEY);
    expect(JSON.parse(cuerpo)).toMatchObject({ configurado: true, ambiente: "sandbox", apiKeyEnmascarada: `••••${API_KEY.slice(-4)}` });

    const doc = h.docs.get(`organizaciones/${ORG}/integraciones/openfactura`)!;
    expect(JSON.stringify(doc)).not.toContain(API_KEY); // nada en texto plano en Firestore
    expect(String(doc.apiKeyCifrada)).toMatch(/^v1\./);

    h.sesion.actual = staff({ rolAplicacion: "CONTADOR" }); // cualquier staff puede saber SI hay proveedor
    const g = await getConfig(req("/api/integraciones/proveedor-dte"));
    const gt = await g.text();
    expect(gt).not.toContain(API_KEY);
    expect(JSON.parse(gt).configurado).toBe(true);
  });

  it("sin INTEGRACIONES_SECRET_KEY el guardado falla cerrado (409) y no guarda nada", async () => {
    delete process.env.INTEGRACIONES_SECRET_KEY;
    const r = await configurarProveedor();
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/INTEGRACIONES_SECRET_KEY/);
    expect([...h.docs.keys()].some((k) => k.includes("integraciones"))).toBe(false);
  });

  it("'Probar conexión' usa la key tecleada, responde sin ella y no loguea", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ razonSocial: "X" }), { status: 200 }));
    const r = await probar(req("/api/integraciones/proveedor-dte/probar", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY }));
    const t = await r.text();
    expect(r.status).toBe(200);
    expect(JSON.parse(t).ok).toBe(true);
    expect(t).not.toContain(API_KEY);
    expect(consola.join("\n")).not.toContain(API_KEY);
    expect(((fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>).apikey).toBe(API_KEY);
  });

  it("'Probar conexión' con key rechazada → 400 y mensaje claro", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: "invalid" }), { status: 401 }));
    const r = await probar(req("/api/integraciones/proveedor-dte/probar", { proveedor: "openfactura", ambiente: "sandbox", apiKey: "otra-key-mala-123456" }));
    expect(r.status).toBe(400);
    expect((await r.json()).mensaje).toMatch(/API key/);
  });

  it("'Probar conexión' sin key tecleada ni guardada → 400", async () => {
    const r = await probar(req("/api/integraciones/proveedor-dte/probar", { proveedor: "openfactura", ambiente: "sandbox" }));
    expect(r.status).toBe(400);
  });

  it("'Probar conexión' sin key tecleada usa la guardada (descifrada solo en el servidor)", async () => {
    await configurarProveedor();
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const r = await probar(req("/api/integraciones/proveedor-dte/probar", { proveedor: "openfactura", ambiente: "sandbox" }));
    expect(r.status).toBe(200);
    expect(((fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>).apikey).toBe(API_KEY);
    expect(await r.text()).not.toContain(API_KEY);
  });
});

describe("el adaptador simulado nunca llega a producción", () => {
  it("la fábrica no importa el simulado", async () => {
    const { readFileSync } = await import("fs");
    const src = readFileSync("src/lib/services/sii/proveedores/index.ts", "utf8");
    expect(src).not.toMatch(/from\s+["']\.\/simulado["']/);
    for (const f of ["dteProvider.ts", "emisionDte.ts", "emisionStoreFirestore.ts"]) {
      expect(readFileSync(`src/lib/services/sii/${f}`, "utf8")).not.toMatch(/import[^;]*simulado/);
    }
  });

  it("se niega a construirse con NODE_ENV=production", async () => {
    const { ProveedorSimulado } = await import("@/lib/services/sii/proveedores/simulado");
    const antes = process.env.NODE_ENV;
    (process.env as Record<string, string>).NODE_ENV = "production";
    try {
      expect(() => new ProveedorSimulado({ folios: [1] })).toThrow(/producción/);
    } finally {
      (process.env as Record<string, string>).NODE_ENV = antes ?? "test";
    }
  });
});
