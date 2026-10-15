/**
 * GET /api/portal/mis-datos (Acceso y Portabilidad, Ley 21.719) con sesión y
 * repositorio simulados. Verifica sesión, que se consulte con el orden correcto
 * de argumentos (organización, trabajador), fechas en cualquier forma y que no
 * salgan identificadores internos.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionPortal, repo } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  repo: {
    getTrabajador: vi.fn(),
    getOrganizacion: vi.fn(),
    listLiquidacionesPorTrabajador: vi.fn(),
    diasFeriadoUsados: vi.fn(),
  },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/mis-datos", { headers: { Authorization: "Bearer t" } }));

const FICHA = {
  id: "trab1",
  organizationId: "orgA",
  portalUid: "uid-interno",
  creadoPor: "admin-1",
  rut: "12.345.678-5",
  nombres: "Ana",
  apellidos: "Soto",
  cargoId: "CAPATAZ",
  fechaNacimiento: { toDate: () => new Date(Date.UTC(1990, 4, 17)) },
  fechaIngreso: "2024-03-04",
  fechaTermino: { _seconds: 1, _nanoseconds: 0 }, // 1970: fecha rara pero válida
  vencimientoVisa: "basura",
  afp: "capital",
  asignacionFamiliar: { tramo: "B", numeroCargas: 2 },
  acreditaciones: [{}, {}],
};

function campo(cuerpo: { categorias: { categoria: string; campos: { campo: string; valor: unknown }[] }[] }, categoria: string, nombre: string) {
  return cuerpo.categorias.find((c) => c.categoria === categoria)?.campos.find((c) => c.campo === nombre)?.valor;
}

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  repo.getTrabajador.mockResolvedValue(FICHA);
  repo.getOrganizacion.mockResolvedValue({ id: "orgA", nombre: "Constructora Alfa", rut: "76.111.222-3" });
  repo.listLiquidacionesPorTrabajador.mockResolvedValue([{}, {}, {}]);
  repo.diasFeriadoUsados.mockResolvedValue(7);
});

describe("GET /api/portal/mis-datos", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(repo.getTrabajador).not.toHaveBeenCalled();
  });

  it("consulta liquidaciones con (organizationId, trabajadorId) en ese orden y cuenta las del trabajador", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(repo.listLiquidacionesPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect(repo.diasFeriadoUsados).toHaveBeenCalledWith("trab1", "orgA");
    const cuerpo = await r.json();
    expect(cuerpo.registrosAsociados).toEqual({ liquidacionesEmitidas: 3, diasFeriadoUsados: 7 });
  });

  it("no expone identificadores internos", async () => {
    const texto = JSON.stringify(await (await get()).json());
    expect(texto).not.toContain("uid-interno");
    expect(texto).not.toContain("admin-1");
    expect(texto).not.toContain("orgA");
  });

  it("entrega las fechas como yyyy-mm-dd venga la forma que venga, y null si no se entiende", async () => {
    const cuerpo = await (await get()).json();
    expect(campo(cuerpo, "identificacion", "Fecha de nacimiento")).toBe("1990-05-17");
    expect(campo(cuerpo, "contractual", "Fecha de ingreso")).toBe("2024-03-04");
    expect(campo(cuerpo, "contractual", "Vencimiento de visa")).toBeNull();
  });

  it("muestra las cargas familiares (antes salían siempre vacías)", async () => {
    const cuerpo = await (await get()).json();
    expect(campo(cuerpo, "remuneracional", "Cargas familiares (asignación familiar)")).toBe(2);
    expect(campo(cuerpo, "remuneracional", "Tramo de asignación familiar")).toBe("B");
  });

  it("informa también los campos vacíos como null", async () => {
    const cuerpo = await (await get()).json();
    expect(campo(cuerpo, "contacto", "Correo personal")).toBeNull();
    expect(cuerpo.categorias.every((c: { campos: unknown[]; conDato: number }) => c.conDato <= c.campos.length)).toBe(true);
  });

  it("404 si no hay ficha y 500 legible si falla", async () => {
    repo.getTrabajador.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getTrabajador.mockRejectedValue(new Error("boom"));
    expect((await get()).status).toBe(500);
  });
});
