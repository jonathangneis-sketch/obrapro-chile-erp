import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  acceso: vi.fn(),
  crear: vi.fn(),
  listar: vi.fn(),
  cambiar: vi.fn(),
}));

vi.mock("@/lib/auth/assertAccesoProyecto", () => ({
  assertAccesoProyecto: m.acceso,
}));
vi.mock("@/lib/repositories/TrazabilidadPreciosRepository", () => ({
  trazabilidadPreciosRepository: {
    crearAdicional: m.crear,
    obtenerAdicionales: m.listar,
    cambiarEstadoAdicional: m.cambiar,
  },
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: vi.fn(), adminDb: vi.fn() }));

import {
  cambiarEstadoAdicionalAction,
  crearAdicionalAction,
  obtenerAdicionalesAction,
} from "../trazabilidadPreciosActions";

const base = {
  numero: 1,
  descripcion: "Muro extra",
  montoNeto: 100000,
  fechaPactada: "2026-12-01",
};

describe("adicionales de obra: permisos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.acceso.mockResolvedValue({ uid: "u1", organizationId: "org1", rolAplicacion: "ADMIN" });
    m.crear.mockResolvedValue("a1");
    m.listar.mockResolvedValue([]);
  });

  it("exige una lista de roles al crear (CLIENTE/SUBCONTRATISTA quedan fuera)", async () => {
    await crearAdicionalAction("tok", "p1", { ...base, estado: "solicitado" });
    const roles = m.acceso.mock.calls[0][2] as string[];
    expect(roles).toContain("ADMIN");
    expect(roles).not.toContain("CLIENTE");
    expect(roles).not.toContain("SUBCONTRATISTA");
  });

  it("ignora estado y aprobadoPor enviados por el cliente", async () => {
    await crearAdicionalAction("tok", "p1", {
      ...base,
      estado: "aprobado",
      aprobadoPor: "yo-mismo",
    });
    const guardado = m.crear.mock.calls[0][2];
    expect(guardado.estado).toBe("solicitado");
    expect(guardado.aprobadoPor).toBeUndefined();
  });

  it("al listar también exige roles y excluye CLIENTE/SUBCONTRATISTA", async () => {
    await obtenerAdicionalesAction("tok", "p1");
    const roles = m.acceso.mock.calls[0][2] as string[];
    expect(roles).toContain("CONTADOR");
    expect(roles).not.toContain("CLIENTE");
    expect(roles).not.toContain("SUBCONTRATISTA");
  });

  it("si el guard rechaza, no escribe", async () => {
    m.acceso.mockRejectedValue(new Error("No autorizado"));
    const r = await crearAdicionalAction("tok", "p1", { ...base, estado: "solicitado" });
    expect(r.success).toBe(false);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("cambiar estado: rechaza un estado que no existe sin escribir", async () => {
    const r = await cambiarEstadoAdicionalAction("tok", "p1", "a1", "pagado" as never);
    expect(r.success).toBe(false);
    expect(m.cambiar).not.toHaveBeenCalled();
  });

  it("cambiar estado: JEFE_TERRENO no puede aprobar", async () => {
    m.acceso.mockResolvedValue({ uid: "u2", organizationId: "org1", rolAplicacion: "JEFE_TERRENO" });
    const r = await cambiarEstadoAdicionalAction("tok", "p1", "a1", "aprobado");
    expect(r.success).toBe(false);
    expect(m.cambiar).not.toHaveBeenCalled();
  });

  it("cambiar estado: a quien no aprueba se le pide al repositorio que no toque un aprobado", async () => {
    m.acceso.mockResolvedValue({ uid: "u2", organizationId: "org1", rolAplicacion: "JEFE_TERRENO" });
    await cambiarEstadoAdicionalAction("tok", "p1", "a1", "rechazado");
    expect(m.cambiar).toHaveBeenCalledWith("p1", "a1", "org1", "rechazado", undefined, { puedeCambiarAprobado: false });
  });

  it("cambiar estado: ADMIN sí puede cambiar un aprobado", async () => {
    await cambiarEstadoAdicionalAction("tok", "p1", "a1", "solicitado");
    expect(m.cambiar).toHaveBeenCalledWith("p1", "a1", "org1", "solicitado", undefined, { puedeCambiarAprobado: true });
  });
});
