import { describe, it, expect } from "vitest";
import {
  ROLES_APLICACION_VALIDOS,
  ROLES_PERMITIDOS_POR_TENANCY,
  esRolInvitable,
  normalizarRolesInvitacion,
  puedeGestionarEquipo,
  puedeOtorgarRol,
  resolverRolAplicacion,
  tenancyParaRolAplicacion,
} from "@/lib/auth/rolesOrg";

describe("tenancyParaRolAplicacion", () => {
  it("SUPER_ADMIN -> owner, roles de solo lectura -> lector, resto -> editor", () => {
    expect(tenancyParaRolAplicacion("SUPER_ADMIN")).toBe("owner");
    expect(tenancyParaRolAplicacion("ITO")).toBe("lector");
    expect(tenancyParaRolAplicacion("CLIENTE")).toBe("lector");
    expect(tenancyParaRolAplicacion("SUBCONTRATISTA")).toBe("lector");
    expect(tenancyParaRolAplicacion("ADMIN")).toBe("editor");
    expect(tenancyParaRolAplicacion("BODEGUERO")).toBe("editor");
  });
});

describe("resolverRolAplicacion (techo del tenancy)", () => {
  it("honra el rol pedido si cabe bajo el techo", () => {
    expect(resolverRolAplicacion("editor", "RRHH")).toBe("RRHH");
    expect(resolverRolAplicacion("owner", "SUPER_ADMIN")).toBe("SUPER_ADMIN");
  });

  it("un editor nunca es SUPER_ADMIN: cae al menor privilegio del tenancy", () => {
    expect(resolverRolAplicacion("editor", "SUPER_ADMIN")).toBe("JEFE_TERRENO");
  });

  it("un lector no puede tener un rol con escritura", () => {
    expect(resolverRolAplicacion("lector", "ADMIN")).toBe("CLIENTE");
  });

  it("valores inválidos o tenancy desconocido fallan cerrado", () => {
    expect(resolverRolAplicacion("editor", "editor")).toBe("JEFE_TERRENO");
    expect(resolverRolAplicacion(undefined, "ADMIN")).toBe("CLIENTE");
    expect(resolverRolAplicacion("otro", undefined)).toBe("CLIENTE");
  });

  it("todos los roles permitidos por tenancy son roles de aplicación válidos", () => {
    for (const lista of Object.values(ROLES_PERMITIDOS_POR_TENANCY)) {
      for (const r of lista) expect(ROLES_APLICACION_VALIDOS).toContain(r);
    }
  });
});

describe("normalizarRolesInvitacion", () => {
  it("invitación nueva: rolAplicacion + tenancy coherentes", () => {
    expect(normalizarRolesInvitacion({ rol: "editor", rolAplicacion: "RRHH" })).toEqual({
      rolTenancy: "editor",
      rolAplicacion: "RRHH",
    });
  });

  it("legado de /api/org/invitations: `rol` ya es un RolObrasPro", () => {
    expect(normalizarRolesInvitacion({ rol: "CONTADOR" })).toEqual({
      rolTenancy: "editor",
      rolAplicacion: "CONTADOR",
    });
    expect(normalizarRolesInvitacion({ rol: "CLIENTE" })).toEqual({
      rolTenancy: "lector",
      rolAplicacion: "CLIENTE",
    });
  });

  it("legado antiguo: solo tenancy", () => {
    expect(normalizarRolesInvitacion({ rol: "editor" })).toEqual({
      rolTenancy: "editor",
      rolAplicacion: "JEFE_TERRENO",
    });
    expect(normalizarRolesInvitacion({ rol: "lector" })).toEqual({
      rolTenancy: "lector",
      rolAplicacion: "CLIENTE",
    });
  });

  it("basura -> editor de menor privilegio, nunca un valor inválido", () => {
    const r = normalizarRolesInvitacion({ rol: 42, rolAplicacion: "HACKER" });
    expect(r).toEqual({ rolTenancy: "editor", rolAplicacion: "JEFE_TERRENO" });
  });
});

describe("puedeGestionarEquipo", () => {
  it("owner siempre", () => {
    expect(puedeGestionarEquipo({ rolTenancy: "owner", rolAplicacion: undefined })).toBe(true);
  });
  it("editor solo con ADMIN/SUPER_ADMIN", () => {
    expect(puedeGestionarEquipo({ rolTenancy: "editor", rolAplicacion: "ADMIN" })).toBe(true);
    expect(puedeGestionarEquipo({ rolTenancy: "editor", rolAplicacion: "JEFE_TERRENO" })).toBe(false);
    expect(puedeGestionarEquipo({ rolTenancy: "editor", rolAplicacion: undefined })).toBe(false);
  });
  it("lector o sin membresía nunca", () => {
    expect(puedeGestionarEquipo({ rolTenancy: "lector", rolAplicacion: "ADMIN" })).toBe(false);
    expect(puedeGestionarEquipo({ rolTenancy: undefined, rolAplicacion: "ADMIN" })).toBe(false);
  });
});

describe("puedeOtorgarRol", () => {
  it("solo el owner otorga SUPER_ADMIN", () => {
    const admin = { rolTenancy: "editor", rolAplicacion: "ADMIN" };
    const owner = { rolTenancy: "owner", rolAplicacion: "SUPER_ADMIN" };
    expect(puedeOtorgarRol(admin, "SUPER_ADMIN").ok).toBe(false);
    expect(puedeOtorgarRol(owner, "SUPER_ADMIN").ok).toBe(true);
    expect(puedeOtorgarRol(admin, "BODEGUERO").ok).toBe(true);
  });
  it("quien no gestiona el equipo no otorga nada", () => {
    const jefe = { rolTenancy: "editor", rolAplicacion: "JEFE_TERRENO" };
    expect(puedeOtorgarRol(jefe, "CLIENTE").ok).toBe(false);
  });
});

describe("roles invitables (sin portal)", () => {
  it("Cliente y Subcontratista no se invitan; el resto sí", () => {
    expect(esRolInvitable("CLIENTE")).toBe(false);
    expect(esRolInvitable("SUBCONTRATISTA")).toBe(false);
    const invitables = ROLES_APLICACION_VALIDOS.filter((r) => esRolInvitable(r));
    expect(invitables).toContain("ITO");
    expect(invitables).toContain("ADMIN");
    expect(invitables).not.toContain("CLIENTE");
  });
});
