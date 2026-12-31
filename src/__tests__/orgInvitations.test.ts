import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * ObraPro Chile — Test de integración del flujo de invitaciones multi-usuario.
 *
 * Cubre la lógica server-side de los endpoints (Admin SDK), que es donde vive la
 * seguridad real desde que `invitaciones` pasó a read:false/update:false:
 *   - GET  /api/org/invitations          (listar pendientes)
 *   - POST /api/org/invitations/revoke   (revocar)
 *   - POST /api/org/join                 (aceptar)
 *
 * Firestore Admin y el rate limiter se mockean con un fake en memoria, de modo
 * que se prueban las RAMAS DE AUTORIZACIÓN (membresía, owner/editor, aislamiento
 * cross-org, transición de estado) sin infraestructura.
 *
 * Token de prueba (verifyIdToken simulado): "uid|org|email" (org/email opcionales).
 */

// ── Fake en memoria del Admin SDK (hoisted para usarse en vi.mock) ───────────
const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = {
    organizaciones: {},
    invitaciones: {},
    users: {},
    usuarios: {},
    billing_orders: {},
  };
  let auto = 0;
  const claimsSet: Record<string, unknown> = {};

  const isDelete = (v: unknown) =>
    !!v &&
    typeof v === "object" &&
    (v as { __delete__?: boolean }).__delete__ === true;

  const applyUpdate = (cur: Doc | undefined, patch: Doc): Doc => {
    const next: Doc = { ...(cur ?? {}) };
    for (const [k, v] of Object.entries(patch)) {
      if (k.includes(".")) {
        const [p, c] = k.split(".");
        const sub = { ...((next[p] as Doc) ?? {}) };
        if (isDelete(v)) delete sub[c];
        else sub[c] = v;
        next[p] = sub;
      } else if (isDelete(v)) {
        delete next[k];
      } else {
        next[k] = v;
      }
    }
    return next;
  };

  const docSnap = (coll: string, id: string) => ({
    id,
    exists: store[coll]?.[id] !== undefined,
    data: () => store[coll]?.[id],
    ref: docRef(coll, id),
  });
  function docRef(coll: string, id: string) {
    return {
      id,
      get: async () => docSnap(coll, id),
      set: async (v: Doc, opts?: { merge?: boolean }) => {
        store[coll] ??= {};
        store[coll][id] = opts?.merge ? applyUpdate(store[coll][id], v) : v;
      },
      update: async (v: Doc) => {
        store[coll] ??= {};
        store[coll][id] = applyUpdate(store[coll][id], v);
      },
    };
  }
  type Filter = { f: string; v: unknown };
  function makeQuery(coll: string, filters: Filter[], lim?: number) {
    return {
      where: (f: string, _op: string, v: unknown) =>
        makeQuery(coll, [...filters, { f, v }], lim),
      limit: (n: number) => makeQuery(coll, filters, n),
      get: async () => {
        let entries = Object.entries(store[coll] ?? {}).filter(([, d]) =>
          filters.every((fl) => (d as Doc)[fl.f] === fl.v),
        );
        if (lim) entries = entries.slice(0, lim);
        const docs = entries.map(([id]) => docSnap(coll, id));
        return { empty: docs.length === 0, docs };
      },
    };
  }
  const collection = (coll: string) => ({
    doc: (id?: string) => docRef(coll, id ?? `auto_${++auto}`),
    where: (f: string, _op: string, v: unknown) => makeQuery(coll, [{ f, v }]),
    add: async (v: Doc) => {
      const id = `auto_${++auto}`;
      store[coll] ??= {};
      store[coll][id] = v;
      return docRef(coll, id);
    },
  });
  const batch = () => {
    const ops: Array<() => Promise<void>> = [];
    return {
      update: (ref: { update: (v: Doc) => Promise<void> }, v: Doc) => {
        ops.push(() => ref.update(v));
      },
      set: (
        ref: { set: (v: Doc, o?: { merge?: boolean }) => Promise<void> },
        v: Doc,
        o?: { merge?: boolean },
      ) => {
        ops.push(() => ref.set(v, o));
      },
      commit: async () => {
        for (const op of ops) await op();
      },
    };
  };

  // Transacción mínima: lecturas directas y escrituras en cola que se aplican al
  // terminar (como el SDK real). `join` la usa para consumir el token (SEC-02).
  const runTransaction = async <T,>(
    fn: (tx: {
      get: (ref: { get: () => Promise<unknown> }) => Promise<unknown>;
      update: (ref: { update: (v: Doc) => Promise<void> }, v: Doc) => void;
      set: (
        ref: { set: (v: Doc, o?: { merge?: boolean }) => Promise<void> },
        v: Doc,
        o?: { merge?: boolean },
      ) => void;
    }) => Promise<T>,
  ): Promise<T> => {
    const ops: Array<() => Promise<void>> = [];
    const out = await fn({
      get: (ref) => ref.get(),
      update: (ref, v) => {
        ops.push(() => ref.update(v));
      },
      set: (ref, v, o) => {
        ops.push(() => ref.set(v, o));
      },
    });
    for (const op of ops) await op();
    return out;
  };

  const adminDb = () => ({ collection, batch, runTransaction });
  const adminAuth = () => ({
    verifyIdToken: async (t: string) => {
      if (!t || t === "bad") throw new Error("invalid token");
      const [uid, org, email] = t.split("|");
      return {
        uid,
        organizationId: org || undefined,
        email: email || undefined,
        // Parte C (2026-10-21): /api/org/invitations ahora exige correo
        // verificado en el servidor. Las sesiones de prueba son staff con
        // correo confirmado.
        email_verified: true,
      };
    },
    getUser: async () => ({ customClaims: undefined }),
    setCustomUserClaims: async (uid: string, claims: unknown) => {
      claimsSet[uid] = claims;
    },
  });
  const FieldValue = {
    delete: () => ({ __delete__: true }),
    serverTimestamp: () => "SERVER_TIMESTAMP_MOCK",
  };

  const reset = () => {
    for (const k of Object.keys(store)) store[k] = {};
    for (const k of Object.keys(claimsSet)) delete claimsSet[k];
    auto = 0;
  };

  return { store, claimsSet, adminDb, adminAuth, FieldValue, reset };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: h.adminAuth,
  adminDb: h.adminDb,
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: h.FieldValue }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true, resetInMs: 0 }),
  getClientIp: () => "test-ip",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));

