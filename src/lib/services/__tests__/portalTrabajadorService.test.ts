import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => {
  const auth = {
    getUserByEmail: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    revokeRefreshTokens: vi.fn(),
    setCustomUserClaims: vi.fn(),
    generatePasswordResetLink: vi.fn(),
  };
  return {
    auth,
    getTrabajador: vi.fn(),
    getOrganizacion: vi.fn(),
    vincular: vi.fn(),
    desvincular: vi.fn(),
    email: vi.fn(),
    auditoria: vi.fn(),
    cuentasPorRut: vi.fn(),
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => m.auth }));
vi.mock("@/lib/auth/claveInicial", () => ({ generarClaveInicial: () => "Clave1234" }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    getTrabajador: m.getTrabajador,
    getOrganizacion: m.getOrganizacion,
    vincularCuentaPortal: m.vincular,
    desvincularCuentaPortal: m.desvincular,
  },
}));
vi.mock("@/lib/services/email/portalTrabajador", () => ({ enviarEmailInvitacionPortal: m.email }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/services/portalCuentaRutService", () => ({ cuentasValidasPorRut: m.cuentasPorRut }));

import { portalTrabajadorService } from "../portalTrabajadorService";

const noExiste = () => Object.assign(new Error("no user"), { code: "auth/user-not-found" });
const trab = (over: Record<string, unknown> = {}) => ({
  nombres: "Ana",
  apellidos: "Pérez",
  rut: "12.345.678-5",
  estado: "activo",
  ...over,
});

const base = { trabajadorId: "t1", organizationId: "org1", actorUid: "admin1", actorRol: "rrhh" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.getTrabajador.mockResolvedValue(trab());
  m.getOrganizacion.mockResolvedValue({ nombre: "Constructora Sur" });
  m.auth.getUserByEmail.mockRejectedValue(noExiste());
  m.auth.createUser.mockResolvedValue({ uid: "nuevo" });
  m.auth.updateUser.mockResolvedValue(undefined);
  m.auth.revokeRefreshTokens.mockResolvedValue(undefined);
  m.auth.setCustomUserClaims.mockResolvedValue(undefined);
  m.auth.generatePasswordResetLink.mockResolvedValue("https://firebase/reset?oob=SECRETO");
  m.email.mockResolvedValue({ ok: true });
  m.cuentasPorRut.mockResolvedValue([]);
});

describe("invitar", () => {
  const input = { ...base, email: "  Ana@Correo.CL ", appOrigin: "https://app.obrapro.cl/" };

  it("rechaza correos inválidos antes de tocar nada", async () => {
    expect(await portalTrabajadorService.invitar({ ...input, email: "no-es-correo" })).toEqual({
      ok: false,
      motivo: "email_invalido",
    });
    expect(m.getTrabajador).not.toHaveBeenCalled();
  });

  it("trabajador inexistente, inactivo o suspendido no se habilita; el finiquitado sí (conserva sus documentos)", async () => {
    m.getTrabajador.mockResolvedValueOnce(null);
    expect((await portalTrabajadorService.invitar(input)).motivo).toBe("trabajador_no_encontrado");
    for (const estado of ["inactivo", "suspendido"]) {
      m.getTrabajador.mockResolvedValueOnce(trab({ estado }));
      expect((await portalTrabajadorService.invitar(input)).motivo).toBe("trabajador_inactivo");
    }
    m.getTrabajador.mockResolvedValueOnce(trab({ estado: "finiquitado" }));
    expect((await portalTrabajadorService.invitar(input)).ok).toBe(true);
  });

  it("crea una cuenta separada con claims de portal (nunca organizationId) y contraseña aleatoria desconocida", async () => {
    const r = await portalTrabajadorService.invitar(input);
    expect(r).toMatchObject({ ok: true, portalUid: "nuevo", correoEnviado: true });
    const crear = m.auth.createUser.mock.calls[0][0];
    expect(crear.email).toBe("ana@correo.cl");
    expect(crear.password).toMatch(/Aa1!$/);
    expect(crear.password.length).toBeGreaterThan(24);
    const claims = m.auth.setCustomUserClaims.mock.calls[0][1];
    expect(claims).toEqual({ portal: true, portalOrgId: "org1", trabajadorId: "t1", debeCambiarClave: false });
    expect(claims).not.toHaveProperty("organizationId");
  });

  it("el enlace va al portal (sin doble barra) y no se devuelve cuando el correo salió", async () => {
    const r = await portalTrabajadorService.invitar(input);
    expect(m.auth.generatePasswordResetLink).toHaveBeenCalledWith("ana@correo.cl", {
      url: "https://app.obrapro.cl/portal/login",
    });
    expect(r.linkActivacion).toBeUndefined();
    expect(m.email.mock.calls[0][0]).toMatchObject({ organizacionNombre: "Constructora Sur", trabajadorNombre: "Ana Pérez" });
  });

  it("si el correo falla devuelve el enlace a RRHH para entregarlo por otro medio", async () => {
    m.email.mockResolvedValue({ ok: false, error: "smtp caído" });
    const r = await portalTrabajadorService.invitar(input);
    expect(r).toMatchObject({ ok: true, correoEnviado: false, errorCorreo: "smtp caído", linkActivacion: "https://firebase/reset?oob=SECRETO" });
  });

  it("el enlace de activación nunca entra a la bitácora", async () => {
    await portalTrabajadorService.invitar({ ...input, ipCliente: "1.2.3.4" });
    const a = m.auditoria.mock.calls[0][0];
    expect(a).toMatchObject({ entidad: "portal_trabajador", accion: "habilitado", realizadoPor: "admin1", ipCliente: "1.2.3.4" });
    expect(JSON.stringify(a)).not.toContain("SECRETO");
    expect(m.vincular).toHaveBeenCalledWith("t1", expect.objectContaining({ portalUid: "nuevo", portalEmail: "ana@correo.cl" }));
  });

  it("un correo de staff del ERP no se pisa (lo expulsaría de su organización)", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "s1", customClaims: { organizationId: "org1" } });
    expect((await portalTrabajadorService.invitar(input)).motivo).toBe("email_pertenece_a_staff");
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
    expect(m.auth.updateUser).not.toHaveBeenCalled();
  });

  it("un correo que ya es el portal de otro trabajador no se reasigna", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "u9", customClaims: { portal: true, trabajadorId: "otro" } });
    expect((await portalTrabajadorService.invitar(input)).motivo).toBe("email_de_otro_trabajador");
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("M-3: un correo que existe en Auth SIN claims de portal (usuario ajeno) no se rehabilita ni se le pisan los claims", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "x1", disabled: true, customClaims: {} });
    const r = await portalTrabajadorService.invitar(input);
    expect(r).toEqual({ ok: false, motivo: "email_cuenta_ajena" });
    expect(m.auth.updateUser).not.toHaveBeenCalled();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
    expect(m.auth.generatePasswordResetLink).not.toHaveBeenCalled();
    expect(m.vincular).not.toHaveBeenCalled();
  });

  it("M-3: el portal de OTRA organización (aunque sea el mismo id de trabajador) tampoco se reutiliza", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "x2", customClaims: { portal: true, portalOrgId: "orgX", trabajadorId: "t1" } });
    const r = await portalTrabajadorService.invitar(input);
    expect(r.motivo).toBe("email_cuenta_ajena");
    expect(r.linkActivacion).toBeUndefined();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("M-1: no habilita si el RUT ya tiene una cuenta de portal válida en OTRA organización", async () => {
    m.cuentasPorRut.mockResolvedValue([{ uid: "uB", emailCuenta: "b@x.cl", ficha: { id: "tB", organizationId: "orgB" } }]);
    const r = await portalTrabajadorService.invitar(input);
    expect(r).toEqual({ ok: false, motivo: "rut_con_cuenta_en_otra_organizacion" });
    expect(m.auth.createUser).not.toHaveBeenCalled();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
    expect(m.vincular).not.toHaveBeenCalled();
  });

  it("M-1: una cuenta válida de la MISMA organización no bloquea (re-invitar)", async () => {
    m.cuentasPorRut.mockResolvedValue([{ uid: "u1", emailCuenta: "a@x.cl", ficha: { id: "t1", organizationId: "org1" } }]);
    expect((await portalTrabajadorService.invitar(input)).ok).toBe(true);
  });

  it("re-invitar es idempotente: reutiliza la cuenta, la rehabilita y deja 'reinvitado' en la bitácora", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "u1", customClaims: { portal: true, portalOrgId: "org1", trabajadorId: "t1" } });
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "u1" }));
    const r = await portalTrabajadorService.invitar(input);
    expect(m.auth.createUser).not.toHaveBeenCalled();
    expect(m.auth.updateUser).toHaveBeenCalledWith("u1", expect.objectContaining({ disabled: false }));
    expect(m.auth.updateUser).not.toHaveBeenCalledWith("u1", { disabled: true });
    expect(r.portalUid).toBe("u1");
    expect(m.auditoria.mock.calls[0][0].accion).toBe("reinvitado");
  });

  it("cierra la cuenta de portal anterior (la creada por RUT) y lo deja en la bitácora", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "vieja" }));
    await portalTrabajadorService.invitar(input);
    expect(m.auth.updateUser).toHaveBeenCalledWith("vieja", { disabled: true });
    expect(m.auth.revokeRefreshTokens).toHaveBeenCalledWith("vieja");
    expect(m.auditoria.mock.calls[0][0].valorNuevo.cuentaAnteriorCerrada).toBe(true);
    // se cerró ANTES de publicar la nueva vinculación
    expect(m.auth.updateUser.mock.invocationCallOrder[0]).toBeLessThan(m.vincular.mock.invocationCallOrder[0]);
  });

  it("si la cuenta anterior no se puede cerrar, la operación falla y no publica la nueva vinculación", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "vieja" }));
    m.auth.updateUser.mockRejectedValue(Object.assign(new Error("boom"), { code: "auth/internal-error" }));
    await expect(portalTrabajadorService.invitar(input)).rejects.toThrow("boom");
    expect(m.vincular).not.toHaveBeenCalled();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("si la cuenta anterior ya no existe en Firebase no hay nada que cerrar y sigue", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "fantasma" }));
    m.auth.updateUser.mockRejectedValue(noExiste());
    const r = await portalTrabajadorService.invitar(input);
    expect(r.ok).toBe(true);
    expect(m.auditoria.mock.calls[0][0].valorNuevo.cuentaAnteriorCerrada).toBe(false);
  });

  it("si solo falla revocar tokens de la cuenta anterior (ya deshabilitada) no frena la habilitación", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "vieja" }));
    m.auth.revokeRefreshTokens.mockRejectedValue(new Error("tokens"));
    const r = await portalTrabajadorService.invitar(input);
    expect(r.ok).toBe(true);
    expect(m.auditoria.mock.calls[0][0].valorNuevo.cuentaAnteriorCerrada).toBe(true);
  });

  it("un error inesperado al buscar el usuario se propaga (no se confunde con 'no existe')", async () => {
    m.auth.getUserByEmail.mockRejectedValue(Object.assign(new Error("red"), { code: "auth/network-request-failed" }));
    await expect(portalTrabajadorService.invitar(input)).rejects.toThrow("red");
    expect(m.auth.createUser).not.toHaveBeenCalled();
  });

  it("la cuenta vieja que es la misma que la nueva no se cierra", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "u1", customClaims: {} });
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "u1" }));
    await portalTrabajadorService.invitar(input);
    expect(m.auth.updateUser).not.toHaveBeenCalledWith("u1", { disabled: true });
    expect(m.auth.revokeRefreshTokens).not.toHaveBeenCalled();
  });
});

