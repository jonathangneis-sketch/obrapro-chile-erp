/**
 * POST /api/integraciones/lre/generate: Libro de Remuneraciones Electrónico.
 *
 * Protege: sesión (401), rol de nómina (403), plan con RRHH (402), cuerpo y
 * período válidos (400), que solo se lean datos de la organización del token
 * (el body no puede cambiarla) y que ningún error devuelva texto interno.
 * Solo se simulan los bordes (Firebase Admin y plan); el control de sesión, el
 * guard de módulo y el armado del LRE corren de verdad.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria, type Fila } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  plan: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => m.estado.db,
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));

import { POST } from "../route";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";

type Claims = Record<string, unknown>;
const claimsOk: Claims = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "RRHH",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
};

const liq = (over: Fila = {}): Fila => ({
  trabajadorId: "t1",
  trabajadorNombre: "Juan Perez",
  trabajadorRut: "12.345.678-5",
  periodo: "2026-10",
  estado: "emitida",
  organizationId: "orgA",
  tipoContrato: "plazo_fijo",
  sueldoBase: 800_000,
  gratificacionLegal: 100_000,
  horasExtrasMonto: 50_000,
  itemsHaberesImponibles: [{ concepto: "Bono", monto: 30_000 }],
  itemsHaberesNoImponibles: [{ concepto: "Colación", monto: 40_000 }],
  totalImponible: 980_000,
  totalNoImponible: 40_000,
  totalHaberes: 1_020_000,
  descuentoAFP: { institucion: "Habitat", monto: 100_000 },
  descuentoSalud: { institucion: "Fonasa", monto: 70_000 },
  descuentoSeguroCesantia: 6_000,
  impuestoUnico: 1_000,
  otrosDescuentos: 0,
  itemsDescuentosAdicionales: [],
  anticiposAplicados: [],
  alcanceLiquido: 843_000,
  diasTrabajados: 30,
  ...over,
});

let fake: DbMemoria;

function montar(extra: Record<string, Fila> = {}) {
  fake = crearDbMemoria({
    "organizaciones/orgA": { nombre: "Constructora A", rut: "76.123.456-7", razonSocial: "Constructora A SpA" },
    "organizaciones/orgB": { nombre: "Constructora B", rut: "99.999.999-9" },
    "trabajadores/t1": { organizationId: "orgA", nombres: "Juan", apellidos: "Perez", rut: "12345678-5", cargoId: "maestro" },
    "liquidaciones_sueldo/lA": liq(),
    // Otra organización, mismo período: jamás debe aparecer en el archivo de orgA.
    "liquidaciones_sueldo/lB": liq({ organizationId: "orgB", trabajadorNombre: "Pedro Ajeno", trabajadorRut: "11.111.111-1" }),
    ...extra,
  });
  m.estado.db = fake.db;
}

const llamar = (cuerpo: unknown = { periodo: "2026-10" }, auth: string | null = "Bearer tok") => {
  const headers = new Headers({ "content-type": "application/json" });
  if (auth !== null) headers.set("authorization", auth);
  return POST(
    new NextRequest("http://localhost/api/integraciones/lre/generate", {
      method: "POST",
      headers,
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  montar();
  m.verificar.mockResolvedValue(claimsOk);
  m.plan.mockResolvedValue("pro");
});

describe("POST /api/integraciones/lre/generate", () => {
  it("sin cabecera Authorization: 401 y no se lee nada", async () => {
    const res = await llamar({ periodo: "2026-10" }, null);
    expect(res.status).toBe(401);
    expect(fake.consultas).toHaveLength(0);
  });

  it("token inválido o revocado: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/id-token-revoked detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(fake.consultas).toHaveLength(0);
  });

  it.each(["JEFE_TERRENO", "CLIENTE", "ITO", "BODEGUERO", ""])(
    "rol de aplicación %s (sin acceso a nómina): 403 y no se lee nada",
    async (rol) => {
      m.verificar.mockResolvedValue({ ...claimsOk, rolAplicacion: rol });
      const res = await llamar();
      expect(res.status).toBe(403);
      expect(fake.consultas).toHaveLength(0);
    },
  );

  it.each(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"])("rol %s puede generar el libro", async (rol) => {
    m.verificar.mockResolvedValue({ ...claimsOk, rolAplicacion: rol });
    expect((await llamar()).status).toBe(200);
  });

  it("cuenta del portal del trabajador: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, portal: true });
    expect((await llamar()).status).toBe(403);
    expect(fake.consultas).toHaveLength(0);
  });

  it("plan sin módulo RRHH: 402 y no se lee la nómina", async () => {
    m.plan.mockResolvedValue("free");
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(fake.consultas).toHaveLength(0);
  });

  it("body que no es JSON: 400", async () => {
    expect((await llamar("{no-es-json")).status).toBe(400);
    expect(fake.consultas).toHaveLength(0);
  });

  it.each([{}, { periodo: "" }, { periodo: "2026-13" }, { periodo: "2026-1" }, { periodo: "26-10" }, { periodo: 202610 }])(
    "periodo inválido %j: 400",
    async (cuerpo) => {
      expect((await llamar(cuerpo)).status).toBe(400);
      expect(fake.consultas).toHaveLength(0);
    },
  );

  it("camino feliz: CSV Latin-1 adjunto, sin caché, solo con datos de la organización del token", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toMatch(/^attachment; filename="/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-LRE-Trabajadores")).toBe("1");
    const csv = Buffer.from(await res.arrayBuffer()).toString("latin1");
    expect(csv).toContain("12345678");
    expect(csv).not.toContain("11111111");
  });

  it("aislamiento: todas las consultas filtran por la organización del token, no por la del body", async () => {
    const res = await llamar({ periodo: "2026-10", organizationId: "orgB", orgId: "orgB" });
    expect(res.status).toBe(200);
    const filtrando = fake.consultas.filter((c) =>
      ["liquidaciones_sueldo", "trabajadores", "contratos_trabajo", "finiquitos", "proyectos"].includes(c.coleccion),
    );
    expect(filtrando.length).toBe(5);
    for (const c of filtrando) {
      expect(c.filtros).toContainEqual(["organizationId", "==", "orgA"]);
      expect(c.filtros).not.toContainEqual(["organizationId", "==", "orgB"]);
    }
    expect(Buffer.from(await res.arrayBuffer()).toString("latin1")).not.toContain("11111111");
  });

  it("el período pedido manda: liquidaciones de otro mes no entran", async () => {
    montar({ "liquidaciones_sueldo/lNov": liq({ periodo: "2026-11", trabajadorRut: "22.222.222-2" }) });
    const csv = Buffer.from(await (await llamar({ periodo: "2026-10" })).arrayBuffer()).toString("latin1");
    expect(csv).not.toContain("22222222");
  });

  it("no escribe nada en la base (solo lectura)", async () => {
    await llamar();
    expect(fake.escrituras).toHaveLength(0);
  });

  it("período con 500 o más liquidaciones: 413 (nunca un libro truncado en silencio)", async () => {
    const muchas: Record<string, Fila> = {};
    for (let i = 0; i < 500; i++) muchas[`liquidaciones_sueldo/x${i}`] = liq({ trabajadorId: `x${i}` });
    montar(muchas);
    expect((await llamar()).status).toBe(413);
  });

  it("un fallo de la base responde 500 sin filtrar el detalle", async () => {
    m.estado.db = {
      collection: () => {
        throw new Error("firestore: secreto-interno");
      },
    };
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secreto-interno");
  });

  // HALLAZGO (no corregido aquí): sin liquidaciones emitidas, `generarLRE` lanza un mensaje en
  // español pensado para la persona ("Emite las liquidaciones del período…") pero la ruta lo
  // convierte en un 500 genérico: es un error que el usuario puede corregir y hoy ve "No se pudo
  // generar el Libro…" como si fuera una caída del servidor. Debería ser 4xx con el motivo.
  it.fails("período sin liquidaciones emitidas: error corregible (4xx) con el motivo", async () => {
    const res = await llamar({ periodo: "2026-09" });
    expect(res.status).toBeLessThan(500);
    expect(JSON.stringify(await res.json())).toMatch(/liquidaciones/i);
  });
});
