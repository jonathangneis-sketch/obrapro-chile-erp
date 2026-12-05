/**
 * /api/rrhh/rat — Registro de Actividades de Tratamiento (Ley 21.719).
 *
 * Lo que estos tests protegen:
 *
 *  · **Quién exporta.** El RAT expone el mapa de tratamiento de toda la
 *    empresa. Debe exigir rol de gobierno (SUPER_ADMIN, ADMIN, RRHH) y no
 *    servirse a ITO ni CLIENTE.
 *  · **Qué se sirve.** CSV con BOM y `Content-Disposition`, JSON con las 8
 *    actividades y los faltantes declarados.
 *  · **Qué se guarda.** El PATCH solo toca campos declarativos; un `rut` en el
 *    body no debe poder colarse. Cada cambio queda auditado.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { dbFalsa } from "@/lib/portal/perfil/__tests__/dbFalsa";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  auditar: vi.fn(),
  limite: { allowed: true },
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.estado.db }));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: h.auditar,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => h.limite,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { DEFAULT: { maxRequests: 60, windowMs: 60_000 } },
}));

import { GET, PATCH } from "../route";

const SESION = {
  ok: true,
  sesion: {
    uid: "u1",
    organizationId: "orgA",
    role: "owner",
    rolAplicacion: "RRHH",
    email: "rrhh@alfa.cl",
  },
};

let fake: ReturnType<typeof dbFalsa>;

function montar(org: Record<string, unknown> = {}) {
  fake = dbFalsa({
    organizaciones: {
      orgA: {
        nombre: "Constructora Alfa",
        razonSocial: "Constructora Alfa SpA",
        rut: "76.543.210-9",
        ...org,
      },
    },
  });
  h.estado.db = fake.db;
}

const get = (formato?: string) =>
  GET(
    new NextRequest(
      `http://localhost/api/rrhh/rat${formato ? `?formato=${formato}` : ""}`,
      { headers: { Authorization: "Bearer t" } },
    ),
  );

const patch = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost/api/rrhh/rat", {
      method: "PATCH",
      headers: {
        Authorization: "Bearer t",
        "content-type": "application/json",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.verificarSesionStaff.mockResolvedValue(SESION);
  h.auditar.mockResolvedValue(undefined);
  h.limite = { allowed: true };
  montar();
});

describe("GET /api/rrhh/rat — autorización", () => {
  it("rechaza sin sesión", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 401,
      error: "x",
    });
    expect((await get()).status).toBe(401);
    expect(fake.consultas).toHaveLength(0);
  });

  it("rechaza a un rol sin gobierno de datos aunque tenga sesión", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 403,
      error: "x",
    });
    expect((await get()).status).toBe(403);
  });

  it("declara explícitamente los roles permitidos (fail-closed)", async () => {
    // Regresión tipo SEC-04: una lista vacía u omitida dejaría pasar a
    // cualquier staff, incluido ITO y CLIENTE.
    await get();
    expect(h.verificarSesionStaff).toHaveBeenCalledWith(expect.anything(), [
      "SUPER_ADMIN",
      "ADMIN",
      "RRHH",
    ]);
  });
});

describe("GET /api/rrhh/rat — contenido", () => {
  it("devuelve las 8 actividades del catálogo", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const { rat } = (await res.json()) as { rat: { actividades: unknown[] } };
    expect(rat.actividades).toHaveLength(8);
  });

  it("declara como faltante el DPO que la empresa no designó", async () => {
    const { rat } = (await (await get()).json()) as {
      rat: { faltantes: string[] };
    };
    expect(rat.faltantes.join(" ")).toMatch(/Delegado de Protección de Datos/i);
  });

  it("no reporta faltantes cuando la organización está completa", async () => {
    montar({
      domicilio: "Av. Providencia 1234",
      emailContacto: "datos@alfa.cl",
      dpoNombre: "María Soto",
      dpoEmail: "dpo@alfa.cl",
    });
    const { rat } = (await (await get()).json()) as {
      rat: { faltantes: string[] };
    };
    expect(rat.faltantes).toEqual([]);
  });

  it("entrega CSV con BOM, tipo correcto y nombre de archivo", async () => {
    const res = await get("csv");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toContain(
      'filename="rat-constructora-alfa-spa-',
    );
    const bytes = new Uint8Array(await res.arrayBuffer());
    // `Response.text()` decodifica UTF-8 y consume el BOM; hay que mirar los
    // bytes para comprobar que Excel lo va a reconocer.
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toContain("Actividad");
  });

  it("entrega texto plano cuando se pide txt", async () => {
    const res = await get("txt");
    expect(res.headers.get("Content-Type")).toContain("text/plain");
    expect(await res.text()).toMatch(/REGISTRO DE ACTIVIDADES DE TRATAMIENTO/);
  });

  it("rechaza un formato desconocido", async () => {
    expect((await get("pdf")).status).toBe(400);
  });

  it("audita cada exportación con formato y cantidad de faltantes", async () => {
    await get("csv");
    expect(h.auditar).toHaveBeenCalledTimes(1);
    const entrada = h.auditar.mock.calls[0][0];
    expect(entrada.accion).toBe("rat_exportado");
    expect(entrada.valorNuevo.formato).toBe("csv");
    expect(entrada.valorNuevo.actividades).toBe(8);
    expect(entrada.realizadoPor).toBe("u1");
  });

  it("corta cuando se supera el límite de exportaciones", async () => {
    h.limite = { allowed: false };
    expect((await get()).status).toBe(429);
    expect(h.auditar).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/rrhh/rat — declaración", () => {
  it("guarda domicilio, contacto y DPO", async () => {
    const res = await patch({
      domicilio: "Av. Providencia 1234",
      emailContacto: "datos@alfa.cl",
      dpoNombre: "María Soto",
      dpoEmail: "dpo@alfa.cl",
    });
    expect(res.status).toBe(200);
    expect(fake.escrituras).toHaveLength(1);
    expect(fake.escrituras[0]).toMatchObject({
      col: "organizaciones",
      op: "update",
      id: "orgA",
      data: {
        domicilio: "Av. Providencia 1234",
        dpoEmail: "dpo@alfa.cl",
      },
    });
  });

  it("no permite escribir campos fuera de la declaración", async () => {
    // `rut` y `members` se gobiernan en otras pantallas con sus propias
    // validaciones; colarlos por acá sería una vía de escritura sin control.
    const res = await patch({
      rut: "11.111.111-1",
      members: { u1: "owner" },
      dpoEmail: "a@b.cl",
    });
    expect(res.status).toBe(200);
    expect(fake.escrituras[0].data).toEqual({ dpoEmail: "a@b.cl" });
  });

  it("valida el formato de cada correo por separado", async () => {
    const res = await patch({
      emailContacto: "ok@alfa.cl",
      dpoEmail: "no-es-correo",
    });
    expect(res.status).toBe(400);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("rechaza largos desmedidos", async () => {
    const res = await patch({ dpoNombre: "x".repeat(121) });
    expect(res.status).toBe(400);
  });

  it("rechaza un cuerpo sin campos conocidos", async () => {
    expect((await patch({ otraCosa: "x" })).status).toBe(400);
  });

  it("convierte vacío en null para poder borrar una declaración", async () => {
    await patch({ dpoNombre: "   " });
    expect(fake.escrituras[0].data).toEqual({ dpoNombre: null });
  });

  it("audita antes/después del cambio", async () => {
    await patch({ dpoNombre: "María Soto" });
    const entrada = h.auditar.mock.calls[0][0];
    expect(entrada.accion).toBe("rat_declaracion_actualizada");
    expect(entrada.valorAnterior).toEqual({ dpoNombre: null });
    expect(entrada.valorNuevo).toEqual({ dpoNombre: "María Soto" });
  });

  it("falla si la organización no existe", async () => {
    fake = dbFalsa({ organizaciones: {} });
    h.estado.db = fake.db;
    expect((await patch({ dpoNombre: "X" })).status).toBe(404);
  });

  it("exige el mismo rol que la exportación", async () => {
    await patch({ dpoNombre: "X" });
    expect(h.verificarSesionStaff).toHaveBeenCalledWith(expect.anything(), [
      "SUPER_ADMIN",
      "ADMIN",
      "RRHH",
    ]);
  });
});
