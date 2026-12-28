import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Solo bordes: Firebase Admin (token, getUsers, Firestore), repositorio de roles
// y limitador. `verificarSesionStaff` y `rolesOrg` corren de verdad.
const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  getUsers: vi.fn(),
  leer: vi.fn(),
  rolMiembro: vi.fn(),
  limite: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar, getUsers: m.getUsers }),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({ get: () => m.leer(`${col}/${id}`) }),
    }),
  }),
}));
vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  getRolAplicacionMiembro: m.rolMiembro,
}));
vi.mock("@/lib/infrastructure/rateLimiter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/infrastructure/rateLimiter")>()),
  checkRateLimit: m.limite,
}));

import { GET } from "../route";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

type Claims = Record<string, unknown>;
const claimsOk: Claims = {
  uid: "u1",
  organizationId: "org1",
  role: "owner",
  rolAplicacion: "SUPER_ADMIN",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
};

const llamar = (opts: { auth?: string | null; query?: string } = {}) => {
  const headers = new Headers();
  const auth = opts.auth === undefined ? "Bearer tok" : opts.auth;
  if (auth !== null) headers.set("authorization", auth);
  return GET(new NextRequest(`http://localhost/api/org/members${opts.query ?? ""}`, { headers }));
};

const perfil = (uid: string, displayName: string | null, email: string | null) => ({
  uid,
  displayName: displayName ?? undefined,
  email: email ?? undefined,
  photoURL: undefined,
});

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  docs = new Map<string, Datos>([
    [
      "organizaciones/org1",
      { nombre: "Constructora Uno", secretoInterno: "no-debe-salir", members: { u1: "owner", u2: "editor", u3: "lector" } },
    ],
    ["organizaciones/org2", { nombre: "Constructora Dos", members: { x1: "owner", x2: "editor" } }],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
  m.verificar.mockResolvedValue(claimsOk);
  m.rolMiembro.mockResolvedValue(undefined);
  m.getUsers.mockImplementation(async (ids: { uid: string }[]) => ({
    users: ids.map(({ uid }) => perfil(uid, `Nombre ${uid}`, `${uid}@empresa.cl`)),
    notFound: [],
  }));
});

