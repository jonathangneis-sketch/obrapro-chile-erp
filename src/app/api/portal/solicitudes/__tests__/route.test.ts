/** /api/portal/solicitudes con sesión y Firestore simulados. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbFalsa, type DocFalso } from "@/components/portal/asistencia/__tests__/fakeFirestore";

const { verificarSesionPortal, estado, notificar } = vi.hoisted(() => ({
  notificar: vi.fn(),
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { diasFeriadoUsados: vi.fn(async () => 3) },
}));

import { GET, POST } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const TRAB: DocFalso = {
  id: "trab1",
  data: { organizationId: "orgA", nombres: "Ana", apellidos: "Soto", rut: "1-9", fechaIngreso: "2020-01-02" },
};
const ISO_CREADO = "2026-10-01T15:00:00.000Z";

const get = () => GET(new NextRequest("http://localhost/api/portal/solicitudes", { headers: { Authorization: "Bearer t" } }));
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/solicitudes", {
      method: "POST",
      headers: { Authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

function montar(vacaciones: DocFalso[] = [], trabajadores: DocFalso[] = [TRAB]) {
  const fake = crearDbFalsa({ vacaciones, trabajadores });
  estado.db = fake.db;
  return fake;
}

beforeEach(() => {
  verificarSesionPortal.mockReset();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/solicitudes", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    montar();
    expect((await get()).status).toBe(401);
  });

  it("solo trae las solicitudes del trabajador y organización de la sesión, sin caché", async () => {
    const fake = montar([
      { id: "v1", data: { organizationId: "orgA", trabajadorId: "trab1", fechaInicio: "2026-11-02", fechaFin: "2026-11-13", dias: 10, estado: "Pendiente" } },
      { id: "v2", data: { organizationId: "orgA", trabajadorId: "otro", fechaInicio: "2026-11-02", fechaFin: "2026-11-13", dias: 10, estado: "Aprobado" } },
      { id: "v3", data: { organizationId: "orgB", trabajadorId: "trab1", fechaInicio: "2026-11-02", fechaFin: "2026-11-13", dias: 10, estado: "Aprobado" } },
    ]);
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const { solicitudes } = await r.json();
    expect(solicitudes.map((s: { id: string }) => s.id)).toEqual(["v1"]);
    const filtros = fake.consultas.find((c) => c.coleccion === "vacaciones")!.filtros;
    expect(filtros).toContainEqual(["organizationId", "==", "orgA"]);
    expect(filtros).toContainEqual(["trabajadorId", "==", "trab1"]);
  });

  it("normaliza fechas (texto, Timestamp de Firestore, ms) y el estado en minúscula", async () => {
    montar([
      {
        id: "v1",
        data: {
          organizationId: "orgA",
          trabajadorId: "trab1",
          fechaInicio: { _seconds: Math.floor(Date.UTC(2026, 10, 2, 15) / 1000), _nanoseconds: 0 },
          fechaFin: Date.UTC(2026, 10, 13, 15),
          dias: 10,
          estado: "Aprobado",
          creadoEn: { toDate: () => new Date(ISO_CREADO) },
        },
      },
      { id: "v2", data: { organizationId: "orgA", trabajadorId: "trab1", fechaInicio: "2026-12-01", fechaFin: "2026-12-05", dias: "5", creadoEn: ISO_CREADO } },
      { id: "v3", data: { organizationId: "orgA", trabajadorId: "trab1", fechaInicio: "basura", fechaFin: null, estado: "Rechazado", creadoEn: "ayer" } },
    ]);
    const { solicitudes } = await (await get()).json();
    const por = Object.fromEntries(solicitudes.map((s: { id: string }) => [s.id, s]));
    expect(por.v1).toMatchObject({ fechaInicio: "2026-11-02", fechaFin: "2026-11-13", dias: 10, estado: "aprobado", creadoEn: ISO_CREADO });
    // `dias` mal tipado no rompe nada; sin estado se asume «pendiente».
    expect(por.v2.estado).toBe("pendiente");
    expect(por.v2.creadoEn).toBe(ISO_CREADO);
    // Fechas inválidas salen como null, nunca como «Invalid Date».
    expect(por.v3).toMatchObject({ fechaInicio: null, fechaFin: null, creadoEn: null, estado: "rechazado" });
  });

  it("devuelve el saldo real y null cuando no hay fecha de ingreso", async () => {
    montar();
    const conSaldo = await (await get()).json();
    expect(typeof conSaldo.diasDisponibles).toBe("number");
    expect(conSaldo.saldo).toMatchObject({ usados: 3, disponibles: conSaldo.diasDisponibles });

    montar([], [{ id: "trab1", data: { organizationId: "orgA" } }]);
    const sinSaldo = await (await get()).json();
    expect(sinSaldo.diasDisponibles).toBeNull();
    expect(sinSaldo.saldo).toBeNull();
  });
});

describe("POST /api/portal/solicitudes", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    montar();
    expect((await post({ fechaInicio: "2026-11-02", fechaFin: "2026-11-13" })).status).toBe(401);
  });

  it("rechaza fechas faltantes o inválidas", async () => {
    const fake = montar();
    expect((await post({})).status).toBe(400);
    expect((await post({ fechaInicio: "mañana", fechaFin: "2026-11-13" })).status).toBe(400);
    expect((await post({ fechaInicio: "2026-13-45", fechaFin: "2026-11-13" })).status).toBe(400);
    expect((await post({ fechaInicio: 123, fechaFin: "2026-11-13" })).status).toBe(400);
    expect(fake.agregados).toHaveLength(0);
  });

  it("rechaza un término anterior al inicio", async () => {
    montar();
    expect((await post({ fechaInicio: "2026-11-13", fechaFin: "2026-11-02" })).status).toBe(400);
  });

  it("guarda la solicitud con los datos de la sesión, nunca los del cliente", async () => {
    const fake = montar();
    const r = await post({
      fechaInicio: "2026-11-02",
      fechaFin: "2026-11-13",
      observaciones: "  viaje  ",
      trabajadorId: "otro",
      organizationId: "orgB",
      estado: "Aprobado",
    });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.diasCobrados).toBe(10);
    const [guardada] = fake.agregados;
    expect(guardada.coleccion).toBe("vacaciones");
    expect(guardada.data).toMatchObject({
      organizationId: "orgA",
      trabajadorId: "trab1",
      estado: "Pendiente",
      fechaInicio: "2026-11-02",
      fechaFin: "2026-11-13",
      dias: 10,
      observaciones: "viaje",
    });
  });

  it("empuja un inicio en fin de semana al siguiente día hábil", async () => {
    montar();
    // 31-oct-2026 es sábado y feriado; 1-nov domingo y feriado → parte el lunes 2.
    const cuerpo = await (await post({ fechaInicio: "2026-10-31", fechaFin: "2026-11-13" })).json();
    expect(cuerpo.startDateAdjusted).toBe("2026-11-02");
  });
});

describe("POST /api/portal/solicitudes — cuerpo que no es JSON", () => {
  it("responde 400 (no 500) y no escribe nada", async () => {
    const fake = montar();
    const res = await POST(
      new NextRequest("http://localhost/api/portal/solicitudes", {
        method: "POST",
        headers: { Authorization: "Bearer t" },
        body: "no-es-json",
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("se esperaba JSON");
    expect(fake.consultas.some((c) => c.coleccion === "vacaciones")).toBe(false);
  });
});

describe("trabajador con contrato terminado", () => {
  const BAJA: DocFalso = { id: "trab1", data: { ...TRAB.data, estado: "finiquitado" } };

  it("no puede pedir vacaciones", async () => {
    montar([], [BAJA]);
    const r = await post({ fechaInicio: "2027-03-01", fechaFin: "2027-03-19" });
    expect(r.status).toBe(403);
    expect((await r.json()).error).toContain("terminado");
  });

  it("sigue viendo su historial, con el aviso", async () => {
    montar([], [BAJA]);
    const r = await get();
    expect(r.status).toBe(200);
    expect((await r.json()).aviso).toContain("terminado");
  });
});

describe("POST /api/portal/solicitudes — aviso a RR.HH.", () => {
  const pedido = { fechaInicio: "2026-11-02", fechaFin: "2026-11-13", observaciones: "control médico" };

  beforeEach(() => {
    notificar.mockReset();
  });

  it("deja un aviso en la campana, sin las observaciones ni el nombre", async () => {
    montar();
    expect((await post(pedido)).status).toBe(200);
    expect(notificar).toHaveBeenCalledTimes(1);
    const aviso = notificar.mock.calls[0][0];
    expect(aviso).toMatchObject({
      organizationId: "orgA",
      enlace: "/dashboard/rrhh/vacaciones",
      audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] },
    });
    expect(JSON.stringify(aviso)).not.toMatch(/médico|Ana|Soto/);
  });

  it("si el aviso falla, la solicitud igual queda guardada", async () => {
    const fake = montar();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    notificar.mockImplementation(async () => {
      throw new Error("x");
    });
    expect((await post(pedido)).status).toBe(200);
    expect(fake.agregados).toHaveLength(1);
  });
});
