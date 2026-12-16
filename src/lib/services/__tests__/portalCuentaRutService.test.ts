/**
 * SEC-01: la ficha encontrada por RUT NO prueba nada (la puede escribir
 * cualquier RR.HH. de cualquier empresa). Solo vale si la cuenta de Firebase
 * Auth, con claims puestos por el servidor, la reconoce.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  getUserByEmail: vi.fn(),
  getTrabajador: vi.fn(),
  buscarFichasPorRut: vi.fn(),
  avisarFalla: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({ getUser: m.getUser, getUserByEmail: m.getUserByEmail }) }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    buscarFichasPorRut: m.buscarFichasPorRut,
    getTrabajador: m.getTrabajador,
  },
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.avisarFalla }));

import { cuentasValidasPorRut, resolverCuentaPortalPorRut } from "../portalCuentaRutService";

const RUT = "12345678-5";
const SINT = "123456785@portal.obrapro.cl";

const fichaReal = {
  id: "t-real",
  organizationId: "orgA",
  rut: "12.345.678-5",
  nombres: "Ana",
  portalUid: "uid-real",
  portalEmail: SINT,
  emailPersonal: "ana@correo.cl",
};
// Ficha inventada por otra empresa: copia el RUT y el uid de la cuenta real.
const fichaFalsa = {
  id: "0",
  organizationId: "orgB",
  rut: "12.345.678-5",
  nombres: "Falso",
  portalUid: "uid-real",
  portalEmail: SINT,
  emailPersonal: "atacante@malo.cl",
};

const usuarioReal = {
  uid: "uid-real",
  email: SINT,
  disabled: false,
  customClaims: { portal: true, portalOrgId: "orgA", trabajadorId: "t-real" },
};

beforeEach(() => {
  vi.clearAllMocks();
  // Por defecto no existe cuenta sintética para el RUT.
  m.getUserByEmail.mockRejectedValue(
    Object.assign(new Error("no user"), { code: "auth/user-not-found" }),
  );
  m.getTrabajador.mockResolvedValue(null);
  m.avisarFalla.mockResolvedValue({ alertaNueva: true, correoEnviado: false });
  m.getUser.mockImplementation(async (uid: string) => {
    if (uid === "uid-real") return usuarioReal;
    throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
  });
});

describe("resolverCuentaPortalPorRut", () => {
  it("una sola ficha con cuenta coherente: la resuelve y devuelve el correo de Auth", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    const r = await resolverCuentaPortalPorRut(RUT);
    expect(r).toMatchObject({ estado: "ok", uid: "uid-real", emailCuenta: SINT });
    expect(r.estado === "ok" && r.ficha.id).toBe("t-real");
  });

  it("ataque: ficha falsa de otra org con el mismo RUT y portalUid, listada primero, NO gana", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaFalsa, fichaReal]);
    const r = await resolverCuentaPortalPorRut(RUT);
    expect(r.estado).toBe("ok");
    expect(r.estado === "ok" && r.ficha.id).toBe("t-real");
    expect(r.estado === "ok" && r.ficha.emailPersonal).toBe("ana@correo.cl");
    expect(m.avisarFalla).not.toHaveBeenCalled();
  });

  it("ataque: solo existe la ficha falsa (portalUid inventado) -> sin cuenta", async () => {
    m.buscarFichasPorRut.mockResolvedValue([{ ...fichaFalsa, portalUid: "uid-inventado" }]);
    expect(await resolverCuentaPortalPorRut(RUT)).toEqual({ estado: "sin_cuenta" });
  });

  it("ataque: solo la ficha falsa apuntando al uid real (claims de otra org) -> sin cuenta", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaFalsa]);
    expect(await resolverCuentaPortalPorRut(RUT)).toEqual({ estado: "sin_cuenta" });
  });

  it("rechaza la cuenta si el claim trabajadorId no es el de la ficha", async () => {
    m.buscarFichasPorRut.mockResolvedValue([{ ...fichaReal, id: "otro" }]);
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("sin_cuenta");
  });

  it("rechaza cuentas deshabilitadas o sin claim portal", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    m.getUser.mockResolvedValueOnce({ ...usuarioReal, disabled: true });
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("sin_cuenta");
    m.getUser.mockResolvedValueOnce({ ...usuarioReal, customClaims: { organizationId: "orgA" } });
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("sin_cuenta");
  });

  it("una cuenta sintética de OTRO RUT no sirve para este RUT", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    m.getUser.mockResolvedValueOnce({ ...usuarioReal, email: "999999999@portal.obrapro.cl" });
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("sin_cuenta");
  });

  it("cuenta por invitación (correo real): devuelve ese correo", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    m.getUser.mockResolvedValueOnce({ ...usuarioReal, email: "ana.portal@correo.cl" });
    const r = await resolverCuentaPortalPorRut(RUT);
    expect(r).toMatchObject({ estado: "ok", emailCuenta: "ana.portal@correo.cl" });
  });

  it("ambigüedad real (dos cuentas válidas en dos orgs): no decide y avisa con gravedad aviso, sin RUT", async () => {
    m.buscarFichasPorRut.mockResolvedValue([
      { ...fichaReal, id: "x1", organizationId: "orgA", portalUid: "uid-a" },
      { ...fichaReal, id: "x2", organizationId: "orgB", portalUid: "uid-b" },
    ]);
    m.getUser.mockImplementation(async (uid: string) => ({
      uid,
      email: uid === "uid-a" ? "a@correo.cl" : "b@correo.cl",
      disabled: false,
      customClaims: {
        portal: true,
        portalOrgId: uid === "uid-a" ? "orgA" : "orgB",
        trabajadorId: uid === "uid-a" ? "x1" : "x2",
      },
    }));
    const r = await resolverCuentaPortalPorRut(RUT);
    expect(r).toEqual({ estado: "ambiguo", cantidad: 2 });
    expect(m.avisarFalla).toHaveBeenCalledTimes(1);
    const falla = m.avisarFalla.mock.calls[0][0];
    expect(falla.gravedad).toBe("aviso");
    expect(JSON.stringify(falla)).not.toContain("12345678");
    expect(JSON.stringify(falla)).not.toContain("12.345.678");
  });

  it("sin fichas: sin cuenta", async () => {
    m.buscarFichasPorRut.mockResolvedValue([]);
    expect(await resolverCuentaPortalPorRut(RUT)).toEqual({ estado: "sin_cuenta" });
  });

  it("un error inesperado de Auth se propaga (la ruta lo trata de forma genérica)", async () => {
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    m.getUser.mockRejectedValueOnce(new Error("red caída"));
    await expect(resolverCuentaPortalPorRut(RUT)).rejects.toThrow("red caída");
  });

  it("M-2: resuelve directo por la cuenta sintética aunque haya cientos de fichas de relleno con ese RUT", async () => {
    const relleno = Array.from({ length: 300 }, (_, i) => ({
      id: `relleno-${i}`,
      organizationId: "orgB",
      rut: "12.345.678-5",
    }));
    // La búsqueda por RUT NO trae la ficha real (quedó fuera del lote)…
    m.buscarFichasPorRut.mockResolvedValue(relleno);
    // …pero la cuenta sintética de Auth la señala y la ficha la reconoce.
    m.getUserByEmail.mockResolvedValue(usuarioReal);
    m.getTrabajador.mockResolvedValue(fichaReal);
    const r = await resolverCuentaPortalPorRut(RUT);
    expect(r.estado).toBe("ok");
    expect(r.estado === "ok" && r.ficha.id).toBe("t-real");
    expect(m.getUserByEmail).toHaveBeenCalledWith(SINT);
    expect(m.getTrabajador).toHaveBeenCalledWith("t-real", "orgA");
    // Las fichas de relleno no tienen portalUid: no se consulta Auth por ellas.
    expect(m.getUser).not.toHaveBeenCalled();
  });

  it("M-2: la cuenta sintética y su ficha no se cuentan dos veces", async () => {
    m.getUserByEmail.mockResolvedValue(usuarioReal);
    m.getTrabajador.mockResolvedValue(fichaReal);
    m.buscarFichasPorRut.mockResolvedValue([fichaReal]);
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("ok");
  });

  it("M-2: una cuenta sintética cuya ficha no la reconoce (portalUid distinto) no vale", async () => {
    m.getUserByEmail.mockResolvedValue(usuarioReal);
    m.getTrabajador.mockResolvedValue({ ...fichaReal, portalUid: "otro-uid" });
    m.buscarFichasPorRut.mockResolvedValue([]);
    expect((await resolverCuentaPortalPorRut(RUT)).estado).toBe("sin_cuenta");
  });

  it("cuentasValidasPorRut devuelve todas las válidas (para que el alta detecte RUT ocupados)", async () => {
    m.getUserByEmail.mockResolvedValue(usuarioReal);
    m.getTrabajador.mockResolvedValue(fichaReal);
    m.buscarFichasPorRut.mockResolvedValue([]);
    const todas = await cuentasValidasPorRut(RUT);
    expect(todas).toHaveLength(1);
    expect(todas[0].ficha.organizationId).toBe("orgA");
  });
});
