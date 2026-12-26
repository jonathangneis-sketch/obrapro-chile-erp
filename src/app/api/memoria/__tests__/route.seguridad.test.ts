/**
 * GET/POST /api/memoria — pruebas de seguridad y de contrato que COMPLEMENTAN
 * a `src/__tests__/memoriaApi.test.ts` (que ya fija el rol lector y el
 * organizationId del claim). Aquí: sin sesión (401), cuerpo no JSON / vacío /
 * con tipos equivocados (400, nunca 500), organización solo desde el token
 * (cuerpo, query string y cabeceras se ignoran), cuenta sin organización,
 * rate limit, errores internos sin filtrar el mensaje crudo y sanitización.
 *
 * Todo con datos inventados y Firestore simulado: no toca red ni entorno real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const state = {
    auth: null as unknown,
    rateLimit: { allowed: true, resetIn: 0 },
    // Si se define, el Firestore simulado lanza este error en add()/get().
    fallo: null as Error | null,
    wheres: [] as Array<[string, string, unknown]>,
    agregados: [] as Doc[],
    lecturas: 0,
  };
  const collection = (_nombre: string) => ({
    where: (campo: string, op: string, valor: unknown) => {
      state.wheres.push([campo, op, valor]);
      return {
        orderBy: () => ({
          limit: () => ({
            get: async () => {
              state.lecturas++;
              if (state.fallo) throw state.fallo;
              return { docs: [] };
            },
          }),
        }),
      };
    },
    add: async (doc: Doc) => {
      if (state.fallo) throw state.fallo;
      state.agregados.push(doc);
      return { id: `m_${state.agregados.length}` };
    },
  });
  return { state, adminDb: () => ({ collection }) };
});

const AUTH_OK = {
  uid: "uid-demo",
  organizationId: "org_A",
  role: "editor",
  payload: {},
  error: null,
};

vi.mock("@/lib/auth/apiAuth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/apiAuth")>(
    "@/lib/auth/apiAuth",
  );
  return { ...actual, verifyRequestAuth: async () => h.state.auth };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: h.adminDb }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => h.state.rateLimit,
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));

import { GET, POST } from "../route";

const URL_BASE = "http://localhost/api/memoria";
const getReq = (qs = "") => new NextRequest(`${URL_BASE}${qs}`);
const postRaw = (raw: string, headers: Record<string, string> = {}) =>
  new NextRequest(URL_BASE, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: raw,
  });
const postJson = (body: unknown, headers: Record<string, string> = {}) =>
  postRaw(JSON.stringify(body), headers);

beforeEach(() => {
  h.state.auth = { ...AUTH_OK };
  h.state.rateLimit = { allowed: true, resetIn: 0 };
  h.state.fallo = null;
  h.state.wheres = [];
  h.state.agregados = [];
  h.state.lecturas = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sin sesión → 401 y no se toca Firestore", () => {
  beforeEach(() => {
    h.state.auth = {
      error: NextResponse.json({ error: "No autenticado" }, { status: 401 }),
    };
  });

  it("GET responde 401", async () => {
    const res = await GET(getReq());
    expect(res.status).toBe(401);
    expect(h.state.lecturas).toBe(0);
  });

  it("POST responde 401 y no guarda nada", async () => {
    const res = await POST(postJson({ propietario_nombre: "Ana Demo" }));
    expect(res.status).toBe(401);
    expect(h.state.agregados).toHaveLength(0);
  });
});

describe("cuenta sin organización activa → 400", () => {
  beforeEach(() => {
    h.state.auth = { ...AUTH_OK, organizationId: undefined };
  });

  it("GET no consulta ni siquiera con ?orgId= en la URL", async () => {
    const res = await GET(getReq("?orgId=org_AJENA&organizationId=org_AJENA"));
    expect(res.status).toBe(400);
    expect(h.state.lecturas).toBe(0);
    expect(h.state.wheres).toHaveLength(0);
  });

  it("POST no guarda aunque el cuerpo traiga organizationId", async () => {
    const res = await POST(
      postJson({ propietario_nombre: "Ana Demo", organizationId: "org_AJENA" }),
    );
    expect(res.status).toBe(400);
    expect(h.state.agregados).toHaveLength(0);
  });
});

describe("la organización sale SOLO del token", () => {
  it("GET filtra por la organización del claim e ignora orgId/organizationId de la URL", async () => {
    const res = await GET(
      getReq("?orgId=org_AJENA&organizationId=org_AJENA&org=org_AJENA"),
    );
    expect(res.status).toBe(200);
    expect(h.state.wheres).toEqual([["organizationId", "==", "org_A"]]);
  });

  it("GET ignora cabeceras que intenten fijar la organización", async () => {
    const req = new NextRequest(URL_BASE, {
      headers: { "x-organization-id": "org_AJENA", "x-org-id": "org_AJENA" },
    });
    await GET(req);
    expect(h.state.wheres).toEqual([["organizationId", "==", "org_A"]]);
  });

  it("POST guarda con la organización del claim aunque el cuerpo traiga otra (en cualquier forma)", async () => {
    const res = await POST(
      postJson({
        propietario_nombre: "Ana Demo",
        organizationId: "org_AJENA",
        orgId: "org_AJENA",
        organization_id: "org_AJENA",
        propietario: { organizationId: "org_AJENA" },
      }),
    );
    expect(res.status).toBe(201);
    expect(h.state.agregados).toHaveLength(1);
    const guardado = h.state.agregados[0];
    expect(guardado.organizationId).toBe("org_A");
    // Ningún rastro de la organización ajena en el documento persistido.
    expect(JSON.stringify(guardado)).not.toContain("org_AJENA");
  });
});

describe("POST — cuerpo inválido → 400 (nunca 500)", () => {
  it.each([
    ["vacío", ""],
    ["no JSON", "{roto"],
    ["texto plano", "hola"],
    ["JSON truncado", '{"propietario_nombre": "Ana'],
  ])("cuerpo %s", async (_nombre, raw) => {
    const res = await POST(postRaw(raw));
    expect(res.status).toBe(400);
    expect(h.state.agregados).toHaveLength(0);
  });

  it.each([
    ["null", "null"],
    ["número", "42"],
    ["texto JSON", '"hola"'],
    ["booleano", "true"],
  ])("JSON válido pero no objeto (%s)", async (_nombre, raw) => {
    const res = await POST(postRaw(raw));
    expect(res.status).toBe(400);
    expect(h.state.agregados).toHaveLength(0);
  });

  it("campos con tipos equivocados no rompen la ruta: se sanean y se guarda con valores neutros", async () => {
    const res = await POST(
      postJson({
        propietario_nombre: { $gt: "" },
        propietario_rut: 12345678,
        propietario_telefono: ["+56 9 1111 1111"],
        propietario_email: { a: 1 },
        lat: "norte",
        lng: null,
        potenciaKW: "mucha",
        tablero: "no-es-lista",
      }),
    );
    expect(res.status).toBe(201);
    const doc = h.state.agregados[0] as Record<string, Record<string, unknown>>;
    expect(typeof doc.propietario.nombre).toBe("string");
    expect(typeof doc.propietario.email).toBe("string");
    expect(Array.isArray((doc as unknown as { tablero: unknown[] }).tablero)).toBe(true);
    expect((doc as unknown as { tablero: unknown[] }).tablero).toHaveLength(0);
  });
});

describe("POST — sanitización de lo que se persiste", () => {
  it("recorta el tablero a 50 circuitos, descarta entradas no objeto y limita los números", async () => {
    const tablero = [
      ...Array.from({ length: 60 }, (_, i) => ({
        nombre: `Circuito ${i}`,
        tipo: "alumbrado",
        polos: 99,
        amperios: 99_999,
        cable: -5,
      })),
    ];
    tablero.splice(1, 0, null as never, "texto" as never, 7 as never);
    const res = await POST(postJson({ propietario_nombre: "Ana Demo", tablero }));
    expect(res.status).toBe(201);
    const doc = h.state.agregados[0] as unknown as {
      tablero: Array<{ polos: number; amperios: number; cable: number }>;
    };
    expect(doc.tablero.length).toBeLessThanOrEqual(50);
    for (const c of doc.tablero) {
      expect(c.polos).toBeLessThanOrEqual(4);
      expect(c.amperios).toBeLessThanOrEqual(400);
      expect(c.cable).toBeGreaterThanOrEqual(1);
    }
  });

  it("acota el largo del nombre y no guarda marcado HTML ejecutable", async () => {
    const res = await POST(
      postJson({
        propietario_nombre: `<script>alert(1)</script>${"x".repeat(1000)}`,
      }),
    );
    expect(res.status).toBe(201);
    const doc = h.state.agregados[0] as unknown as {
      propietario: { nombre: string };
    };
    expect(doc.propietario.nombre.length).toBeLessThanOrEqual(200);
    expect(doc.propietario.nombre).not.toContain("<script>");
  });
});

describe("rate limit", () => {
  it("GET → 429 con Retry-After y sin consultar Firestore", async () => {
    h.state.rateLimit = { allowed: false, resetIn: 30_000 };
    const res = await GET(getReq());
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(h.state.lecturas).toBe(0);
  });

  it("POST → 429 y no guarda", async () => {
    h.state.rateLimit = { allowed: false, resetIn: 5_000 };
    const res = await POST(postJson({ propietario_nombre: "Ana Demo" }));
    expect(res.status).toBe(429);
    expect(h.state.agregados).toHaveLength(0);
  });
});

describe("errores internos no exponen el mensaje crudo", () => {
  const SECRETO = "PERMISSION_DENIED proyecto-secreto-xyz credencial=abc123";

  it("GET: falla de Firestore → 500 genérico", async () => {
    h.state.fallo = new Error(SECRETO);
    const res = await GET(getReq());
    expect(res.status).toBe(500);
    const texto = await res.text();
    expect(texto).not.toContain("xyz");
    expect(texto).not.toContain("abc123");
    expect(texto).not.toContain("PERMISSION_DENIED");
  });

  it("POST: falla de Firestore → 500 genérico", async () => {
    h.state.fallo = new Error(SECRETO);
    const res = await POST(postJson({ propietario_nombre: "Ana Demo" }));
    expect(res.status).toBe(500);
    const texto = await res.text();
    expect(texto).not.toContain("xyz");
    expect(texto).not.toContain("abc123");
    expect(texto).not.toContain("PERMISSION_DENIED");
  });
});
