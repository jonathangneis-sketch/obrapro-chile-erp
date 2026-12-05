import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verificarSesionStaff, verificarSesionPortal, dbMock, leerPdfTolerante } = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  verificarSesionPortal: vi.fn(),
  dbMock: {
    collection: vi.fn(),
  },
  leerPdfTolerante: vi.fn(),
}));

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff,
  verificarSesionPortal,
  ROLES_NOMINA: ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"],
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => dbMock,
}));

vi.mock("@/lib/services/pdf/storageTolerante", () => ({
  leerPdfTolerante,
}));

vi.mock("@/lib/services/pdf/comprobanteFeriadoPdfService", () => ({
  generarYSubirComprobanteFeriado: vi.fn().mockResolvedValue({
    buffer: Buffer.from("%PDF-1.7 feriado"),
    storagePath: "dummy.pdf",
  }),
}));

import { GET } from "../route";

const SOLICITUD_DATA = {
  organizationId: "orgA",
  trabajadorId: "trab1",
  estado: "Aprobado",
  comprobantePath: "organizaciones/orgA/comprobantes_feriado/sol1.pdf",
  dias: 5,
};

function mockDoc(data: Record<string, unknown> | null) {
  const getFn = vi.fn().mockResolvedValue({
    exists: data !== null,
    data: () => data,
  });
  dbMock.collection.mockReturnValue({
    doc: vi.fn().mockReturnValue({ get: getFn }),
  });
}

const req = (id = "sol1") =>
  new NextRequest(`http://localhost/api/rrhh/vacaciones/${id}/comprobante`, {
    headers: { Authorization: "Bearer token" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockDoc(SOLICITUD_DATA);
  leerPdfTolerante.mockResolvedValue(Buffer.from("%PDF-1.7 feriado"));
});

describe("GET /api/rrhh/vacaciones/[id]/comprobante — Seguridad y aislamiento", () => {
  it("responde 401 si no hay sesión válida ni de staff ni de portal", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 401, error: "No autenticado" });
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "No autenticado" });

    const res = await GET(req(), { params: Promise.resolve({ id: "sol1" }) });
    expect(res.status).toBe(401);
  });

  it("permite 200 a staff de la misma organización (RRHH)", async () => {
    verificarSesionStaff.mockResolvedValue({
      ok: true,
      sesion: { uid: "admin1", organizationId: "orgA", role: "owner", rolAplicacion: "RRHH" },
    });

    const res = await GET(req(), { params: Promise.resolve({ id: "sol1" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
  });

  it("permite 200 al trabajador dueño de la solicitud desde el portal", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 403, error: "No es staff" });
    verificarSesionPortal.mockResolvedValue({
      ok: true,
      sesion: { uid: "userTrab1", organizationId: "orgA", trabajadorId: "trab1" },
    });

    const res = await GET(req(), { params: Promise.resolve({ id: "sol1" }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
  });

  it("RECHAZA con 404 a otro trabajador de la misma organización (anti-fuga de datos)", async () => {
    verificarSesionStaff.mockResolvedValue({ ok: false, status: 403, error: "No es staff" });
    verificarSesionPortal.mockResolvedValue({
      ok: true,
      sesion: { uid: "userTrab2", organizationId: "orgA", trabajadorId: "trab2" },
    });

    const res = await GET(req(), { params: Promise.resolve({ id: "sol1" }) });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("Solicitud no encontrada.");
  });

  it("RECHAZA con 404 si la solicitud pertenece a otra organización", async () => {
    verificarSesionStaff.mockResolvedValue({
      ok: true,
      sesion: { uid: "admin2", organizationId: "orgB", role: "owner", rolAplicacion: "RRHH" },
    });

    const res = await GET(req(), { params: Promise.resolve({ id: "sol1" }) });
    expect(res.status).toBe(404);
  });
});

