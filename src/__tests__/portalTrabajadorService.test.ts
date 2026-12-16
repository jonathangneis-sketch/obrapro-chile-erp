/**
 * Alta, restablecimiento y revocación de la cuenta del Portal del Trabajador.
 *
 * Aquí se fijan tres cosas que estaban mal:
 *
 *  1. La clave inicial eran los primeros dígitos del RUT (no era un secreto).
 *     Ahora es aleatoria y el claim `debeCambiarClave` obliga a cambiarla.
 *  2. Habilitar el acceso con una cuenta nueva dejaba la anterior ACTIVA: dos
 *     identidades de la misma persona viendo los mismos documentos.
 *  3. Revocar no soltaba el vínculo de la ficha, así que RRHH seguía viendo
 *     «Habilitado» en la tarjeta del trabajador.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, repo, enviarEmail, auditar, cuentasPorRut } = vi.hoisted(() => {
  const auth = {
    getUserByEmail: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    setCustomUserClaims: vi.fn(),
    revokeRefreshTokens: vi.fn(),
    generatePasswordResetLink: vi.fn(async () => "https://obrapro.cl/activar"),
  };
  return {
    auth,
    repo: {
      getTrabajador: vi.fn(),
      getOrganizacion: vi.fn(),
      vincularCuentaPortal: vi.fn(),
      desvincularCuentaPortal: vi.fn(),
    },
    enviarEmail: vi.fn(),
    auditar: vi.fn(),
    cuentasPorRut: vi.fn(),
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => auth }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: repo,
}));
vi.mock("@/lib/services/email/portalTrabajador", () => ({
  enviarEmailInvitacionPortal: enviarEmail,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: auditar,
}));
vi.mock("@/lib/services/portalCuentaRutService", () => ({
  cuentasValidasPorRut: cuentasPorRut,
}));

import { portalTrabajadorService } from "@/lib/services/portalTrabajadorService";

const TRABAJADOR = {
  id: "trab1",
  organizationId: "orgA",
  nombres: "Ana",
  apellidos: "Soto",
  rut: "12.345.678-5",
  estado: "activo",
};

const base = {
  trabajadorId: "trab1",
  organizationId: "orgA",
  actorUid: "staff1",
  actorRol: "RRHH",
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.getTrabajador.mockResolvedValue(TRABAJADOR);
  repo.getOrganizacion.mockResolvedValue({ nombre: "Constructora Alfa" });
  repo.vincularCuentaPortal.mockResolvedValue(undefined);
  repo.desvincularCuentaPortal.mockResolvedValue(undefined);
  auth.getUserByEmail.mockResolvedValue(null);
  auth.createUser.mockResolvedValue({ uid: "uNuevo", customClaims: {} });
  auth.updateUser.mockResolvedValue(undefined);
  auth.setCustomUserClaims.mockResolvedValue(undefined);
  auth.revokeRefreshTokens.mockResolvedValue(undefined);
  auth.getUserByEmail.mockRejectedValue(
    Object.assign(new Error("no existe"), { code: "auth/user-not-found" }),
  );
  enviarEmail.mockResolvedValue({ ok: true });
  cuentasPorRut.mockResolvedValue([]);
  auditar.mockResolvedValue(undefined);
});

describe("habilitar el portal por RUT", () => {
  it("crea la cuenta con una clave aleatoria, no derivada del RUT", async () => {
    const r = await portalTrabajadorService.habilitarPorRut(base);

    expect(r.ok).toBe(true);
    expect(auth.createUser).toHaveBeenCalledTimes(1);
    const creado = auth.createUser.mock.calls[0][0];
    expect(creado.email).toBe("123456785@portal.obrapro.cl");
    // 8 caracteres del alfabeto sin 0/O/1/I/l, con al menos una letra y un dígito.
    expect(creado.password).toMatch(/^[a-z2-9]{8}$/);
    expect(creado.password).not.toContain("12345");
    expect(r.claveInicial).toBe(creado.password);
  });

  it("deja la clave pendiente de cambio: el trabajador tiene que elegir la suya", async () => {
    await portalTrabajadorService.habilitarPorRut(base);
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith("uNuevo", {
      portal: true,
      portalOrgId: "orgA",
      trabajadorId: "trab1",
      debeCambiarClave: true,
    });
  });

  it("cierra la cuenta de portal anterior del mismo trabajador", async () => {
    repo.getTrabajador.mockResolvedValue({
      ...TRABAJADOR,
      portalUid: "uViejo",
    });

    await portalTrabajadorService.habilitarPorRut(base);

    // Sin esto quedarían dos identidades activas de la misma persona.
    expect(auth.updateUser).toHaveBeenCalledWith("uViejo", { disabled: true });
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith("uViejo");
    expect(repo.vincularCuentaPortal).toHaveBeenCalledWith(
      "trab1",
      expect.objectContaining({ portalUid: "uNuevo" }),
    );
  });

  it("no deshabilita la cuenta cuando es la misma que ya tenía", async () => {
    auth.getUserByEmail.mockResolvedValue({
      uid: "uNuevo",
      customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "trab1" },
    });
    repo.getTrabajador.mockResolvedValue({
      ...TRABAJADOR,
      portalUid: "uNuevo",
    });

    await portalTrabajadorService.habilitarPorRut(base);

    expect(auth.updateUser).not.toHaveBeenCalledWith("uNuevo", {
      disabled: true,
    });
  });

  it("restablece la clave de una cuenta que ya existía y la rehabilita", async () => {
    auth.getUserByEmail.mockResolvedValue({
      uid: "uNuevo",
      disabled: true,
      customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "trab1" },
    });

    const r = await portalTrabajadorService.habilitarPorRut(base);

    expect(r.ok).toBe(true);
    expect(auth.updateUser).toHaveBeenCalledWith(
      "uNuevo",
      expect.objectContaining({ disabled: false, password: r.claveInicial }),
    );
    expect(auth.createUser).not.toHaveBeenCalled();
  });

  it("no habilita el acceso a un trabajador inactivo", async () => {
    repo.getTrabajador.mockResolvedValue({ ...TRABAJADOR, estado: "inactivo" });
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r.ok).toBe(false);
    expect(auth.createUser).not.toHaveBeenCalled();
  });

  it("rechaza un RUT con el dígito verificador incorrecto", async () => {
    // Antes esta rama solo miraba el largo; un DV malo creaba una cuenta con un
    // identificador que el login (que SÍ exige el DV) nunca podría canjear.
    repo.getTrabajador.mockResolvedValue({
      ...TRABAJADOR,
      rut: "12.345.678-0",
    });
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r.ok).toBe(false);
    expect(r.motivo).toBe("rut_invalido");
    expect(auth.createUser).not.toHaveBeenCalled();
  });
});

describe("invitar por correo", () => {
  it("rehabilita una cuenta que estaba deshabilitada por una revocación", async () => {
    auth.getUserByEmail.mockResolvedValue({
      uid: "u1",
      disabled: true,
      customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "trab1" },
    });

    const r = await portalTrabajadorService.invitar({
      ...base,
      email: "ana@personal.cl",
      appOrigin: "https://obrapro.cl",
    });

    expect(r.ok).toBe(true);
    expect(auth.updateUser).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ disabled: false }),
    );
  });

  it("no deja cambio de clave pendiente: con el enlace el trabajador elige la suya", async () => {
    auth.getUserByEmail.mockResolvedValue({
      uid: "u1",
      customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "trab1" },
    });

    await portalTrabajadorService.invitar({
      ...base,
      email: "ana@personal.cl",
      appOrigin: "https://obrapro.cl",
    });

    expect(auth.setCustomUserClaims).toHaveBeenCalledWith("u1", {
      portal: true,
      portalOrgId: "orgA",
      trabajadorId: "trab1",
      debeCambiarClave: false,
    });
  });

  it("rechaza un correo que ya es de una cuenta del ERP", async () => {
    auth.getUserByEmail.mockResolvedValue({
      uid: "staff",
      customClaims: { organizationId: "orgA", rolAplicacion: "ADMIN" },
    });

    const r = await portalTrabajadorService.invitar({
      ...base,
      email: "jefe@empresa.cl",
      appOrigin: "https://obrapro.cl",
    });

    expect(r.ok).toBe(false);
    expect(r.motivo).toBe("email_pertenece_a_staff");
  });
});

describe("revocar el acceso", () => {
  it("deshabilita la cuenta, revoca los tokens y suelta el vínculo de la ficha", async () => {
    repo.getTrabajador.mockResolvedValue({ ...TRABAJADOR, portalUid: "u1" });

    const r = await portalTrabajadorService.revocar(base);

    expect(r.ok).toBe(true);
    expect(auth.updateUser).toHaveBeenCalledWith("u1", { disabled: true });
    expect(auth.revokeRefreshTokens).toHaveBeenCalledWith("u1");
    // Antes la ficha seguía diciendo «Habilitado» con el acceso ya cortado.
    expect(repo.desvincularCuentaPortal).toHaveBeenCalledWith("trab1", "orgA");
  });

  it("no falla si la cuenta de Firebase ya no existe", async () => {
    repo.getTrabajador.mockResolvedValue({ ...TRABAJADOR, portalUid: "u1" });
    auth.updateUser.mockRejectedValue(
      Object.assign(new Error("no existe"), { code: "auth/user-not-found" }),
    );

    const r = await portalTrabajadorService.revocar(base);

    expect(r.ok).toBe(true);
    expect(repo.desvincularCuentaPortal).toHaveBeenCalled();
  });
});
