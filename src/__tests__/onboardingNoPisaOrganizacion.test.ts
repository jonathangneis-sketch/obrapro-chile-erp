/**
 * `createWorkspaceAction` no puede borrar lo que ya existe de la organización.
 *
 * ── El bug (corregido oct-2026) ─────────────────────────────────────────────
 *
 * El batch escribía el documento de organización con `set()` **sin `merge`**,
 * que en Firestore reemplaza el documento entero. El camino real que lo
 * dispara:
 *
 *   1. El usuario se registra en `/login`, donde `organizacionService` guarda
 *      `rut` y `tipoCuenta` de la empresa.
 *   2. Sigue al `/onboarding`, que escribe el nombre y el perfil.
 *   3. El RUT de la empresa desaparece.
 *
 * El RUT de la organización no es un campo cualquiera: es lo que el SII exige
 * para emitir DTE. Perderlo en el alta deja a la constructora sin poder
 * facturar, y sin forma de recuperarlo sola.
 *
 * Estos tests fijan que la escritura es aditiva y que `members` acumula en vez
 * de reemplazar (una organización compartida perdía a sus miembros).
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  /** Documento de organización tal como está hoy en Firestore. */
  orgPrevia: null as Record<string, unknown> | null,
  /** Último `set` sobre la organización. */
  orgSet: null as { data: Record<string, unknown>; options?: unknown } | null,
  userSet: null as { data: Record<string, unknown>; options?: unknown } | null,
  /** Perfil `usuarios/{uid}` tal como está hoy. */
  usuarioPrevio: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => {
  // Referencia única y estable para el documento de organización: el código la
  // pide al armar el batch y vuelve a pedirla, y si cada llamada devolviera un
  // objeto nuevo la comparación por identidad fallaría. Se etiqueta por
  // colección porque organización y usuario son dos `doc()` distintos.
  const orgRef = {
    __quien: "organizaciones",
    get: async () => ({
      exists: h.orgPrevia !== null,
      data: () => h.orgPrevia,
    }),
  };
  return {
    adminAuth: () => ({ verifyIdToken: h.verifyIdToken }),
    adminDb: () => ({
      collection: (nombre: string) => ({
        doc: () =>
          nombre === "organizaciones"
            ? orgRef
            : {
                __quien: nombre,
                get: async () => ({
                  exists: h.usuarioPrevio !== null,
                  data: () => h.usuarioPrevio,
                }),
              },
      }),
      batch: () => ({
        set: (
          ref: { __quien?: string },
          data: Record<string, unknown>,
          options?: unknown,
        ) => {
          if (ref?.__quien === "organizaciones") h.orgSet = { data, options };
          else h.userSet = { data, options };
        },
        commit: async () => {},
      }),
    }),
  };
});

vi.mock("@/lib/auth/orgPersonalId", async (orig) => {
  const real = (await orig()) as Record<string, unknown>;
  return { ...real, orgPersonalId: (uid: string) => `org_${uid}` };
});

import { createWorkspaceAction } from "@/app/actions/onboardingActions";

const PAYLOAD = {
  nombreOrg: "Constructora SPA",
  actor: "empresa",
  rol: "gerente",
  volumen: "mediana",
  planKey: "pro",
} as unknown as Parameters<typeof createWorkspaceAction>[1];

beforeEach(() => {
  h.verifyIdToken.mockResolvedValue({ uid: "u1" });
  h.orgPrevia = null;
  h.orgSet = null;
  h.userSet = null;
  h.usuarioPrevio = null;
});

