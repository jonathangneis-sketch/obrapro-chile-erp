/** /api/portal/observaciones: sesión obligatoria, obra de la ficha y fechas normalizadas. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbFalsa, type DocFalso } from "@/components/portal/asistencia/__tests__/fakeFirestore";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "SERVER_TS" } }));

import { GET, POST } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const TRAB: DocFalso = { id: "trab1", data: { organizationId: "orgA", proyectoId: "p1", nombres: "Ana", apellidos: "Soto" } };
const ISO = "2026-10-14T15:00:00.000Z";
const RUTA = "proyectos/p1/observaciones_terreno";

const get = () => GET(new NextRequest("http://localhost/api/portal/observaciones", { headers: { Authorization: "Bearer t" } }));
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/observaciones", {
      method: "POST",
      headers: { Authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

const PROYECTO_P1: DocFalso = { id: "p1", data: { organizationId: "orgA", nombre: "Obra propia" } };

function montar(
  observaciones: DocFalso[] = [],
  trabajadores: DocFalso[] = [TRAB],
  proyectos: DocFalso[] = [PROYECTO_P1],
) {
  const fake = crearDbFalsa({ trabajadores, proyectos, [RUTA]: observaciones });
  estado.db = fake.db;
  return fake;
}

beforeEach(() => {
  verificarSesionPortal.mockReset();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/observaciones", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    montar();
    expect((await get()).status).toBe(401);
  });

  it("lee solo la obra de la ficha del trabajador y responde sin caché", async () => {
    const fake = montar([{ id: "o1", data: { descripcion: "Baranda suelta", estado: "abierta", creadoEn: ISO } }]);
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const cuerpo = await r.json();
    expect(cuerpo.proyectoId).toBe("p1");
    expect(fake.consultas.map((c) => c.coleccion)).toContain(RUTA);
  });

  it("devuelve las fechas como texto ISO (Timestamp, ms o texto) y quita el sello interno", async () => {
    montar([
      {
        id: "o1",
        data: {
          descripcion: "Baranda suelta",
          creadoEn: { _seconds: Math.floor(Date.parse(ISO) / 1000), _nanoseconds: 0 },
          _ts: { _seconds: 1, _nanoseconds: 0 },
          resueltoEn: Date.parse(ISO),
          fechaCierre: "no es fecha",
        },
      },
      { id: "o2", data: { descripcion: "Cable al aire", creadoEn: ISO, actualizadoEn: { toDate: () => new Date(ISO) } } },
    ]);
    const { observaciones } = await (await get()).json();
    const por = Object.fromEntries(observaciones.map((o: { id: string }) => [o.id, o]));
    expect(por.o1.creadoEn).toBe(ISO);
    expect(por.o1.resueltoEn).toBe(ISO);
    expect(por.o1.fechaCierre).toBeNull();
    expect(por.o1._ts).toBeUndefined();
    expect(por.o2.creadoEn).toBe(ISO);
    expect(por.o2.actualizadoEn).toBe(ISO);
  });

  it("sin obra asignada responde lista vacía con un mensaje", async () => {
    montar([], [{ id: "trab1", data: { organizationId: "orgA" } }]);
    const cuerpo = await (await get()).json();
    expect(cuerpo.observaciones).toEqual([]);
    expect(cuerpo.mensaje).toMatch(/proyecto asignado/i);
  });

  it("no sirve la ficha de otra organización", async () => {
    montar([], [{ id: "trab1", data: { organizationId: "orgB", proyectoId: "p1" } }]);
    expect((await get()).status).toBe(403);
  });

  it("SEC-03: si el proyecto de la ficha es de OTRA organización, 403 y no lee sus observaciones", async () => {
    const fake = montar(
      [{ id: "o1", data: { descripcion: "Dato confidencial de otra empresa" } }],
      [TRAB],
      [{ id: "p1", data: { organizationId: "orgB" } }],
    );
    const r = await get();
    expect(r.status).toBe(403);
    expect(JSON.stringify(await r.json())).not.toContain("confidencial");
    expect(fake.consultas.map((c) => c.coleccion)).not.toContain(RUTA);
  });

  it("SEC-03: un proyecto inexistente tampoco se lee", async () => {
    const fake = montar([], [TRAB], []);
    expect((await get()).status).toBe(403);
    expect(fake.consultas.map((c) => c.coleccion)).not.toContain(RUTA);
  });
});

describe("POST /api/portal/observaciones", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    montar();
    expect((await post({ descripcion: "Baranda suelta", ubicacion: "Piso 3" })).status).toBe(401);
  });

  it("guarda en la obra de la ficha aunque el cliente mande otra", async () => {
    const fake = montar();
    const r = await post({ descripcion: "Baranda suelta", ubicacion: "Piso 3", proyectoId: "pOtra", organizationId: "orgB" });
    expect(r.status).toBe(200);
    const [guardada] = fake.agregados;
    expect(guardada.coleccion).toBe(RUTA);
    expect(guardada.data).toMatchObject({ organizationId: "orgA", proyectoId: "p1", creadoPor: "trab1" });
  });

  it("SEC-03: no escribe en un proyecto de otra organización", async () => {
    const fake = montar([], [TRAB], [{ id: "p1", data: { organizationId: "orgB" } }]);
    const r = await post({ descripcion: "Observación falsa", ubicacion: "Piso 3" });
    expect(r.status).toBe(403);
    expect(fake.agregados).toHaveLength(0);
  });

  it("valida descripción y ubicación", async () => {
    montar();
    expect((await post({ descripcion: "no", ubicacion: "Piso 3" })).status).toBe(400);
    expect((await post({ descripcion: "Baranda suelta", ubicacion: "" })).status).toBe(400);
  });
});
