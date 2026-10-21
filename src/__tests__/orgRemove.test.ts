import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * ObraPro Chile — Test de POST /api/org/remove (P0-2, auditoría 06-ago-2026:
 * antes no existía ninguna forma de revocar el acceso de un miembro ya
 * aceptado en la organización).
 *
 * Cubre además la regresión encontrada al revisar la implementación real
 * (no solo el resumen de quien la escribió): la versión original hacía
 * `batch.update()` sobre `usuarios/{uid}` y `users/{uid}` en el MISMO batch
 * que la eliminación del mapa `members` — `update()` rechaza si el doc no
 * existe, y un batch es atómico, así que remover a un miembro sin perfil en
 * esas colecciones (plausible: split-brain users/usuarios, o invitado que
 * nunca completó el perfil) tiraba TODO el batch, incluida la eliminación
 * del mapa `members`. El caso "sin perfil" de abajo fija ese comportamiento.
 */

type Role = { organizationId?: string; role?: string; rolAplicacion?: string };
const h = vi.hoisted(() => {
  const authState: { current: Role & { uid: string } } = {
    current: { uid: "uid_owner", organizationId: "org_A", role: "owner" },
  };

  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = {
    organizaciones: {},
    usuarios: {},
    users: {},
  };
  const revokedUids: string[] = [];
  const claimsCleared: string[] = [];
  const auditCalls: Record<string, unknown>[] = [];

  const isDelete = (v: unknown) =>
    !!v &&
    typeof v === "object" &&
    (v as { __delete__?: boolean }).__delete__ === true;

  const applyMerge = (cur: Doc | undefined, patch: Doc): Doc => {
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

  function docRef(coll: string, id: string) {
    return {
      id,
      get: async () => ({
        exists: store[coll]?.[id] !== undefined,
        data: () => store[coll]?.[id],
      }),
      update: async (patch: Doc) => {
        // Fiel al comportamiento real de Firestore: update() en un doc que
        // no existe rechaza — es justamente el bug que este test fija.
        if (store[coll]?.[id] === undefined) {
          throw new Error(`NOT_FOUND: ${coll}/${id}`);
        }
        store[coll][id] = applyMerge(store[coll][id], patch);
      },
      set: async (v: Doc, opts?: { merge?: boolean }) => {
        store[coll] ??= {};
        store[coll][id] = opts?.merge ? applyMerge(store[coll][id], v) : v;
      },
      delete: async () => {
        if (store[coll]) delete store[coll][id];
      },
    };
  }
  const collection = (coll: string) => ({
    doc: (id: string) => docRef(coll, id),
  });
  const adminDb = () => ({ collection });
  const adminAuth = () => ({
    revokeRefreshTokens: async (uid: string) => {
      revokedUids.push(uid);
    },
    setCustomUserClaims: async (uid: string, claims: unknown) => {
      if (claims === null) claimsCleared.push(uid);
    },
  });
  const FieldValue = { delete: () => ({ __delete__: true }) };

  const reset = () => {
    for (const k of Object.keys(store)) store[k] = {};
    revokedUids.length = 0;
    claimsCleared.length = 0;
    auditCalls.length = 0;
    authState.current = {
      uid: "uid_owner",
      organizationId: "org_A",
      role: "owner",
    };
  };

  return {
    authState,
    store,
    revokedUids,
    claimsCleared,
    auditCalls,
    adminDb,
    adminAuth,
    FieldValue,
    reset,
  };
});

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({
    ...h.authState.current,
    payload: {},
    error: null,
  }),
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    // Parte C (2026-10-21): /api/org/remove dejó de verificar con
    // `verifyRequestAuth` (jose/JWKS, sin revocación) y ahora usa
    // `verificarSesionStaffPorIdToken`, que además exige el correo
    // verificado. La sesión de prueba es un staff con correo confirmado.
    verifyIdToken: async () => ({
      ...h.authState.current,
      email_verified: true,
    }),
    revokeRefreshTokens: h.adminAuth().revokeRefreshTokens,
    setCustomUserClaims: h.adminAuth().setCustomUserClaims,
  }),
  adminDb: h.adminDb,
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: h.FieldValue }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: async (entry: Record<string, unknown>) => {
    h.auditCalls.push(entry);
  },
}));