describe("habilitarPorRut", () => {
  it("rechaza trabajador inexistente, inactivo, sin RUT o con RUT de dígito verificador malo", async () => {
    m.getTrabajador.mockResolvedValueOnce(null);
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("trabajador_no_encontrado");
    m.getTrabajador.mockResolvedValueOnce(trab({ estado: "suspendido" }));
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("trabajador_inactivo");
    m.getTrabajador.mockResolvedValueOnce(trab({ rut: "" }));
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("trabajador_sin_rut");
    m.getTrabajador.mockResolvedValueOnce(trab({ rut: "12.345.678-9" }));
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("rut_invalido");
    expect(m.auth.createUser).not.toHaveBeenCalled();
  });

  it("crea la cuenta sintética con el RUT compacto (el mismo que resuelve el login) y exige cambiar la clave", async () => {
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r).toEqual({ ok: true, claveInicial: "Clave1234" });
    expect(m.auth.getUserByEmail).toHaveBeenCalledWith("123456785@portal.obrapro.cl");
    expect(m.auth.createUser.mock.calls[0][0]).toMatchObject({
      email: "123456785@portal.obrapro.cl",
      password: "Clave1234",
      emailVerified: true,
    });
    expect(m.auth.setCustomUserClaims.mock.calls[0][1]).toEqual({
      portal: true,
      portalOrgId: "org1",
      trabajadorId: "t1",
      debeCambiarClave: true,
    });
  });

  it("la clave inicial no sale en la bitácora", async () => {
    await portalTrabajadorService.habilitarPorRut(base);
    expect(JSON.stringify(m.auditoria.mock.calls[0][0])).not.toContain("Clave1234");
    expect(m.auditoria.mock.calls[0][0].accion).toBe("habilitado_rut");
  });

  it("RUT con K se normaliza a mayúscula en el identificador", async () => {
    m.getTrabajador.mockResolvedValue(trab({ rut: "6.000.000-k" }));
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r.ok).toBe(true);
    expect(m.auth.getUserByEmail).toHaveBeenCalledWith("6000000K@portal.obrapro.cl".toLowerCase());
  });

  it("si la cuenta ya existe restablece la clave y la rehabilita (puede venir revocada)", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "u1", customClaims: { portal: true, portalOrgId: "org1", trabajadorId: "t1" } });
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r.claveInicial).toBe("Clave1234");
    expect(m.auth.updateUser).toHaveBeenCalledWith("u1", expect.objectContaining({ password: "Clave1234", disabled: false }));
    expect(m.auth.createUser).not.toHaveBeenCalled();
    expect(m.auditoria.mock.calls[0][0].accion).toBe("clave_restablecida_rut");
  });

  it("M-1: no habilita por RUT si ese RUT ya tiene cuenta de portal válida en otra organización", async () => {
    m.cuentasPorRut.mockResolvedValue([{ uid: "uB", emailCuenta: "b@x.cl", ficha: { id: "tB", organizationId: "orgB" } }]);
    const r = await portalTrabajadorService.habilitarPorRut(base);
    expect(r).toEqual({ ok: false, motivo: "rut_con_cuenta_en_otra_organizacion" });
    expect(m.auth.createUser).not.toHaveBeenCalled();
    expect(m.auth.updateUser).not.toHaveBeenCalled();
  });

  it("M-3: una cuenta sintética sin claims de portal de este trabajador no se rehabilita", async () => {
    m.auth.getUserByEmail.mockResolvedValue({ uid: "x", customClaims: {} });
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("rut_duplicado");
    expect(m.auth.updateUser).not.toHaveBeenCalled();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("no pisa a un usuario del ERP ni a la cuenta de otro trabajador", async () => {
    m.auth.getUserByEmail.mockResolvedValueOnce({ uid: "s", customClaims: { organizationId: "org1" } });
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("email_pertenece_a_staff");
    m.auth.getUserByEmail.mockResolvedValueOnce({ uid: "x", customClaims: { trabajadorId: "otro" } });
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("rut_duplicado");
    expect(m.auth.updateUser).not.toHaveBeenCalled();
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("recontratado: con el acceso anterior revocado, la cuenta pasa a la ficha nueva de la misma empresa", async () => {
    const claims = { portal: true, portalOrgId: "org1", trabajadorId: "fichaVieja" };
    m.auth.getUserByEmail.mockResolvedValueOnce({ uid: "x", disabled: false, customClaims: claims });
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("rut_duplicado");
    m.auth.getUserByEmail.mockResolvedValueOnce({ uid: "x", disabled: true, customClaims: { ...claims, portalOrgId: "otra" } });
    expect((await portalTrabajadorService.habilitarPorRut(base)).motivo).toBe("rut_duplicado");
    expect(m.auth.setCustomUserClaims).not.toHaveBeenCalled();
    m.auth.getUserByEmail.mockResolvedValueOnce({ uid: "x", disabled: true, customClaims: claims });
    expect((await portalTrabajadorService.habilitarPorRut(base)).ok).toBe(true);
    expect(m.auth.setCustomUserClaims).toHaveBeenCalledWith("x", expect.objectContaining({ trabajadorId: "t1", portalOrgId: "org1", debeCambiarClave: true }));
  });

  it("cierra la cuenta de portal anterior (la creada con correo)", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "conCorreo" }));
    await portalTrabajadorService.habilitarPorRut(base);
    expect(m.auth.updateUser).toHaveBeenCalledWith("conCorreo", { disabled: true });
    expect(m.vincular).toHaveBeenCalledWith("t1", expect.objectContaining({ portalUid: "nuevo", portalEmail: "123456785@portal.obrapro.cl" }));
  });
});