describe("createWorkspaceAction", () => {
  it("no cambia de empresa a quien ya pertenece a otra", async () => {
    h.usuarioPrevio = { organizationId: "empresa_u1_123" };
    h.orgPrevia = { id: "empresa_u1_123", members: { u1: "owner" } };
    await expect(createWorkspaceAction("token", PAYLOAD)).rejects.toThrow(/ya pertenece a una empresa/);
    expect(h.orgSet).toBeNull();
    expect(h.userSet).toBeNull();
  });

  it("guarda la constancia de aceptación de términos", async () => {
    await createWorkspaceAction("token", { ...PAYLOAD, aceptaTerminos: true, versionTerminos: "2026-07" });
    expect(h.orgSet?.data.consentimientoTerminos).toMatchObject({ version: "2026-07", aceptadoPor: "u1" });
  });

  it("crea la organización cuando no existía", async () => {
    await createWorkspaceAction("token", PAYLOAD);
    expect(h.orgSet?.data.nombre).toBe("Constructora SPA");
    expect(h.orgSet?.data.members).toEqual({ u1: "owner" });
  });

  it("NO borra el RUT que ya se cargó en el registro", async () => {
    // Este es el escenario que rompía: el usuario pasó por /login primero.
    h.orgPrevia = {
      id: "org_u1",
      nombre: "Nombre viejo",
      rut: "76.543.210-9",
      tipoCuenta: "empresa",
      members: { u1: "owner" },
      creadoPor: "u1",
      creadoEn: "2026-01-01T00:00:00.000Z",
    };

    await createWorkspaceAction("token", PAYLOAD);

    const escrito = h.orgSet?.data ?? {};
    expect(escrito.rut).toBe("76.543.210-9");
    expect(escrito.tipoCuenta).toBe("empresa");
    // Y sí actualiza lo que corresponde.
    expect(escrito.nombre).toBe("Constructora SPA");
    expect(escrito.completadoEn).toBeTruthy();
  });

  it("escribe SIEMPRE con merge", async () => {
    await createWorkspaceAction("token", PAYLOAD);
    expect(h.orgSet?.options).toEqual({ merge: true });
  });

  it("acumula los miembros en vez de reemplazarlos", async () => {
    // Una organización compartida perdía a todos sus miembros al pasar por
    // onboarding, que los deja sin acceso a nada.
    h.orgPrevia = {
      id: "org_u1",
      nombre: "X",
      members: { u1: "owner", u_colaborador: "editor" },
      creadoPor: "u1",
      creadoEn: "2026-01-01T00:00:00.000Z",
    };

    await createWorkspaceAction("token", PAYLOAD);
    expect(h.orgSet?.data.members).toEqual({
      u1: "owner",
      u_colaborador: "editor",
    });
  });

  it("no devuelve el rol de dueño a un fundador expulsado", async () => {
    // /api/org/remove borra al fundador de `members`; los demás siguen.
    h.orgPrevia = {
      id: "org_u1",
      nombre: "X",
      members: { u_otro: "owner", u_colaborador: "editor" },
      creadoPor: "u1",
    };
    await expect(createWorkspaceAction("token", PAYLOAD)).rejects.toThrow(/Ya no eres dueño/);
    expect(h.orgSet).toBeNull();
    expect(h.userSet).toBeNull();
  });

  it("no sube a dueño a un fundador que fue bajado a editor", async () => {
    h.orgPrevia = {
      id: "org_u1",
      nombre: "X",
      members: { u1: "editor", u_otro: "owner" },
      creadoPor: "u1",
    };
    await expect(createWorkspaceAction("token", PAYLOAD)).rejects.toThrow(/Ya no eres dueño/);
    expect(h.orgSet).toBeNull();
  });

  it("respeta la fecha de creación original", async () => {
    h.orgPrevia = {
      id: "org_u1",
      nombre: "X",
      creadoPor: "u1",
      creadoEn: "2026-01-01T00:00:00.000Z",
      members: {},
    };
    await createWorkspaceAction("token", PAYLOAD);
    expect(h.orgSet?.data.creadoEn).toBe("2026-01-01T00:00:00.000Z");
  });

  it("exige nombre de organización", async () => {
    await expect(
      createWorkspaceAction("token", { ...PAYLOAD, nombreOrg: "  " }),
    ).rejects.toThrow(/nombre/i);
  });

  it("exige token", async () => {
    await expect(createWorkspaceAction("", PAYLOAD)).rejects.toThrow(/token/i);
  });
});
