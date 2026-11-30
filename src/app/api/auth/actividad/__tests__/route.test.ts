import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Timestamp } from "firebase-admin/firestore";

// Solo se simulan los bordes: Firebase Admin (verificación de token y Firestore).
// La verificación de sesión (`verificarSesionStaff`) y el repositorio corren de verdad.
const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  consulta: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => ({
    collection: (ruta: string) => {
      const filtros: unknown[][] = [];
      let limite: number | null = null;
      const q = {
        where: (...a: unknown[]) => {
          filtros.push(a);
          return q;
        },
        limit: (n: number) => {
          limite = n;
          return q;
        },
        get: () => m.consulta(ruta, filtros, limite),
      };
      return q;
    },
  }),
}));

import { GET } from "../route";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";

type Claims = Record<string, unknown>;
const claimsOk: Claims = {
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion: "JEFE_TERRENO",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
};

const llamar = (opts: { auth?: string | null; query?: string } = {}) => {
  const headers = new Headers();
  const auth = opts.auth === undefined ? "Bearer tok" : opts.auth;
  if (auth !== null) headers.set("authorization", auth);
  return GET(new NextRequest(`http://localhost/api/auth/actividad${opts.query ?? ""}`, { headers }));
};

const doc = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });
const ts = (iso: string) => Timestamp.fromDate(new Date(iso));

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.verificar.mockResolvedValue(claimsOk);
  m.consulta.mockResolvedValue({ docs: [] });
});

describe("GET /api/auth/actividad", () => {
  it("sin cabecera Authorization: 401 y no se consulta la bitácora", async () => {
    const res = await llamar({ auth: null });
    expect(res.status).toBe(401);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("token inválido: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/argument-error detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("sesión revocada: 401 (la revocación se comprueba)", async () => {
    m.verificar.mockImplementation(async (_t: string, revocado?: boolean) => {
      if (revocado) throw new Error("auth/id-token-revoked");
      return claimsOk;
    });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.verificar).toHaveBeenCalledWith("tok", true);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("cuenta del Portal del Trabajador: 403", async () => {
    m.verificar.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("correo sin verificar: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, email_verified: false });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("sin organización activa en el token: 403 (no se consulta ninguna bitácora)", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: undefined });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("organización y uid salen del token, nunca de la URL", async () => {
    const res = await llamar({ query: "?organizationId=org2&orgId=org2&uid=u9&actor=u9" });
    expect(res.status).toBe(200);
    expect(m.consulta).toHaveBeenCalledTimes(1);
    const [ruta, filtros, limite] = m.consulta.mock.calls[0];
    expect(ruta).toBe("organizaciones/org1/audit_log");
    expect(filtros).toEqual([["realizadoPor", "==", "u1"]]);
    expect(limite).toBe(300);
  });

  it("un usuario de otra organización consulta SU bitácora, no la de org1", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, uid: "u7", organizationId: "org7" });
    await llamar();
    const [ruta, filtros] = m.consulta.mock.calls[0];
    expect(ruta).toBe("organizaciones/org7/audit_log");
    expect(filtros).toEqual([["realizadoPor", "==", "u7"]]);
  });

  it("devuelve solo id, acción, entidad, entidadId y fecha ISO (sin motivo, IP ni valores)", async () => {
    m.consulta.mockResolvedValue({
      docs: [
        doc("a1", {
          entidad: "proyecto",
          entidadId: "p1",
          accion: "crear",
          realizadoPor: "u1",
          motivo: "motivo-privado",
          ipCliente: "200.1.2.3",
          valorNuevo: { sueldo: 999 },
          timestamp: ts("2026-11-20T10:00:00.000Z"),
        }),
      ],
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      actividades: [
        { id: "a1", accion: "crear", entidad: "proyecto", entidadId: "p1", fecha: "2026-11-20T10:00:00.000Z" },
      ],
    });
    const texto = JSON.stringify(body);
    expect(texto).not.toContain("motivo-privado");
    expect(texto).not.toContain("200.1.2.3");
    expect(texto).not.toContain("999");
  });

  it("ordena de más reciente a más antigua y deja sin fecha al final (fecha null)", async () => {
    m.consulta.mockResolvedValue({
      docs: [
        doc("sin-fecha", { accion: "x", entidad: "e", entidadId: "1", timestamp: null }),
        doc("vieja", { accion: "x", entidad: "e", entidadId: "2", timestamp: ts("2026-01-01T00:00:00.000Z") }),
        doc("nueva", { accion: "x", entidad: "e", entidadId: "3", timestamp: ts("2026-06-01T00:00:00.000Z") }),
      ],
    });
    const body = await (await llamar()).json();
    expect(body.actividades.map((a: { id: string }) => a.id)).toEqual(["nueva", "vieja", "sin-fecha"]);
    expect(body.actividades[2].fecha).toBeNull();
  });

  it("entrega a lo más 30 registros", async () => {
    const docs = Array.from({ length: 45 }, (_, i) =>
      doc(`d${i}`, { accion: "x", entidad: "e", entidadId: String(i), timestamp: ts(`2026-03-${String((i % 28) + 1).padStart(2, "0")}T00:00:00.000Z`) }),
    );
    m.consulta.mockResolvedValue({ docs });
    const body = await (await llamar()).json();
    expect(body.actividades).toHaveLength(30);
  });

  it("un lector (rol CLIENTE) ve su actividad: la ruta no exige rol de escritura", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, role: "lector", rolAplicacion: "CLIENTE" });
    const res = await llamar();
    expect(res.status).toBe(200);
  });

  it("falla de Firestore: 500 genérico con requestId, sin e.message crudo", async () => {
    m.consulta.mockRejectedValue(new Error("secreto-interno: permiso denegado"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(typeof body.requestId).toBe("string");
  });
});
