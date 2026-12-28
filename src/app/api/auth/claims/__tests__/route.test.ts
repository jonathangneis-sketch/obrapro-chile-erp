import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  setClaims: vi.fn(),
  leer: vi.fn(),
  escribir: vi.fn(),
  rolMiembro: vi.fn(),
  registrarSiFalta: vi.fn(),
  usuarioAuth: vi.fn(),
  plan: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar, setCustomUserClaims: m.setClaims, getUser: m.usuarioAuth }),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: () => m.leer(`${col}/${id}`),
        set: (datos: unknown) => m.escribir(`${col}/${id}`, datos),
      }),
    }),
  }),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));
vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  getRolAplicacionMiembro: m.rolMiembro,
  registrarRolAplicacionSiFalta: m.registrarSiFalta,
}));

import { POST } from "../route";

type Datos = Record<string, unknown>;
let docs: Map<string, Datos>;

const llamar = (cuerpo: unknown = { idToken: "tok", organizationId: "org1" }) =>
  POST(
    new NextRequest("http://localhost/api/auth/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  docs = new Map<string, Datos>([
    ["organizaciones/org1", { nombre: "Constructora", members: { u1: "editor", u9: "owner" } }],
  ]);
  m.leer.mockImplementation(async (ruta: string) => {
    const d = docs.get(ruta);
    return { exists: d !== undefined, data: () => d };
  });
  m.escribir.mockResolvedValue(undefined);
  m.verificar.mockResolvedValue({ uid: "u1" });
  m.setClaims.mockResolvedValue(undefined);
  m.usuarioAuth.mockResolvedValue({});
  m.rolMiembro.mockResolvedValue(undefined);
  m.plan.mockResolvedValue("pro");
});