import { POST as removeMember } from "@/app/api/org/remove/route";

const req = (body: unknown) =>
  new NextRequest("http://localhost/api/org/remove", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer x" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  h.reset();
  h.store.organizaciones["org_A"] = {
    id: "org_A",
    members: {
      uid_owner: "owner",
      uid_editor: "editor",
      uid_sin_perfil: "lector",
    },
  };
  h.store.usuarios["uid_editor"] = {
    organizationId: "org_A",
    rolAplicacion: "ADMIN",
  };
  // uid_sin_perfil NO tiene doc en usuarios/ NI en users/ a propósito — es
  // el caso que reproduce el bug original.
});

describe("POST /api/org/remove", () => {
  it("un lector no autorizado (rolAplicacion inexistente, role editor/owner ausente) no puede remover", async () => {
    h.authState.current = {
      uid: "uid_lector",
      organizationId: "org_A",
      role: "lector",
    };
    const res = await removeMember(req({ targetUid: "uid_editor" }));
    expect(res.status).toBe(403);
    expect(h.store.organizaciones["org_A"].members).toHaveProperty(
      "uid_editor",
    );
  });

  it("el owner remueve a un editor exitosamente: members actualizado, tokens revocados, claims limpiados, auditoría registrada", async () => {
    const res = await removeMember(req({ targetUid: "uid_editor" }));
    expect(res.status).toBe(200);

    const members = h.store.organizaciones["org_A"].members as Record<
      string,
      string
    >;
    expect(members).not.toHaveProperty("uid_editor");
    expect(members).toHaveProperty("uid_owner"); // el resto queda intacto

    expect(h.revokedUids).toContain("uid_editor");
    expect(h.claimsCleared).toContain("uid_editor");

    expect(h.auditCalls).toHaveLength(1);
    expect(h.auditCalls[0]).toMatchObject({
      organizationId: "org_A",
      entidad: "membresia",
      entidadId: "uid_editor",
      accion: "miembro_removido",
      realizadoPor: "uid_owner",
    });
  });

  it("BUGFIX: remueve a un miembro SIN doc en usuarios/ ni users/ — antes tiraba el batch entero y el miembro NO quedaba removido", async () => {
    const res = await removeMember(req({ targetUid: "uid_sin_perfil" }));
    expect(res.status).toBe(200);

    const members = h.store.organizaciones["org_A"].members as Record<
      string,
      string
    >;
    expect(members).not.toHaveProperty("uid_sin_perfil"); // la parte crítica sí ocurrió
    expect(h.revokedUids).toContain("uid_sin_perfil");
  });

  it("no se puede remover a uno mismo", async () => {
    const res = await removeMember(req({ targetUid: "uid_owner" }));
    expect(res.status).toBe(400);
    expect(h.store.organizaciones["org_A"].members).toHaveProperty("uid_owner");
  });

  it("un editor (no owner) no puede remover a un owner", async () => {
    h.authState.current = {
      uid: "uid_editor",
      organizationId: "org_A",
      role: "editor",
    };
    h.store.organizaciones["org_A"].members = {
      ...(h.store.organizaciones["org_A"].members as Record<string, string>),
      uid_owner2: "owner",
    };
    const res = await removeMember(req({ targetUid: "uid_owner2" }));
    expect(res.status).toBe(403);
  });

  it("remover a alguien que no es miembro de la organización falla", async () => {
    const res = await removeMember(req({ targetUid: "uid_ajeno" }));
    expect(res.status).toBe(400);
  });
});
