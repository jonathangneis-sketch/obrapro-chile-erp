import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Respaldo del destinatario de RR.HH.: correo de un administrador de la
 * organización. Todo con datos falsos: no hay Firestore ni Auth reales.
 */
const h = vi.hoisted(() => ({
  /** uid → rol de aplicación en `roles_miembros`. */
  roles: {} as Record<string, string | undefined>,
  /** uid → rol de aplicación en `usuarios/{uid}` (miembros anteriores al registro). */
  usuarios: {} as Record<string, string | undefined>,
  /** uid → empresa activa del perfil. */
  empresaPerfil: {} as Record<string, string | undefined>,
  /** uid → ficha de Firebase Auth. */
  auth: {} as Record<string, { email?: string; disabled?: boolean }>,
  getUsers: vi.fn(),
}));

vi.mock("@/lib/repositories/RolesMiembrosAdminRepository", () => ({
  getRolAplicacionMiembro: async (_org: string, uid: string) => h.roles[uid],
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (uid: string) => ({ get: async () => ({ data: () => ({ rolAplicacion: h.usuarios[uid], organizationId: h.empresaPerfil[uid] }) }) }),
    }),
  }),
  adminAuth: () => ({ getUsers: h.getUsers }),
}));

import { correoAdministradorOrganizacion } from "../adminOrganizacion";
import { resolverDestinatarioRrhhConRespaldo } from "../destinatarioRrhhConRespaldo";

beforeEach(() => {
  h.roles = {};
  h.usuarios = {};
  h.empresaPerfil = {};
  h.auth = {};
  h.getUsers.mockReset();
  h.getUsers.mockImplementation(async (ids: { uid: string }[]) => ({
    users: ids.filter((i) => h.auth[i.uid]).map((i) => ({ uid: i.uid, ...h.auth[i.uid] })),
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("correoAdministradorOrganizacion", () => {
  it("elige al administrador con correo, primero por orden alfabético, y ignora a los demás roles", async () => {
    h.roles = { u1: "ADMIN", u2: "SUPER_ADMIN", u3: "BODEGUERO" };
    h.auth = {
      u1: { email: "zeta@x.cl" },
      u2: { email: " Alfa@x.cl " },
      u3: { email: "a-bodega@x.cl" },
    };
    const r = await correoAdministradorOrganizacion("org-a", { u1: "editor", u2: "owner", u3: "editor" });
    expect(r).toBe("Alfa@x.cl");
    // Solo se pide a Auth a quienes son administradores.
    expect(h.getUsers).toHaveBeenCalledWith([{ uid: "u1" }, { uid: "u2" }]);
  });

  it("un owner sin rol registrado cuenta como SUPER_ADMIN; un lector nunca es administrador", async () => {
    h.roles = { u2: "ADMIN" };
    h.auth = { u1: { email: "dueno@x.cl" }, u2: { email: "lector@x.cl" } };
    expect(await correoAdministradorOrganizacion("org-a", { u1: "owner", u2: "lector" })).toBe("dueno@x.cl");
  });

  it("usa el rol de usuarios/{uid} para miembros anteriores al registro server-side", async () => {
    h.usuarios = { u1: "ADMIN" };
    h.auth = { u1: { email: "viejo@x.cl" } };
    expect(await correoAdministradorOrganizacion("org-a", { u1: "editor" })).toBe("viejo@x.cl");
  });

  it("quien es ADMIN en otra empresa no recibe los correos de esta", async () => {
    h.usuarios = { u1: "ADMIN" };
    h.empresaPerfil = { u1: "org-otra" };
    h.auth = { u1: { email: "ajeno@x.cl" } };
    expect(await correoAdministradorOrganizacion("org-a", { u1: "editor" })).toBeFalsy();
  });

  it("salta cuentas deshabilitadas y correos sin forma de correo", async () => {
    h.roles = { u1: "ADMIN", u2: "ADMIN", u3: "ADMIN" };
    h.auth = {
      u1: { email: "baja@x.cl", disabled: true },
      u2: { email: "sin-arroba" },
      u3: { email: "ok@x.cl" },
    };
    expect(await correoAdministradorOrganizacion("org-a", { u1: "editor", u2: "editor", u3: "editor" })).toBe("ok@x.cl");
  });

  it("sin administradores, sin miembros o con Auth caído devuelve null (y no vuelca correos al log)", async () => {
    expect(await correoAdministradorOrganizacion("org-a", undefined)).toBeNull();
    expect(await correoAdministradorOrganizacion("org-a", {})).toBeNull();
    h.roles = { u1: "BODEGUERO" };
    expect(await correoAdministradorOrganizacion("org-a", { u1: "editor" })).toBeNull();
    h.roles = { u1: "ADMIN" };
    h.getUsers.mockRejectedValueOnce(new Error("fallo con ana@x.cl"));
    expect(await correoAdministradorOrganizacion("org-a", { u1: "editor" })).toBeNull();
    const logs = (console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls.flat().join(" ");
    expect(logs).toContain("org-a");
    expect(logs).not.toContain("ana@x.cl");
  });
});

describe("resolverDestinatarioRrhhConRespaldo", () => {
  it("con correo de RR.HH. lo usa y no busca administradores", async () => {
    const r = await resolverDestinatarioRrhhConRespaldo("org-a", { emailRrhh: "rrhh@x.cl", members: { u1: "owner" } });
    expect(r).toEqual({ email: "rrhh@x.cl", origen: "emailRrhh" });
    expect(h.getUsers).not.toHaveBeenCalled();
  });

  it("informa el campo de origen: emailContacto y emailAdmin", async () => {
    expect(await resolverDestinatarioRrhhConRespaldo("o", { emailRrhh: " ", emailContacto: "c@x.cl" })).toEqual({
      email: "c@x.cl",
      origen: "emailContacto",
    });
    expect(await resolverDestinatarioRrhhConRespaldo("o", { emailAdmin: "a@x.cl" })).toEqual({
      email: "a@x.cl",
      origen: "emailAdmin",
    });
  });

  it("sin ningún campo pero con administrador usa el respaldo (adminOrg)", async () => {
    h.auth = { u1: { email: "admin@x.cl" } };
    const r = await resolverDestinatarioRrhhConRespaldo("org-a", { emailRrhh: "", members: { u1: "owner" } });
    expect(r).toEqual({ email: "admin@x.cl", origen: "adminOrg" });
  });

  it("sin ningún campo y sin administrador devuelve null", async () => {
    expect(await resolverDestinatarioRrhhConRespaldo("org-a", { members: { u1: "lector" } })).toBeNull();
    expect(await resolverDestinatarioRrhhConRespaldo("org-a", null)).toBeNull();
  });
});