// Importar los handlers DESPUÉS de los mocks.
import { GET as listInvitations } from "@/app/api/org/invitations/route";
import { POST as revokeInvitation } from "@/app/api/org/invitations/revoke/route";
import { POST as joinOrg } from "@/app/api/org/join/route";

// ── Helpers de request ──────────────────────────────────────────────────────
const getReq = (bearer?: string) =>
  new NextRequest("http://localhost/api/org/invitations", {
    headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
  });
const postReq = (url: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/**
 * SEC-02: quien canjea debe tener el correo VERIFICADO al que se envió la
 * invitación (`nuevo@empresa.cl`, ver el `beforeEach`).
 */
const JOIN_TOKEN = "uid_new||nuevo@empresa.cl";

const FUTURO = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

beforeEach(() => {
  h.reset();
  h.store.organizaciones["org_A"] = {
    id: "org_A",
    nombre: "Constructora A",
    members: { uid_owner: "owner", uid_lector: "lector" },
  };
  h.store.organizaciones["org_B"] = {
    id: "org_B",
    nombre: "Constructora B",
    members: { uid_b: "owner" },
  };
  h.store.invitaciones["inv_pendiente_1"] = {
    id: "inv_pendiente_1",
    organizationId: "org_A",
    email: "nuevo@empresa.cl",
    rol: "editor",
    estado: "pendiente",
    token: "tok-secreto-123",
    expiresAt: FUTURO,
  };
});

// ── GET /api/org/invitations ────────────────────────────────────────────────
describe("GET /api/org/invitations", () => {
  it("rechaza si no hay Bearer token", async () => {
    const res = await listInvitations(getReq());
    expect(res.status).toBe(401);
  });

  it("un miembro lista las pendientes de su org SIN exponer el token", async () => {
    const res = await listInvitations(getReq("uid_owner|org_A"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.invitaciones).toHaveLength(1);
    expect(json.invitaciones[0].email).toBe("nuevo@empresa.cl");
    expect(json.invitaciones[0]).not.toHaveProperty("token"); // nunca se filtra
  });

  it("aislamiento: un miembro de otra org no ve las invitaciones de org_A", async () => {
    const res = await listInvitations(getReq("uid_b|org_B"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.invitaciones).toHaveLength(0);
  });

  it("un usuario con claim de org_A pero que NO es miembro es rechazado", async () => {
    const res = await listInvitations(getReq("uid_extrano|org_A"));
    expect(res.status).toBe(403);
  });
});

// ── POST /api/org/invitations/revoke ─────────────────────────────────────────
describe("POST /api/org/invitations/revoke", () => {
  it("un lector NO puede revocar (solo owner/editor)", async () => {
    const res = await revokeInvitation(
      postReq("/api/org/invitations/revoke", {
        idToken: "uid_lector|org_A",
        invId: "inv_pendiente_1",
      }),
    );
    expect(res.status).toBe(403);
    expect(h.store.invitaciones["inv_pendiente_1"].estado).toBe("pendiente");
  });

  it("el owner revoca y la invitación queda cancelada", async () => {
    const res = await revokeInvitation(
      postReq("/api/org/invitations/revoke", {
        idToken: "uid_owner|org_A",
        invId: "inv_pendiente_1",
      }),
    );
    expect(res.status).toBe(200);
    expect(h.store.invitaciones["inv_pendiente_1"].estado).toBe("cancelada");
    const auditLog = Object.values(
      h.store["organizaciones/org_A/audit_log"] ?? {},
    );
    expect(auditLog).toHaveLength(1);
    expect(auditLog[0]).toMatchObject({
      entidad: "invitacion",
      entidadId: "inv_pendiente_1",
      accion: "revocada",
      realizadoPor: "uid_owner",
    });
  });

  it("no se puede revocar una invitación de OTRA organización", async () => {
    const res = await revokeInvitation(
      postReq("/api/org/invitations/revoke", {
        idToken: "uid_b|org_B",
        invId: "inv_pendiente_1",
      }),
    );
    expect(res.status).toBe(403);
    expect(h.store.invitaciones["inv_pendiente_1"].estado).toBe("pendiente");
  });
});

// ── POST /api/org/join ───────────────────────────────────────────────────────
describe("POST /api/org/join", () => {
  // Con cupo en el plan (sin suscripción sería el gratuito, de un usuario).
  beforeEach(() => {
    h.store.subscriptions = {
      org_A: { plan: "pro", estado: "active", venceEn: new Date(Date.now() + 30 * 86_400_000).toISOString() },
    } as never;
  });

  it("acepta una invitación válida: agrega miembro, setea claim y marca aceptada", async () => {
    const res = await joinOrg(
      postReq("/api/org/join", {
        idToken: JOIN_TOKEN,
        token: "tok-secreto-123",
      }),
    );
    expect(res.status).toBe(200);
    expect(h.store.organizaciones["org_A"].members).toMatchObject({
      uid_new: "editor",
    });
    expect(h.store.invitaciones["inv_pendiente_1"].estado).toBe("aceptada");
    // Invitación legada sin `rolAplicacion`: el rol de tenancy "editor" se
    // traduce al rol de aplicación de menor privilegio compatible (antes se
    // estampaba el valor inválido "editor" como rolAplicacion).
    expect(h.claimsSet["uid_new"]).toMatchObject({
      organizationId: "org_A",
      role: "editor",
      rolAplicacion: "JEFE_TERRENO",
    });
    expect(h.store.usuarios["uid_new"]).toMatchObject({
      organizationId: "org_A",
      rolAplicacion: "JEFE_TERRENO",
    });
    // La fuente de autoridad server-side del rol queda registrada.
    expect(h.store.roles_miembros?.["org_A_uid_new"]).toMatchObject({
      rolAplicacion: "JEFE_TERRENO",
    });
    const auditLog = Object.values(
      h.store["organizaciones/org_A/audit_log"] ?? {},
    );
    expect(auditLog).toHaveLength(1);
    expect(auditLog[0]).toMatchObject({
      entidad: "membresia",
      entidadId: "uid_new",
      accion: "union_aceptada",
      realizadoPor: "uid_new",
    });
  });

  it("una invitación ya usada no se puede volver a aceptar (anti-replay)", async () => {
    await joinOrg(
      postReq("/api/org/join", {
        idToken: JOIN_TOKEN,
        token: "tok-secreto-123",
      }),
    );
    const res2 = await joinOrg(
      postReq("/api/org/join", {
        idToken: "uid_otro||nuevo@empresa.cl",
        token: "tok-secreto-123",
      }),
    );
    expect(res2.status).toBe(409);
  });

  it("token inexistente es rechazado con mensaje genérico", async () => {
    const res = await joinOrg(
      postReq("/api/org/join", { idToken: "uid_new|", token: "no-existe" }),
    );
    expect(res.status).toBe(404);
  });
});

// ── Flujo completo: revocar y luego intentar unirse ──────────────────────────
describe("Flujo: revocar bloquea el join posterior", () => {
  it("tras revocar, el join con ese token falla", async () => {
    await revokeInvitation(
      postReq("/api/org/invitations/revoke", {
        idToken: "uid_owner|org_A",
        invId: "inv_pendiente_1",
      }),
    );
    const res = await joinOrg(
      postReq("/api/org/join", {
        idToken: JOIN_TOKEN,
        token: "tok-secreto-123",
      }),
    );
    expect(res.status).toBe(409); // estado ya no es "pendiente"
  });
});
