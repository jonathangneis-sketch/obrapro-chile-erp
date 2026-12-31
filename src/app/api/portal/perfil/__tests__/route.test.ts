/**
 * /api/portal/perfil (GET, PATCH) con sesión y repositorio simulados.
 * Verifica: sesión obligatoria, solo datos propios (ids de la sesión), fechas en
 * cualquier forma, que no salga el hash del PIN y que el PATCH solo escriba lo
 * que el trabajador puede cambiar.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: { getTrabajador: vi.fn(), getOrganizacionCompleta: vi.fn(), actualizarTrabajador: vi.fn() },
}));

// Solo se consulta `pin_firmas` cuando la ficha ya no trae el hash.
const pinGuardado = vi.hoisted(() => ({ datos: undefined as Record<string, unknown> | undefined }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({ collection: () => ({ doc: () => ({ get: async () => ({ data: () => pinGuardado.datos }) }) }) }),
}));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { cargoLabel } from "@/lib/shared/trabajador";
import { GET, PATCH } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };

const get = () => GET(new NextRequest("http://localhost/api/portal/perfil", { headers: { Authorization: "Bearer t" } }));
const patch = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost/api/portal/perfil", {
      method: "PATCH",
      headers: { Authorization: "Bearer t", "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const FICHA = {
  id: "trab1",
  organizationId: "orgA",
  nombres: "Ana",
  apellidos: "Soto",
  rut: "12.345.678-5",
  cargoId: "CAPATAZ",
  estado: "activo",
  tipoContrato: "indefinido",
  afp: "capital",
  prevision: "fonasa",
  mutual: "achs",
  sueldoBase: 800000,
  pinFirmaHash: "HASH-SECRETO",
  pinFirmaSalt: "SAL-SECRETA",
  portalUid: "uid-interno",
  fechaIngreso: { _seconds: Date.UTC(2024, 2, 4, 15) / 1000, _nanoseconds: 0 },
  fechaNacimiento: "1990-05-17",
  asignacionFamiliar: { tramo: "B", numeroCargas: 2 },
};

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getTrabajador.mockResolvedValue(FICHA);
  repo.getOrganizacionCompleta.mockResolvedValue({
    id: "orgA", nombre: "Constructora Alfa", razonSocial: "Constructora Alfa SpA", rut: "76.111.222-3",
    organismoLey16744: "museg", cajaCompensacion: "los_andes",
  });
  repo.actualizarTrabajador.mockResolvedValue(true);
});

describe("GET /api/portal/perfil", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    const r = await get();
    expect(r.status).toBe(401);
    expect(repo.getTrabajador).not.toHaveBeenCalled();
  });

  it("lee SOLO la ficha y la empresa de la sesión, y responde sin caché", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.getTrabajador).toHaveBeenCalledWith("trab1", "orgA");
    expect(repo.getOrganizacionCompleta).toHaveBeenCalledWith("orgA");
  });

  it("no filtra el hash del PIN ni identificadores internos; solo avisa si hay PIN", async () => {
    const cuerpo = await (await get()).json();
    const texto = JSON.stringify(cuerpo);
    expect(texto).not.toContain("HASH-SECRETO");
    expect(texto).not.toContain("SAL-SECRETA");
    expect(texto).not.toContain("uid-interno");
    expect(cuerpo.pinConfigurado).toBe(true);
  });

  it("reconoce el PIN ya trasladado a pin_firmas, solo si es de la misma organización", async () => {
    const { pinFirmaHash: _h, pinFirmaSalt: _s, ...sinHash } = FICHA;
    void _h;
    void _s;
    repo.getTrabajador.mockResolvedValue(sinHash);
    pinGuardado.datos = { organizationId: "orgA", hash: "h", salt: "s" };
    expect((await (await get()).json()).pinConfigurado).toBe(true);
    pinGuardado.datos = { organizationId: "orgB", hash: "h", salt: "s" };
    expect((await (await get()).json()).pinConfigurado).toBe(false);
    pinGuardado.datos = undefined;
    expect((await (await get()).json()).pinConfigurado).toBe(false);
  });

  it("avisa que hay que cambiar un PIN de 4 dígitos ya marcado", async () => {
    const { pinFirmaHash: _h, pinFirmaSalt: _s, ...sinHash } = FICHA;
    void _h;
    void _s;
    repo.getTrabajador.mockResolvedValue(sinHash);
    pinGuardado.datos = { organizationId: "orgA", hash: "h", salt: "s", debeCambiar: true };
    expect((await (await get()).json()).pinDebeCambiar).toBe(true);
    pinGuardado.datos = { organizationId: "orgA", hash: "h", salt: "s" };
    expect((await (await get()).json()).pinDebeCambiar).toBe(false);
    pinGuardado.datos = undefined;
  });

  it("entrega fechas ISO válidas aunque vengan como Timestamp serializado o texto", async () => {
    const { trabajador } = await (await get()).json();
    expect(trabajador.fechaIngreso).toBe("2024-03-04T15:00:00.000Z");
    expect(new Date(trabajador.fechaNacimiento).getUTCFullYear()).toBe(1990);
  });

  it("una fecha ilegible sale null y no rompe la respuesta", async () => {
    repo.getTrabajador.mockResolvedValue({ ...FICHA, fechaIngreso: "no-es-fecha", fechaNacimiento: { raro: true } });
    const r = await get();
    expect(r.status).toBe(200);
    const { trabajador } = await r.json();
    expect(trabajador.fechaIngreso).toBeNull();
    expect(trabajador.fechaNacimiento).toBeNull();
  });

  it("muestra el cargo legible, las cargas y el organismo y la caja de la EMPRESA", async () => {
    const { trabajador, empresa } = await (await get()).json();
    expect(trabajador.cargo).toBe(cargoLabel("CAPATAZ"));
    expect(trabajador.cargasFamiliares).toBe(2);
    expect(empresa.nombre).toBe("Constructora Alfa SpA");
    expect(empresa.organismo).toEqual({ clave: "museg", nombre: "Mutual de Seguridad" });
    expect(empresa.cajaCompensacion).toBe("Caja Los Andes");
  });

  it("sin organismo ni caja en la empresa no inventa ninguno", async () => {
    repo.getOrganizacionCompleta.mockResolvedValue({ id: "orgA", nombre: "Alfa", rut: "1-9" });
    const { empresa } = await (await get()).json();
    expect(empresa.organismo).toBeNull();
    expect(empresa.cajaCompensacion).toBeNull();
  });

  it("404 si la ficha no existe o es de otra empresa", async () => {
    repo.getTrabajador.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
  });

  it("500 legible si el repositorio falla", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getTrabajador.mockRejectedValue(new Error("boom"));
    const r = await get();
    expect(r.status).toBe(500);
    expect((await r.json()).error).toMatch(/perfil/i);
  });
});

describe("PATCH /api/portal/perfil", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    const r = await patch({ comuna: "Maipú" });
    expect(r.status).toBe(401);
    expect(repo.actualizarTrabajador).not.toHaveBeenCalled();
  });

  it("escribe solo los campos permitidos y con los ids de la sesión, nunca los del cuerpo", async () => {
    const r = await patch({
      comuna: "Maipú",
      sueldoBase: 9_999_999,
      afp: "otra",
      organizationId: "orgB",
      trabajadorId: "trab2",
      id: "trab2",
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.actualizarTrabajador).toHaveBeenCalledTimes(1);
    expect(repo.actualizarTrabajador).toHaveBeenCalledWith("trab1", "orgA", { comuna: "Maipú" });
  });

  it("400 si no hay nada que el trabajador pueda cambiar", async () => {
    const r = await patch({ sueldoBase: 1 });
    expect(r.status).toBe(400);
    expect(repo.actualizarTrabajador).not.toHaveBeenCalled();
  });

  it("400 con un cuerpo que no es JSON", async () => {
    const r = await patch("esto no es json");
    expect(r.status).toBe(400);
  });

  it("400 con mensaje claro si el correo no es válido", async () => {
    const r = await patch({ emailPersonal: "sin-arroba" });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/correo/i);
    expect(repo.actualizarTrabajador).not.toHaveBeenCalled();
  });

  it("404 si la ficha no es de su empresa", async () => {
    repo.actualizarTrabajador.mockResolvedValue(false);
    expect((await patch({ comuna: "Maipú" })).status).toBe(404);
  });
});
