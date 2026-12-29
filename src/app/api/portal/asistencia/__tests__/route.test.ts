/**
 * /api/portal/asistencia con sesión y Firestore simulados.
 * Verifica: sesión obligatoria, solo marcas propias, fechas en cualquier forma
 * (ms, Timestamp de Firestore, ISO) y el comprobante (código corto, obra).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  crearDbFalsa,
  type DocFalso,
} from "@/components/portal/asistencia/__tests__/fakeFirestore";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/services/resumenJornadaAdminService", () => ({
  actualizarResumenJornada: vi.fn(),
  datosJornadaTrabajador: vi.fn(),
}));

import { GET, POST } from "../route";

const SESION = {
  ok: true,
  sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" },
};
const RUTA = "organizaciones/orgA/marcajes_asistencia";
const HASH = "a1b2c3d4e5f60718293a4b5c6d7e8f9001122334455667788990aabbccddeeff";

// 14-oct-2026 12:00 en Chile (UTC-3) y 14-oct-2026 22:30 en Chile (ya es 15-oct en UTC).
const MEDIODIA = Date.UTC(2026, 9, 14, 15, 0, 0);
const NOCHE = Date.UTC(2026, 9, 15, 1, 30, 0);

const marca = (id: string, data: Record<string, unknown>): DocFalso => ({
  id,
  data: {
    trabajadorId: "trab1",
    tipo: "entrada",
    proyectoId: "p1",
    hash: HASH,
    ...data,
  },
});

const get = (qs = "") =>
  GET(
    new NextRequest(`http://localhost/api/portal/asistencia${qs}`, {
      headers: { Authorization: "Bearer t" },
    }),
  );
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/asistencia", {
      method: "POST",
      headers: {
        Authorization: "Bearer t",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );

function montar(colecciones: Record<string, DocFalso[]>) {
  const fake = crearDbFalsa(colecciones);
  estado.db = fake.db;
  return fake;
}

beforeEach(() => {
  verificarSesionPortal.mockReset();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/asistencia", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    montar({});
    const r = await get();
    expect(r.status).toBe(401);
  });

  it("solo consulta las marcas del trabajador de la sesión y responde sin caché", async () => {
    const fake = montar({
      [RUTA]: [
        marca("m1", { timestamp: MEDIODIA }),
        marca("m2", { timestamp: MEDIODIA, trabajadorId: "otro" }),
      ],
    });
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const cuerpo = await r.json();
    expect(cuerpo.marcajes.map((m: { id: string }) => m.id)).toEqual(["m1"]);
    const consulta = fake.consultas.find((c) => c.coleccion === RUTA)!;
    expect(consulta.filtros).toContainEqual(["trabajadorId", "==", "trab1"]);
  });

  it("entiende el timestamp en ms, como Timestamp de Firestore y como texto ISO", async () => {
    montar({
      [RUTA]: [
        marca("ms", { timestamp: MEDIODIA }),
        marca("ts-admin", {
          timestamp: {
            _seconds: Math.floor(MEDIODIA / 1000) + 60,
            _nanoseconds: 0,
          },
        }),
        marca("ts-vivo", {
          timestamp: { toDate: () => new Date(MEDIODIA + 120_000) },
        }),
        marca("iso", { timestamp: new Date(MEDIODIA + 180_000).toISOString() }),
        marca("server", {
          timestamp: undefined,
          _serverTimestamp: {
            seconds: Math.floor(MEDIODIA / 1000) + 240,
            nanoseconds: 0,
          },
        }),
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes).toHaveLength(5);
    for (const m of marcajes) {
      expect(typeof m.timestamp).toBe("number");
      expect(Number.isFinite(m.timestamp)).toBe(true);
      expect(m.fechaISO).toBe("2026-10-14");
    }
  });

  it("omite una marca sin hora válida en vez de romper la lista", async () => {
    montar({
      [RUTA]: [
        marca("buena", { timestamp: MEDIODIA }),
        marca("rota", { timestamp: "no es fecha" }),
        marca("vacia", { timestamp: null }),
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes.map((m: { id: string }) => m.id)).toEqual(["buena"]);
  });

  it("calcula el día en hora de Chile, no en UTC", async () => {
    montar({ [RUTA]: [marca("noche", { timestamp: NOCHE })] });
    const { marcajes } = await (await get()).json();
    expect(marcajes[0].fechaISO).toBe("2026-10-14");
  });

  it("ordena de la más reciente a la más antigua aunque los datos estén mezclados", async () => {
    montar({
      [RUTA]: [
        marca("vieja", { timestamp: MEDIODIA }),
        marca("nueva", {
          timestamp: { _seconds: Math.floor(NOCHE / 1000), _nanoseconds: 0 },
        }),
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes.map((m: { id: string }) => m.id)).toEqual([
      "nueva",
      "vieja",
    ]);
  });

  it("entrega el comprobante: código corto, hash, obra y marcas sin conexión", async () => {
    montar({
      [RUTA]: [
        marca("m1", {
          timestamp: MEDIODIA,
          metodo: "portal_offline",
          geolocalizacion: { lat: 1, lng: 2, precision: 5 },
        }),
      ],
      proyectos: [
        {
          id: "p1",
          data: { organizationId: "orgA", nombre: "Edificio Los Aromos" },
        },
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes[0]).toMatchObject({
      codigo: "A1B2C3D4",
      hash: HASH,
      obra: "Edificio Los Aromos",
      obraId: "p1",
      offline: true,
      conGps: true,
    });
    // No se filtran las coordenadas.
    expect(marcajes[0].geolocalizacion).toBeUndefined();
  });

  it("no revela el nombre de una obra de otra organización", async () => {
    montar({
      [RUTA]: [marca("m1", { timestamp: MEDIODIA })],
      proyectos: [
        { id: "p1", data: { organizationId: "otraOrg", nombre: "Obra ajena" } },
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes[0].obra).toBeNull();
  });

  it("deja fuera las marcas anuladas", async () => {
    montar({
      [RUTA]: [
        marca("ok", { timestamp: MEDIODIA }),
        marca("anulada", { timestamp: MEDIODIA, estado: "anulado" }),
      ],
    });
    const { marcajes } = await (await get()).json();
    expect(marcajes.map((m: { id: string }) => m.id)).toEqual(["ok"]);
  });

  it("acota `?limite=` y devuelve el día de hoy en Chile", async () => {
    const fake = montar({ [RUTA]: [] });
    const cuerpo = await (await get("?limite=99999")).json();
    expect(fake.consultas.find((c) => c.coleccion === RUTA)!.limite).toBe(300);
    expect(cuerpo.hoy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await get("?limite=abc");
    expect(
      fake.consultas.filter((c) => c.coleccion === RUTA).at(-1)!.limite,
    ).toBe(100);
  });
});

describe("GET /api/portal/asistencia sin índice compuesto", () => {
  function dbSinIndice(docs: DocFalso[]) {
    const lecturas: string[] = [];
    const snap = {
      docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
    };
    const consulta = {
      orderBy: () => ({
        limit: () => ({
          get: async () => {
            lecturas.push("ordenada");
            throw Object.assign(
              new Error("9 FAILED_PRECONDITION: The query requires an index."),
              { code: 9 },
            );
          },
        }),
      }),
      limit: (n: number) => ({
        get: async () => {
          lecturas.push(`respaldo:${n}`);
          return snap;
        },
      }),
    };
    estado.db = {
      collection: (ruta: string) =>
        ruta === RUTA
          ? { where: () => consulta }
          : {
              doc: () => ({
                get: async () => ({ exists: false, data: () => undefined }),
              }),
            },
    };
    return lecturas;
  }

  it("entrega el historial ordenado en memoria en vez de fallar", async () => {
    const lecturas = dbSinIndice([
      marca("vieja", { timestamp: MEDIODIA }),
      marca("nueva", { timestamp: NOCHE }),
    ]);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await get();
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.marcajes.map((m: { id: string }) => m.id)).toEqual([
      "nueva",
      "vieja",
    ]);
    expect(lecturas).toEqual(["ordenada", "respaldo:1000"]);
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it("respeta `?limite=` también en el respaldo", async () => {
    dbSinIndice([
      marca("a", { timestamp: MEDIODIA }),
      marca("b", { timestamp: NOCHE }),
    ]);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const cuerpo = await (await get("?limite=1")).json();
    expect(cuerpo.marcajes.map((m: { id: string }) => m.id)).toEqual(["b"]);
    aviso.mockRestore();
  });
});

describe("POST /api/portal/asistencia", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    montar({});
    expect((await post({ tipo: "entrada" })).status).toBe(401);
  });

  it("rechaza un tipo de marca inválido", async () => {
    montar({});
    const r = await post({ tipo: "llegada" });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/inválido/i);
  });

  it("explica qué hacer si el trabajador no tiene obra asignada", async () => {
    montar({
      trabajadores: [
        { id: "trab1", data: { organizationId: "orgA", nombres: "Ana" } },
      ],
    });
    const r = await post({
      tipo: "entrada",
      geolocalizacion: { lat: 1, lng: 1, precision: 5 },
    });
    expect(r.status).toBe(422);
    expect((await r.json()).error).toMatch(/obra asignada/i);
  });

  it("registra la marca aunque no haya ubicación satelital y la anota para RRHH", async () => {
    const fake = montar({
      trabajadores: [
        {
          id: "trab1",
          data: { organizationId: "orgA", proyectoId: "p1", nombres: "Ana" },
        },
      ],
      proyectos: [
        {
          id: "p1",
          data: {
            organizationId: "orgA",
            nombre: "Obra",
            geolocalizacion: { latitude: 1, longitude: 1 },
          },
        },
      ],
    });
    const r = await post({ tipo: "entrada" });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.ok).toBe(true);
    const doc = fake.agregados.find((a) => a.data.tipo === "entrada");
    expect(doc).toBeDefined();
    expect(doc?.data.motivoManual).toMatch(/sin geolocalización/i);
  });

  it("registra la marca fuera del radio sin rechazarla y anota la distancia para RRHH", async () => {
    const fake = montar({
      trabajadores: [
        {
          id: "trab1",
          data: { organizationId: "orgA", proyectoId: "p1", nombres: "Ana" },
        },
      ],
      proyectos: [
        {
          id: "p1",
          data: {
            organizationId: "orgA",
            nombre: "Obra",
            geolocalizacion: { latitude: -33.45, longitude: -70.65 },
          },
        },
      ],
    });
    const r = await post({
      tipo: "entrada",
      geolocalizacion: { lat: -33.5, lng: -70.7, precision: 10 },
    });
    expect(r.status).toBe(200);
    const doc = fake.agregados.find((a) => a.data.tipo === "entrada");
    expect(doc).toBeDefined();
    expect(doc?.data.dentroGeocerca).toBe(false);
    expect(doc?.data.motivoManual).toMatch(/fuera del radio/i);
  });

  it("no deja marcar a un trabajador de otra organización", async () => {
    montar({
      trabajadores: [
        { id: "trab1", data: { organizationId: "otraOrg", proyectoId: "p1" } },
      ],
    });
    expect((await post({ tipo: "entrada" })).status).toBe(403);
  });

  it("SEC-03: si la obra de la ficha es de otra organización, no marca contra ella", async () => {
    const fake = montar({
      trabajadores: [
        { id: "trab1", data: { organizationId: "orgA", proyectoId: "p1", nombres: "Ana" } },
      ],
      proyectos: [
        { id: "p1", data: { organizationId: "orgB", nombre: "Obra ajena" } },
      ],
    });
    const r = await post({ tipo: "entrada" });
    expect(r.status).toBe(422);
    expect(JSON.stringify(await r.json())).not.toContain("Obra ajena");
    expect(fake.agregados.find((a) => a.data.tipo === "entrada")).toBeUndefined();
  });

  it("registra la marca con foto de comprobación de cámara cuando se adjunta", async () => {
    const fake = montar({
      trabajadores: [
        {
          id: "trab1",
          data: { organizationId: "orgA", proyectoId: "p1", nombres: "Ana" },
        },
      ],
      proyectos: [
        {
          id: "p1",
          data: {
            organizationId: "orgA",
            nombre: "Obra",
            geolocalizacion: { latitude: 1, longitude: 1 },
          },
        },
      ],
    });
    const r = await post({
      tipo: "entrada",
      fotoComprobacion: "data:image/jpeg;base64,abc123foto",
    });
    expect(r.status).toBe(200);
    const doc = fake.agregados.find((a) => a.data.tipo === "entrada");
    expect(doc).toBeDefined();
    expect(doc?.data.fotoComprobacion).toBe(
      "data:image/jpeg;base64,abc123foto",
    );
  });
});

describe("trabajador con contrato terminado", () => {
  const FICHA: DocFalso = { id: "trab1", data: { organizationId: "orgA", estado: "inactivo", proyectoId: "p1" } };

  it("no puede marcar: 422, para que la cola sin señal no lo reintente", async () => {
    montar({ trabajadores: [FICHA] });
    const r = await post({ tipo: "entrada" });
    expect(r.status).toBe(422);
    expect((await r.json()).error).toContain("terminado");
  });

  it("la salida del último día, hecha sin señal, vale aunque llegue después de medianoche", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // 30-dic 00:30 en Chile (UTC-3); la marca se hizo el 29-dic a las 18:00.
      vi.setSystemTime(new Date("2026-12-30T03:30:00Z"));
      const ficha = { ...FICHA, data: { ...FICHA.data, fechaTermino: "2026-12-29" } };
      montar({ trabajadores: [ficha] });
      expect((await post({ tipo: "entrada", timestampOffline: Date.parse("2026-12-29T21:00:00Z") })).status).toBe(200);
      montar({ trabajadores: [ficha] });
      expect((await post({ tipo: "entrada" })).status).toBe(422);
    } finally {
      vi.useRealTimers();
    }
  });

  it("sigue viendo sus marcas, con el aviso", async () => {
    montar({ trabajadores: [FICHA], [RUTA]: [marca("m1", { timestamp: MEDIODIA })] });
    const cuerpo = await (await get()).json();
    expect(cuerpo.marcajes).toHaveLength(1);
    expect(cuerpo.aviso).toContain("terminado");
  });
});