describe("POST /api/auth/claims", () => {
  it("faltan idToken u organizationId: 400 sin verificar nada", async () => {
    expect((await llamar({ organizationId: "org1" })).status).toBe(400);
    expect((await llamar({ idToken: "tok" })).status).toBe(400);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  // Corregido en la Parte 32: antes respondía 500.
  it("body que no es JSON: 400", async () => {
    const res = await llamar("{no-es-json");
    expect(res.status).toBe(400);
  });

  it("token inválido: 401 y no se asignan claims", async () => {
    m.verificar.mockRejectedValue(new Error("auth/argument-error detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.setClaims).not.toHaveBeenCalled();
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("token del Portal del Trabajador: 403, no puede tomar identidad de staff", async () => {
    m.verificar.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    const res = await llamar({ idToken: "tok", organizationId: "org_p1" });
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.escribir).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  it("organizationId del body de una org ajena (uid no es miembro): 403 sin claims", async () => {
    docs.set("organizaciones/org2", { members: { otro: "owner" } });
    const res = await llamar({ idToken: "tok", organizationId: "org2" });
    expect(res.status).toBe(403);
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  it("org compartida inexistente: 403 y no se crea", async () => {
    const res = await llamar({ idToken: "tok", organizationId: "org-que-no-existe" });
    expect(res.status).toBe(403);
    expect(m.escribir).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  it("bootstrap: no se puede auto-crear la org personal de OTRO uid", async () => {
    const res = await llamar({ idToken: "tok", organizationId: "org_victima" });
    expect(res.status).toBe(403);
    expect(m.escribir).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  it("bootstrap: crea SU org personal org_{uid} y lo deja como owner", async () => {
    const res = await llamar({ idToken: "tok", organizationId: "org_u1" });
    expect(res.status).toBe(200);
    expect(m.escribir).toHaveBeenCalledWith(
      "organizaciones/org_u1",
      expect.objectContaining({ id: "org_u1", members: { u1: "owner" }, creadoPor: "u1" }),
    );
    expect(m.setClaims).toHaveBeenCalledWith("u1", {
      organizationId: "org_u1",
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
      plan: "pro",
    });
  });

  it("el uid sale del token verificado, nunca del body", async () => {
    await llamar({ idToken: "tok", organizationId: "org1", uid: "u9" });
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ role: "editor" }));
  });

  it("escalada bloqueada: un editor que se puso SUPER_ADMIN en usuarios/{uid} recibe el default del tenancy", async () => {
    docs.set("usuarios/u1", { rolAplicacion: "SUPER_ADMIN" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ role: "editor", rolAplicacion: "JEFE_TERRENO" }));
  });

  it("un lector no obtiene un rol con escritura aunque lo pida", async () => {
    docs.set("organizaciones/org1", { members: { u1: "lector" } });
    docs.set("usuarios/u1", { rolAplicacion: "ADMIN" });
    await llamar();
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ role: "lector", rolAplicacion: "CLIENTE" }));
  });

  it("el registro server-side (roles_miembros) manda sobre usuarios/{uid}", async () => {
    m.rolMiembro.mockResolvedValue("BODEGUERO");
    docs.set("usuarios/u1", { rolAplicacion: "ADMIN" });
    await llamar();
    expect(m.rolMiembro).toHaveBeenCalledWith("org1", "u1");
    expect(m.leer).not.toHaveBeenCalledWith("usuarios/u1");
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ rolAplicacion: "BODEGUERO" }));
  });

  it("si falla la lectura del rol, cae al de menor privilegio y sigue", async () => {
    m.rolMiembro.mockRejectedValue(new Error("firestore caído"));
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ rolAplicacion: "JEFE_TERRENO" }));
  });

  it("camino feliz: claims con plan y respuesta con la forma esperada", async () => {
    m.rolMiembro.mockResolvedValue("RRHH");
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      ok: true,
      organizationId: "org1",
      role: "editor",
      rolAplicacion: "RRHH",
      plan: "pro",
    });
    expect(m.plan).toHaveBeenCalledWith("org1");
    expect(m.setClaims).toHaveBeenCalledWith("u1", {
      organizationId: "org1",
      role: "editor",
      rolAplicacion: "RRHH",
      plan: "pro",
    });
  });

  it("cambio de empresa: guarda la elegida con el rol de ESA empresa", async () => {
    docs.set("usuarios/u1", { organizationId: "org-anterior", rolAplicacion: "ADMIN" });
    m.rolMiembro.mockResolvedValue("CONTADOR");
    const res = await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(res.status).toBe(200);
    expect(m.escribir).toHaveBeenCalledWith(
      "usuarios/u1",
      expect.objectContaining({ organizationId: "org1", rolAplicacion: "CONTADOR" }),
    );
  });

  it("cambio de empresa con solo perfil legado: actualiza users/ y no crea uno a medias", async () => {
    docs.set("users/u1", { organizationId: "org-anterior" });
    await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(m.escribir).toHaveBeenCalledTimes(1);
    expect(m.escribir).toHaveBeenCalledWith("users/u1", expect.objectContaining({ organizationId: "org1" }));
  });

  it("cambio a una empresa ajena: 403 y no se guarda nada", async () => {
    docs.set("organizaciones/org2", { members: { otro: "owner" } });
    const res = await llamar({ idToken: "tok", organizationId: "org2", cambiarEmpresa: true });
    expect(res.status).toBe(403);
    expect(m.escribir).not.toHaveBeenCalled();
    expect(m.setClaims).not.toHaveBeenCalled();
  });

  it("al irse de una empresa registra el rol que tenía en ella (de los claims vigentes, no del perfil ni del token)", async () => {
    docs.set("organizaciones/org-a", { members: { u1: "editor" } });
    docs.set("usuarios/u1", { organizationId: "org-a", rolAplicacion: "CONTADOR" });
    m.verificar.mockResolvedValue({ uid: "u1", organizationId: "org-a", rolAplicacion: "ADMIN" });
    m.usuarioAuth.mockResolvedValue({ customClaims: { organizationId: "org-a", rolAplicacion: "BODEGUERO" } });
    await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(m.registrarSiFalta).toHaveBeenCalledWith("org-a", "u1", "BODEGUERO");
    expect(m.registrarSiFalta.mock.invocationCallOrder[0]).toBeLessThan(m.escribir.mock.invocationCallOrder[0]);
  });

  it("no registra rol en una empresa de la que ya no es miembro", async () => {
    docs.set("organizaciones/org-a", { members: { otro: "owner" } });
    m.usuarioAuth.mockResolvedValue({ customClaims: { organizationId: "org-a", rolAplicacion: "ADMIN" } });
    await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(m.registrarSiFalta).not.toHaveBeenCalled();
  });

  it("cruce: lo expulsan mientras cambia a esa empresa → 403 y queda sin claims", async () => {
    docs.set("usuarios/u1", { organizationId: "org-b" });
    m.escribir.mockImplementation(async (ruta: string, datos: Datos) => {
      docs.set(ruta, { ...docs.get(ruta), ...datos });
    });
    m.setClaims.mockImplementation(async (_uid: string, c: unknown) => {
      if (c) docs.set("organizaciones/org1", { members: { u9: "owner" } });
    });
    const res = await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(res.status).toBe(403);
    expect(m.setClaims).toHaveBeenLastCalledWith("u1", null);
    expect(docs.get("usuarios/u1")?.organizationId).not.toBe("org1");
  });

  it("cruce: le bajan el rol mientras cambia → 409, sin claims viejos y con el rol nuevo", async () => {
    m.rolMiembro.mockResolvedValueOnce("ADMIN").mockResolvedValue("BODEGUERO");
    const res = await llamar({ idToken: "tok", organizationId: "org1", cambiarEmpresa: true });
    expect(res.status).toBe(409);
    expect(m.setClaims).toHaveBeenLastCalledWith("u1", null);
    expect(m.escribir).toHaveBeenLastCalledWith("usuarios/u1", expect.objectContaining({ rolAplicacion: "BODEGUERO" }));
  });

  it("si no se puede volver a comprobar la membresía: 500 y sin claims", async () => {
    m.setClaims.mockImplementation(async (_uid: string, c: unknown) => {
      if (c) m.leer.mockRejectedValue(new Error("firestore caído"));
    });
    expect((await llamar()).status).toBe(500);
    expect(m.setClaims).toHaveBeenLastCalledWith("u1", null);
  });

  it("otra pestaña registra el mismo rol a la vez: no es un cambio", async () => {
    docs.set("usuarios/u1", { rolAplicacion: "RRHH" });
    m.rolMiembro.mockResolvedValueOnce(undefined).mockResolvedValue("RRHH");
    expect((await llamar()).status).toBe(200);
  });

  it("sin pedir el cambio no crea perfil (el usuario nuevo sigue pasando por el onboarding)", async () => {
    await llamar();
    expect(m.escribir).not.toHaveBeenCalled();
  });

  it("el rol del perfil no se contagia: bodeguero en otra empresa, dueño en la suya", async () => {
    docs.set("organizaciones/org1", { members: { u1: "owner" } });
    docs.set("usuarios/u1", { organizationId: "org-ajena", rolAplicacion: "BODEGUERO" });
    await llamar();
    expect(m.setClaims).toHaveBeenCalledWith("u1", expect.objectContaining({ role: "owner", rolAplicacion: "SUPER_ADMIN" }));
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.leer.mockRejectedValueOnce(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.setClaims).not.toHaveBeenCalled();
  });
});