describe("revocar", () => {
  it("trabajador inexistente → rechazo; sin cuenta de portal → ok sin tocar Firebase", async () => {
    m.getTrabajador.mockResolvedValueOnce(null);
    expect(await portalTrabajadorService.revocar(base)).toEqual({ ok: false, motivo: "trabajador_no_encontrado" });
    expect(await portalTrabajadorService.revocar(base)).toEqual({ ok: true });
    expect(m.auth.updateUser).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("deshabilita, revoca las sesiones abiertas, suelta el vínculo y deja registro con el uid anterior", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "u1" }));
    expect(await portalTrabajadorService.revocar({ ...base, ipCliente: "9.9.9.9" })).toEqual({ ok: true });
    expect(m.auth.updateUser).toHaveBeenCalledWith("u1", { disabled: true });
    expect(m.auth.revokeRefreshTokens).toHaveBeenCalledWith("u1");
    expect(m.desvincular).toHaveBeenCalledWith("t1", "org1");
    expect(m.auditoria.mock.calls[0][0]).toMatchObject({ accion: "revocado", valorAnterior: { portalUid: "u1" }, ipCliente: "9.9.9.9" });
  });

  it("si la cuenta ya no existe en Firebase el acceso ya estaba cortado: igual desvincula", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "u1" }));
    m.auth.updateUser.mockRejectedValue(noExiste());
    expect((await portalTrabajadorService.revocar(base)).ok).toBe(true);
    expect(m.desvincular).toHaveBeenCalled();
  });

  it("otro error de Firebase se propaga y NO desvincula (no decir 'revocado' si sigue activo)", async () => {
    m.getTrabajador.mockResolvedValue(trab({ portalUid: "u1" }));
    m.auth.updateUser.mockRejectedValue(Object.assign(new Error("caído"), { code: "auth/internal-error" }));
    await expect(portalTrabajadorService.revocar(base)).rejects.toThrow("caído");
    expect(m.desvincular).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
