import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Solo se simulan los bordes: Firebase Admin (verificación de token y Firestore).
// La verificación de sesión (`verificarSesionStaff`) corre de verdad.
const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  consulta: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => ({
    collection: (nombre: string) => {
      const filtros: unknown[][] = [];
      let limite: number | null = null;
      const q = {
        where: (...a: unknown[]) => {
          filtros.push(a);
          return q;
        },
        orderBy: () => q,
        limit: (n: number) => {
          limite = n;
          return q;
        },
        get: () => m.consulta(nombre, filtros, limite),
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
  return GET(new NextRequest(`http://localhost/api/auth/accesos${opts.query ?? ""}`, { headers }));
};

const doc = (data: Record<string, unknown>) => ({ data: () => data });

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.verificar.mockResolvedValue(claimsOk);
  m.consulta.mockResolvedValue({ docs: [] });
});

describe("GET /api/auth/accesos", () => {
  it("sin cabecera Authorization: 401 y no se consulta Firestore", async () => {
    const res = await llamar({ auth: null });
    expect(res.status).toBe(401);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("cabecera que no es Bearer: 401", async () => {
    const res = await llamar({ auth: "Basic abc" });
    expect(res.status).toBe(401);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("token inválido o vencido: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/id-token-expired detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("sesión revocada en otro dispositivo: 401 (la revocación se comprueba)", async () => {
    m.verificar.mockImplementation(async (_t: string, revocado?: boolean) => {
      if (revocado) throw new Error("auth/id-token-revoked");
      return claimsOk;
    });
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(m.verificar).toHaveBeenCalledWith("tok", true);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("cuenta del Portal del Trabajador: 403, no es staff", async () => {
    m.verificar.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("correo sin verificar (proveedor password): 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, email_verified: false });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("sin organización activa en el token: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, organizationId: undefined });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.consulta).not.toHaveBeenCalled();
  });

  it("el uid de la consulta sale del token, nunca de la URL", async () => {
    const res = await llamar({ query: "?uid=u9&userId=u9&organizationId=org2" });
    expect(res.status).toBe(200);
    expect(m.consulta).toHaveBeenCalledTimes(1);
    const [coleccion, filtros, limite] = m.consulta.mock.calls[0];
    expect(coleccion).toBe("accesos_panel");
    expect(filtros).toEqual([["uid", "==", "u1"]]);
    expect(limite).toBe(20);
  });

  it("devuelve solo los campos públicos (sin uid, correo ni huella del dispositivo)", async () => {
    m.consulta.mockResolvedValue({
      docs: [
        doc({
          uid: "u1",
          email: "yo@empresa.cl",
          ip: "200.1.2.3",
          userAgent: "Mozilla/5.0",
          huellaDispositivo: "huella-secreta",
          dispositivoConocido: true,
          proveedor: "password",
          fecha: "2026-11-20T10:00:00.000Z",
        }),
      ],
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      accesos: [
        {
          fecha: "2026-11-20T10:00:00.000Z",
          ip: "200.1.2.3",
          userAgent: "Mozilla/5.0",
          proveedor: "password",
          dispositivoConocido: true,
        },
      ],
    });
    const texto = JSON.stringify(body);
    expect(texto).not.toContain("huella-secreta");
    expect(texto).not.toContain("yo@empresa.cl");
  });

  it("sin accesos registrados: lista vacía", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accesos: [] });
  });

  it("un lector (rol CLIENTE) también puede ver sus propios accesos", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, role: "lector", rolAplicacion: "CLIENTE" });
    const res = await llamar();
    expect(res.status).toBe(200);
  });

  it("falla de Firestore: 500 genérico con requestId, sin e.message crudo", async () => {
    m.consulta.mockRejectedValue(new Error("secreto-interno: índice faltante"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(typeof body.requestId).toBe("string");
  });
});
