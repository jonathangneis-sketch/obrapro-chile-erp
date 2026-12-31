import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  getUser: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ getUser: h.getUser }),
  adminDb: () => h.db!.db,
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));

import { GET, PUT } from "../route";

const FECHA_OK = "2026-12-05";

const payloadValido = (extra: Record<string, unknown> = {}) => ({
  asistencia: [
    {
      trabajadorId: "t1",
      nombre: "Juan Pérez",
      rut: "12345678-9",
      cargo: "Maestro",
      estado: "presente",
    },
  ],
  avance: [
    {
      partidaId: "part1",
      nombre: "Excavación",
      unidad: "m3",
      cantidadHoy: 10,
    },
  ],
  operativo: {
    horaInicio: "08:00",
    horaTermino: "18:00",
    horasPerdidas: "0",
    causaParalizacion: "",
  },
  clima: {
    condicion: "Despejado",
    novedades: [
      { id: "n1", texto: "Sin incidentes", tipo: "info", hora: "10:00" },
    ],
  },
  ...extra,
});

const putReq = (body: unknown, id = "p_A", fecha = FECHA_OK) =>
  PUT(
    new Request(`http://localhost/api/proyectos/${id}/partes-diarios/${fecha}`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer tok",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id, fecha }) },
  );

const getReq = (id = "p_A", fecha = FECHA_OK) =>
  GET(
    new Request(`http://localhost/api/proyectos/${id}/partes-diarios/${fecha}`, {
      headers: { authorization: "Bearer tok" },
    }),
    { params: Promise.resolve({ id, fecha }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.verificarSesionStaff.mockResolvedValue({
    ok: true,
    sesion: {
      uid: "u1",
      organizationId: "org_A",
      role: "editor",
      rolAplicacion: "JEFE_TERRENO",
    },
  });
  h.getUser.mockResolvedValue({ displayName: "Ana Jefa" });
  h.db = crearDbMemoria({
    "usuarios/u1": { nombreCompleto: "Ana Jefa", rut: "15.111.111-1", cargo: "Jefa Terreno" },
    "proyectos/p_A": { organizationId: "org_A", nombre: "Obra A" },
    "proyectos/p_A/presupuesto_partidas/part1": {
      cantidad: 100,
      cantidadEjecutada: 20,
    },
    "proyectos/p_B": { organizationId: "org_B", nombre: "Obra B" },
    "proyectos/p_B/partes_diarios/2026-12-05": {
      organizationId: "org_B",
      fecha: FECHA_OK,
      clima: { condicion: "Secreto Org B", novedades: [] },
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PUT /api/proyectos/[id]/partes-diarios/[fecha]", () => {
  it("sin sesión staff responde 401 y no escribe nada", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 401,
      error: "No autorizado.",
    });
    const res = await putReq(payloadValido());
    expect(res.status).toBe(401);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("rol lector responde 403 y no escribe nada", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: true,
      sesion: {
        uid: "u_lector",
        organizationId: "org_A",
        role: "lector",
        rolAplicacion: "LECTOR",
      },
    });
    const res = await putReq(payloadValido());
    expect(res.status).toBe(403);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("fecha inválida o futura responde 400", async () => {
    expect((await putReq(payloadValido(), "p_A", "2026-02-30")).status).toBe(400);
    expect((await putReq(payloadValido(), "p_A", "2099-01-01")).status).toBe(400);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("cuerpo no JSON o payload inválido responde 400", async () => {
    expect((await putReq("{roto")).status).toBe(400);
    expect((await putReq({ asistencia: "mal" })).status).toBe(400);
    expect(
      (
        await putReq(
          payloadValido({
            avance: [{ partidaId: "part1", nombre: "X", unidad: "m3", cantidadHoy: -5 }],
          }),
        )
      ).status,
    ).toBe(400);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("ruta de fotografía ajena o con path traversal responde 400", async () => {
    const res = await putReq(
      payloadValido({
        clima: {
          condicion: "Despejado",
          novedades: [],
          fotos: [
            {
              ruta: "obras/org_B/p_B/parte-diario/2026-12-05/foto.jpg",
              leyenda: "Fuga",
              tomadaEn: "2026-12-05T10:00:00Z",
              bytes: 1000,
              ancho: 800,
              alto: 600,
            },
          ],
        },
      }),
    );
    expect(res.status).toBe(400);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("perfil sin nombre responde 422", async () => {
    h.getUser.mockResolvedValue({ displayName: "" });
    h.db!.docs.set("usuarios/u1", {});
    const res = await putReq(payloadValido());
    expect(res.status).toBe(422);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("aislamiento multi-tenant: proyecto de otra organización devuelve 404 y no escribe", async () => {
    const res = await putReq(payloadValido(), "p_B", FECHA_OK);
    expect(res.status).toBe(404);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("parte ya cerrado devuelve 409 y no se modifica", async () => {
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA_OK}`, {
      estado: "cerrado",
      fecha: FECHA_OK,
      avance: [],
    });
    const res = await putReq(payloadValido());
    expect(res.status).toBe(409);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("ajuste que dejaría negativo el acumulado de una partida devuelve 409", async () => {
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA_OK}`, {
      estado: "borrador",
      fecha: FECHA_OK,
      avance: [{ partidaId: "part1", nombre: "Excavación", unidad: "m3", cantidadHoy: 50 }],
    });
    h.db!.docs.set("proyectos/p_A/presupuesto_partidas/part1", {
      cantidad: 100,
      cantidadEjecutada: 20,
    });
    const res = await putReq(
      payloadValido({
        avance: [{ partidaId: "part1", nombre: "Excavación", unidad: "m3", cantidadHoy: 0 }],
      }),
    );
    expect(res.status).toBe(409);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("con avance manual de 40 % y sin cantidad, el primer parte suma: 45 %, no 5 %", async () => {
    h.db!.docs.set("proyectos/p_A/presupuesto_partidas/part1", {
      cantidad: 200,
      avancePct: 40,
      cantidadFacturada: 30,
    });

    const res = await putReq(payloadValido());

    expect(res.status).toBe(200);
    // 40 % de 200 = 80, más 10 del día. Lo ya facturado en estados de pago no se toca.
    expect(h.db!.docs.get("proyectos/p_A/presupuesto_partidas/part1")).toMatchObject({
      cantidadEjecutada: 90,
      avancePct: 45,
      cantidadFacturada: 30,
    });

    // Corregir el mismo parte a cero vuelve al avance manual, no a cero.
    await putReq(payloadValido({ avance: [{ partidaId: "part1", nombre: "Excavación", unidad: "m3", cantidadHoy: 0 }] }));
    expect(h.db!.docs.get("proyectos/p_A/presupuesto_partidas/part1")).toMatchObject({
      cantidadEjecutada: 80,
      avancePct: 40,
    });
  });

  it("partida borrada del presupuesto: si el parte le quitaba avance, se guarda sin recrearla", async () => {
    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA_OK}`, {
      estado: "borrador",
      fecha: FECHA_OK,
      avance: [
        { partidaId: "part1", nombre: "Excavación", unidad: "m3", cantidadHoy: 10 },
        { partidaId: "borrada", nombre: "Ya no existe", unidad: "m2", cantidadHoy: 5 },
      ],
    });
    const res = await putReq(payloadValido());
    expect(res.status).toBe(200);
    expect(h.db!.docs.has("proyectos/p_A/presupuesto_partidas/borrada")).toBe(false);
  });

  it("partida borrada del presupuesto: si el parte le suma avance, responde 409 y no la recrea", async () => {
    const res = await putReq(
      payloadValido({
        avance: [{ partidaId: "borrada", nombre: "Ya no existe", unidad: "m2", cantidadHoy: 3 }],
      }),
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/ya no existe/);
    expect(h.db!.docs.has("proyectos/p_A/presupuesto_partidas/borrada")).toBe(false);
  });

  it("camino feliz: guarda parte con organizationId del token y actualiza acumulado y avancePct de la partida", async () => {
    const res = await putReq(payloadValido());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const parte = h.db!.docs.get(`proyectos/p_A/partes_diarios/${FECHA_OK}`);
    expect(parte).toMatchObject({
      organizationId: "org_A",
      proyectoId: "p_A",
      fecha: FECHA_OK,
      creadoPorNombre: "Ana Jefa",
    });

    const partida = h.db!.docs.get("proyectos/p_A/presupuesto_partidas/part1");
    expect(partida).toMatchObject({
      cantidadEjecutada: 30,
      avancePct: 30,
    });
  });
});

describe("PUT sin asistencia (el plan no incluye la dotación)", () => {
  const RUTA = `proyectos/p_A/partes_diarios/${FECHA_OK}`;
  const guardada = [
    { trabajadorId: "t9", nombre: "Eva Nueve", rut: "9-9", cargo: "Jornal", estado: "ausente" },
  ];
  const sinAsistencia = () => {
    const cuerpo: Record<string, unknown> = payloadValido();
    delete cuerpo.asistencia;
    return cuerpo;
  };

  it("conserva la asistencia guardada y actualiza lo demás", async () => {
    h.db!.docs.set(RUTA, { estado: "borrador", fecha: FECHA_OK, avance: [], asistencia: guardada });
    expect((await putReq(sinAsistencia())).status).toBe(200);
    expect(h.db!.docs.get(RUTA)).toMatchObject({
      asistencia: guardada,
      clima: { condicion: "Despejado" },
    });
  });

  it("en un parte nuevo deja la lista vacía", async () => {
    expect((await putReq(sinAsistencia())).status).toBe(200);
    expect(h.db!.docs.get(RUTA)?.asistencia).toEqual([]);
  });

  it("una lista enviada, aunque sea vacía, sí reemplaza; null no es válido", async () => {
    h.db!.docs.set(RUTA, { estado: "borrador", fecha: FECHA_OK, avance: [], asistencia: guardada });
    expect((await putReq(payloadValido({ asistencia: null }))).status).toBe(400);
    expect(h.db!.docs.get(RUTA)?.asistencia).toEqual(guardada);
    expect((await putReq(payloadValido({ asistencia: [] }))).status).toBe(200);
    expect(h.db!.docs.get(RUTA)?.asistencia).toEqual([]);
  });
});

describe("GET /api/proyectos/[id]/partes-diarios/[fecha]", () => {
  it("sin sesión responde 401", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 401,
      error: "No autorizado.",
    });
    expect((await getReq()).status).toBe(401);
  });

  it("fecha inválida o futura responde 400", async () => {
    expect((await getReq("p_A", "invalida")).status).toBe(400);
    expect((await getReq("p_A", "2099-12-31")).status).toBe(400);
  });

  it("aislamiento multi-tenant: proyecto de otra organización devuelve 404", async () => {
    const res = await getReq("p_B", FECHA_OK);
    expect(res.status).toBe(404);
  });

  it("camino feliz devuelve null si no existe y el documento si existe", async () => {
    const resVacio = await getReq("p_A", FECHA_OK);
    expect(resVacio.status).toBe(200);
    expect(await resVacio.json()).toEqual({ parte: null });

    h.db!.docs.set(`proyectos/p_A/partes_diarios/${FECHA_OK}`, {
      fecha: FECHA_OK,
      organizationId: "org_A",
      estado: "borrador",
    });
    const resOk = await getReq("p_A", FECHA_OK);
    expect(resOk.status).toBe(200);
    expect(await resOk.json()).toEqual({
      parte: { fecha: FECHA_OK, organizationId: "org_A", estado: "borrador" },
    });
  });
});
