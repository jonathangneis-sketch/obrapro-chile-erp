import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  modulo: vi.fn(),
  leer: vi.fn(),
  actualizar: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: () => m.leer(`${col}/${id}`),
        update: (datos: unknown) => m.actualizar(`${col}/${id}`, datos),
      }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));
// Sesión de staff REAL con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ getClientIp: () => "1.2.3.4" }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { PATCH } from "../route";

type Datos = Record<string, unknown>;
let denuncia: Datos | undefined;

const llamar = (cuerpo: unknown = { estado: "en_investigacion" }, id = "d1", auth: string | null = "Bearer t") =>
  PATCH(
    new NextRequest(`http://localhost/api/rrhh/ley-karin/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

const tokenStaff = (rolAplicacion = "RRHH") => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion,
  email_verified: true,
  firebase: { sign_in_provider: "password" },
});

const sinCambios = () => {
  expect(m.actualizar).not.toHaveBeenCalled();
  expect(m.auditoria).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  denuncia = {
    organizacionId: "org1",
    estado: "ingresada",
    descripcion: "Relato confidencial del denunciante",
    denuncianteNombre: "Ana Pérez",
  };
  m.token.mockResolvedValue(tokenStaff());
  m.modulo.mockResolvedValue({ ok: true });
  m.leer.mockImplementation(async () => ({ exists: denuncia !== undefined, data: () => denuncia }));
  m.actualizar.mockResolvedValue(undefined);
  m.auditoria.mockResolvedValue(undefined);
});

describe("PATCH /api/rrhh/ley-karin/[id]", () => {
  it("sin token: 401", async () => {
    expect((await llamar(undefined, "d1", null)).status).toBe(401);
    sinCambios();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await llamar()).status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("solo SUPER_ADMIN, ADMIN y RRHH instruyen: CONTADOR o JEFE_TERRENO → 403", async () => {
    for (const rol of ["CONTADOR", "JEFE_TERRENO"]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(403);
    }
    expect(m.leer).not.toHaveBeenCalled();
    sinCambios();
  });

  it("módulo RRHH fuera del plan: 402", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(402);
    sinCambios();
  });

  it("estado inválido: 400", async () => {
    expect((await llamar({ estado: "archivada" })).status).toBe(400);
    expect((await llamar({})).status).toBe(400);
    sinCambios();
  });

  // Corregido en la Parte 32: antes respondía 500.
  it("body que no es JSON: 400", async () => {
    const res = await llamar("{no-json");
    expect(res.status).toBe(400);
  });

  it("denuncia de otra organización: 404 idéntico al inexistente, sin tocarla", async () => {
    denuncia = { organizacionId: "org2", estado: "ingresada" };
    const resAjena = await llamar();
    denuncia = undefined;
    const resInexistente = await llamar();
    expect(resAjena.status).toBe(404);
    expect(resInexistente.status).toBe(404);
    expect(await resAjena.json()).toEqual(await resInexistente.json());
    sinCambios();
  });

  it("acepta denuncias legadas con el campo organizationId (en inglés)", async () => {
    denuncia = { organizationId: "org1", estado: "ingresada" };
    expect((await llamar()).status).toBe(200);
  });

  it("denuncia ya resuelta: 409", async () => {
    denuncia = { ...denuncia, estado: "resuelta" };
    expect((await llamar({ estado: "en_investigacion" })).status).toBe(409);
    sinCambios();
  });

  it("medidas de resguardo sin describirlas: 400; si ya estaban registradas, pasa", async () => {
    expect((await llamar({ estado: "medidas_resguardo", medidasResguardo: "   " })).status).toBe(400);
    sinCambios();
    denuncia = { ...denuncia, medidasResguardo: "Separación de turnos" };
    expect((await llamar({ estado: "medidas_resguardo" })).status).toBe(200);
  });

  it("actualiza estado y estado público; la organización no se puede reescribir desde el body", async () => {
    const res = await llamar({ estado: "en_investigacion", organizacionId: "org2", organizationId: "org2" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, estado: "en_investigacion" });
    expect(m.leer).toHaveBeenCalledWith("denuncias_karin/d1");
    expect(m.actualizar).toHaveBeenCalledWith("denuncias_karin/d1", {
      estado: "en_investigacion",
      estadoPublico: "en_investigacion",
      actualizadoPor: "u1",
      actualizadoEn: "SERVER_TS",
    });
  });

  it("resolver: fija fecha y resolución; textos recortados a 4000 caracteres", async () => {
    const largo = "x".repeat(5000);
    await llamar({ estado: "resuelta", resolucion: `  ${largo}  `, medidasResguardo: largo });
    const datos = m.actualizar.mock.calls[0][1] as Datos;
    expect(datos.estado).toBe("resuelta");
    expect(datos.estadoPublico).toBe("resuelta");
    expect(datos.fechaResolucion).toBe("SERVER_TS");
    expect((datos.resolucion as string).length).toBe(4000);
    expect((datos.medidasResguardo as string).length).toBe(4000);
  });

  it("la resolución solo se guarda al resolver", async () => {
    await llamar({ estado: "en_investigacion", resolucion: "adelantada" });
    const datos = m.actualizar.mock.calls[0][1] as Datos;
    expect(datos.resolucion).toBeUndefined();
    expect(datos.fechaResolucion).toBeUndefined();
  });

  it("auditoría: solo el cambio de estado, sin contenido de la denuncia", async () => {
    await llamar({ estado: "medidas_resguardo", medidasResguardo: "Separación de turnos" });
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "denuncia_karin",
        entidadId: "d1",
        accion: "estado_actualizado",
        realizadoPor: "u1",
        rolUsuario: "RRHH",
        valorAnterior: { estado: "ingresada" },
        valorNuevo: { estado: "medidas_resguardo" },
        ipCliente: "1.2.3.4",
      }),
    );
    const registro = JSON.stringify(m.auditoria.mock.calls[0][0]);
    expect(registro).not.toContain("Relato confidencial");
    expect(registro).not.toContain("Ana Pérez");
    expect(registro).not.toContain("Separación de turnos");
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
