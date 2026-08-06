import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * ObraPro Chile — Test de GET/POST /api/memoria. No existía ningún test para
 * esta ruta hasta la auditoría forense 06-ago-2026, que encontró 2 hallazgos:
 *
 *   P0 (tenant bleeding, ya corregido antes de este test): orgId venía del
 *   query string (GET) / body (POST) en vez del claim JWT verificado —
 *   cualquier cuenta autenticada de OTRA organización podía leer/escribir
 *   memoria_tecnica ajena.
 *
 *   H1 (enforcement desigual del rol lector): la ruta escribe con Admin SDK,
 *   que ignora firestore.rules — sin chequear el rol, un "lector" podía
 *   crear memorias técnicas pese a que la UI de Equipo anuncia
 *   "Lector: solo visualización".
 *
 * Este archivo fija ambos comportamientos.
 */

const h = vi.hoisted(() => {
  const authState: { current: { uid: string; organizationId?: string; role?: string } } = {
    current: { uid: "uid1", organizationId: "org_A", role: "editor" },
  };

  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = { memoria_tecnica: {} };
  let auto = 0;

  const collection = (coll: string) => ({
    where: (f: string, _op: string, v: unknown) => ({
      orderBy: () => ({
        limit: () => ({
          get: async () => {
            const docs = Object.entries(store[coll] ?? {})
              .filter(([, d]) => (d as Doc)[f] === v)
              .map(([id, d]) => ({ id, data: () => d }));
            return { docs };
          },
        }),
      }),
    }),
    add: async (v: Doc) => {
      const id = `auto_${++auto}`;
      store[coll] ??= {};
      store[coll][id] = v;
      return { id };
    },
  });

  const reset = () => {
    store.memoria_tecnica = {};
    auto = 0;
    authState.current = { uid: "uid1", organizationId: "org_A", role: "editor" };
  };

  return { authState, store, adminDb: () => ({ collection }), reset };
});

vi.mock("@/lib/auth/apiAuth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/apiAuth")>(
    "@/lib/auth/apiAuth",
  );
  return {
    ...actual,
    verifyRequestAuth: async () => ({ ...h.authState.current, payload: {}, error: null }),
  };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: h.adminDb }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));

import { GET as getMemoria, POST as postMemoria } from "@/app/api/memoria/route";

const getReq = () => new NextRequest("http://localhost/api/memoria");
const postReq = (body: unknown) =>
  new NextRequest("http://localhost/api/memoria", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => h.reset());

describe("GET /api/memoria — aislamiento por organización", () => {
  it("solo lista memorias de la organización del claim, no de otras", async () => {
    h.store.memoria_tecnica["m1"] = { organizationId: "org_A", propietario: {} };
    h.store.memoria_tecnica["m2"] = { organizationId: "org_B", propietario: {} };
    const res = await getMemoria(getReq());
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.memorias).toHaveLength(1);
    expect(json.memorias[0].id).toBe("m1");
  });

  it("un lector SÍ puede leer (GET no está bloqueado, solo la escritura)", async () => {
    h.authState.current = { uid: "u1", organizationId: "org_A", role: "lector" };
    const res = await getMemoria(getReq());
    expect(res.status).toBe(200);
  });
});

describe("POST /api/memoria — H1: enforcement del rol lector", () => {
  it("un lector NO puede crear una memoria técnica (403)", async () => {
    h.authState.current = { uid: "u1", organizationId: "org_A", role: "lector" };
    const res = await postMemoria(postReq({ propietario_nombre: "Juan" }));
    expect(res.status).toBe(403);
    expect(Object.keys(h.store.memoria_tecnica)).toHaveLength(0);
  });

  it("un editor sí puede crear, y queda con el organizationId del claim (no del body)", async () => {
    const res = await postMemoria(
      postReq({ propietario_nombre: "Juan", organizationId: "org_AJENA" }),
    );
    expect(res.status).toBe(201);
    const [doc] = Object.values(h.store.memoria_tecnica);
    expect(doc.organizationId).toBe("org_A"); // nunca org_AJENA
  });
});