describe("GET /api/org/members", () => {
  it("límite de tasa excedido: 429 con Retry-After, antes de mirar la sesión", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 12_000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("12");
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("sin cabecera Authorization: 401 y no se lee la organización", async () => {
    const res = await llamar({ auth: null });
    expect(res.status).toBe(401);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.getUsers).not.toHaveBeenCalled();
  });

  it("token inválido: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/argument-error detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("sesión revocada: 401 (la revocación se comprueba)", async () => {
    m.verificar.mockImplementation(async (_t: string, revocado?: boolean) => {
      if (revocado) throw new Error("auth/id-token-revoked");
      return claimsOk;
    });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.verificar).toHaveBeenCalledWith("tok", true);
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("cuenta del Portal del Trabajador: 403, no ve el equipo", async () => {
    m.verificar.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.getUsers).not.toHaveBeenCalled();
  });

  it("correo sin verificar: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, email_verified: false });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("sin organización en el token: 403 aunque la pida por URL", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: undefined });
    const res = await llamar({ query: "?organizationId=org1" });
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.getUsers).not.toHaveBeenCalled();
  });

  it("organización del token inexistente: 404", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: "org-fantasma" });
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.getUsers).not.toHaveBeenCalled();
  });

  it("claim viejo: el uid ya no es miembro de la organización del token -> 403 sin listar a nadie", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, uid: "intruso" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.getUsers).not.toHaveBeenCalled();
    expect(JSON.stringify(await res.json())).not.toContain("u2");
  });

  it("aislamiento: la organización sale del token, nunca de la URL", async () => {
    const res = await llamar({ query: "?organizationId=org2&orgId=org2&org=org2" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.organizacion).toEqual({ id: "org1", nombre: "Constructora Uno" });
    const uids = body.miembros.map((x: { uid: string }) => x.uid).sort();
    expect(uids).toEqual(["u1", "u2", "u3"]);
    expect(JSON.stringify(body)).not.toMatch(/x1|x2|Constructora Dos/);
    expect(m.leer).not.toHaveBeenCalledWith("organizaciones/org2");
    expect(m.getUsers).toHaveBeenCalledWith([{ uid: "u1" }, { uid: "u2" }, { uid: "u3" }]);
  });

  it("un miembro de org2 solo ve org2", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, uid: "x2", organizationId: "org2", role: "editor", rolAplicacion: "JEFE_TERRENO" });
    const body = await (await llamar()).json();
    expect(body.organizacion.id).toBe("org2");
    expect(body.miembros.map((x: { uid: string }) => x.uid).sort()).toEqual(["x1", "x2"]);
  });

  it("no expone campos internos del documento de la organización", async () => {
    const texto = JSON.stringify(await (await llamar()).json());
    expect(texto).not.toContain("no-debe-salir");
    expect(texto).not.toContain("secretoInterno");
  });

  it("owner primero y el resto por nombre (es-CL); trae nombre, correo y rol", async () => {
    docs.set("organizaciones/org1", {
      nombre: "Constructora Uno",
      members: { u1: "editor", u2: "owner", u3: "lector", u4: "editor" },
    });
    m.verificar.mockResolvedValue({ ...claimsOk, uid: "u1", role: "editor", rolAplicacion: "ADMIN" });
    m.getUsers.mockResolvedValue({
      users: [
        perfil("u1", "Zoe", "zoe@empresa.cl"),
        perfil("u2", "Pedro", "pedro@empresa.cl"),
        perfil("u3", "Ñandú", "n@empresa.cl"),
        perfil("u4", "Ana", "ana@empresa.cl"),
      ],
      notFound: [],
    });
    const body = await (await llamar()).json();
    expect(body.miembros.map((x: { uid: string }) => x.uid)).toEqual(["u2", "u4", "u3", "u1"]);
    expect(body.miembros[0]).toMatchObject({
      uid: "u2",
      rolTenancy: "owner",
      displayName: "Pedro",
      email: "pedro@empresa.cl",
      photoURL: null,
    });
    expect(body.yo).toEqual({ uid: "u1", rolTenancy: "editor" });
  });

  it("rol de aplicación: el registro server-side manda y siempre se acota por el techo del tenancy", async () => {
    // u2 (editor) pide SUPER_ADMIN en su documento: no puede -> default del editor.
    docs.set("usuarios/u2", { rolAplicacion: "SUPER_ADMIN" });
    // u3 (lector) tiene ADMIN registrado en el servidor: un lector nunca escribe -> default CLIENTE.
    m.rolMiembro.mockImplementation(async (_org: string, uid: string) => (uid === "u3" ? "ADMIN" : undefined));
    const body = await (await llamar()).json();
    const porUid = (uid: string) => body.miembros.find((x: { uid: string }) => x.uid === uid);
    expect(porUid("u2").rolAplicacion).toBe("JEFE_TERRENO");
    expect(porUid("u3").rolAplicacion).toBe("CLIENTE");
    expect(m.rolMiembro).toHaveBeenCalledWith("org1", "u2");
  });

  it("rol de aplicación válido en usuarios/{uid} se respeta dentro del techo", async () => {
    docs.set("usuarios/u2", { rolAplicacion: "RRHH" });
    const body = await (await llamar()).json();
    expect(body.miembros.find((x: { uid: string }) => x.uid === "u2").rolAplicacion).toBe("RRHH");
  });

  it("el rol del perfil no se usa si el perfil es de otra empresa", async () => {
    docs.set("usuarios/u2", { organizationId: "org-otra", rolAplicacion: "RRHH" });
    const body = await (await llamar()).json();
    expect(body.miembros.find((x: { uid: string }) => x.uid === "u2").rolAplicacion).toBe("JEFE_TERRENO");
  });

  it("rol de tenancy desconocido en members: se trata como lector", async () => {
    docs.set("organizaciones/org1", { nombre: "C", members: { u1: "owner", u5: "superhéroe" } });
    const body = await (await llamar()).json();
    const u5 = body.miembros.find((x: { uid: string }) => x.uid === "u5");
    expect(u5.rolTenancy).toBe("lector");
    expect(u5.rolAplicacion).toBe("CLIENTE");
  });

  it("si falla la lectura del rol de un miembro, cae al de menor privilegio y la lista sigue", async () => {
    m.rolMiembro.mockRejectedValue(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.miembros.find((x: { uid: string }) => x.uid === "u2").rolAplicacion).toBe("JEFE_TERRENO");
  });

  it("si Firebase Auth falla (getUsers), responde 200 con nombre/correo null y sin filtrar el error", async () => {
    m.getUsers.mockRejectedValue(new Error("secreto-interno getUsers"));
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.miembros).toHaveLength(3);
    expect(body.miembros.every((x: { displayName: unknown; email: unknown }) => x.displayName === null && x.email === null)).toBe(true);
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
  });

  it("tope defensivo: consulta a Firebase Auth a lo más 100 miembros", async () => {
    const members: Record<string, string> = { u1: "owner" };
    for (let i = 0; i < 150; i++) members[`m${i}`] = "lector";
    docs.set("organizaciones/org1", { nombre: "Grande", members });
    const body = await (await llamar()).json();
    expect(m.getUsers.mock.calls[0][0]).toHaveLength(100);
    expect(body.miembros).toHaveLength(100);
  });

  describe("puedeGestionar (lo que decide si la UI muestra invitar/remover)", () => {
    const con = async (uid: string, rolTenancy: string, rolAplicacion: string) => {
      docs.set("organizaciones/org1", { nombre: "C", members: { [uid]: rolTenancy } });
      m.verificar.mockResolvedValue({ ...claimsOk, uid, role: rolTenancy, rolAplicacion });
      return (await llamar()).json();
    };
    it("owner: sí", async () => {
      expect((await con("u1", "owner", "SUPER_ADMIN")).puedeGestionar).toBe(true);
    });
    it("editor ADMIN: sí", async () => {
      expect((await con("u1", "editor", "ADMIN")).puedeGestionar).toBe(true);
    });
    it("editor JEFE_TERRENO: no", async () => {
      expect((await con("u1", "editor", "JEFE_TERRENO")).puedeGestionar).toBe(false);
    });
    it("lector: no, aunque el claim diga ADMIN", async () => {
      expect((await con("u1", "lector", "ADMIN")).puedeGestionar).toBe(false);
    });
  });

  it("falla de Firestore al leer la organización: 500 genérico, sin e.message crudo", async () => {
    m.leer.mockRejectedValue(new Error("secreto-interno: cuota"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(typeof body.requestId).toBe("string");
  });
});
