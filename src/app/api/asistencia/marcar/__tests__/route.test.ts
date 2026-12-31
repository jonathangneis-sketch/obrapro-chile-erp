/**
 * POST /api/asistencia/marcar: único camino para crear un marcaje (Res. Ex. N°38 DT).
 *
 * Protege: sesión (401), cuerpo válido (400), QR (404/403/422), identidad por PIN
 * (401/409/423) y vínculo de sesión (403), que la organización y el proyecto salgan
 * del QR o del token (jamás del body), que un trabajador de otra organización o de
 * otro proyecto no se pueda marcar, la cadena de hashes con reloj del servidor y que
 * ningún error devuelva texto interno.
 * Se simulan los bordes: verificación del JWT (jose), Firestore (en memoria), PIN,
 * vínculo de sesión y resumen de jornada. El control de sesión (`verifyRequestAuth`,
 * `denyIfReadOnly`) corre de verdad.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { crearDbMemoria, type DbMemoria, type Fila } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  jwt: vi.fn(),
  pin: vi.fn(),
  leerVinculo: vi.fn(),
  tocarVinculo: vi.fn(),
  vincular: vi.fn(),
  resumen: vi.fn(),
  jornada: vi.fn(),
  rl: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("jose", async (importOriginal) => ({
  ...(await importOriginal<typeof import("jose")>()),
  createRemoteJWKSet: () => ({}),
  jwtVerify: m.jwt,
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.estado.db }));
vi.mock("@/lib/auth/pinFirma", () => ({ verificarPinFirma: m.pin }));
vi.mock("@/lib/security/rateLimit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/security/rateLimit")>()),
  checkRateLimitAsync: m.rl,
}));
vi.mock("@/lib/auth/vinculoQr", () => ({
  leerVinculo: m.leerVinculo,
  tocarVinculo: m.tocarVinculo,
  vincularSesion: m.vincular,
}));
vi.mock("@/lib/services/resumenJornadaAdminService", () => ({
  actualizarResumenJornada: m.resumen,
  datosJornadaTrabajador: m.jornada,
}));

import { POST } from "../route";

let fake: DbMemoria;

const payloadStaff = { sub: "staff1", organizationId: "orgA", role: "editor", rolAplicacion: "JEFE_TERRENO", name: "Capataz Pérez" };
const payloadAnonimo = { sub: "anon1" };

function montar(extra: Record<string, Fila> = {}) {
  fake = crearDbMemoria({
    "qr_tokens/qrA": { activo: true, organizationId: "orgA", proyectoId: "pA", geocerca: { lat: -33.45, lng: -70.66, radioMetros: 100 } },
    "qr_tokens/qrRevocado": { activo: false, organizationId: "orgA", proyectoId: "pA" },
    "qr_tokens/qrRoto": { activo: true, organizationId: "orgA" },
    "trabajadores/tA": { organizationId: "orgA", proyectoId: "pA", nombres: "Ana", apellidos: "Rojas" },
    "trabajadores/tOtroProyecto": { organizationId: "orgA", proyectoId: "pZ", nombres: "Otro", apellidos: "Proyecto" },
    "trabajadores/tB": { organizationId: "orgB", proyectoId: "pA", nombres: "Beto", apellidos: "Ajeno" },
    ...extra,
  });
  m.estado.db = fake.db;
}

const llamar = (cuerpo: unknown, auth: string | null = "Bearer tok") => {
  const headers = new Headers({ "content-type": "application/json" });
  if (auth !== null) headers.set("authorization", auth);
  return POST(
    new Request("http://localhost/api/asistencia/marcar", {
      method: "POST",
      headers,
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );
};

const qr = (extra: Fila = {}) => ({
  metodo: "qr_scan",
  qrToken: "qrA",
  tipo: "entrada",
  trabajadorId: "tA",
  deviceId: "dev1",
  pin: "1234",
  ...extra,
});
const capataz = (extra: Fila = {}) => ({
  metodo: "capataz",
  tipo: "entrada",
  trabajadorId: "tA",
  proyectoId: "pA",
  ...extra,
});

const marcajes = () => [...fake.docs.entries()].filter(([k]) => k.startsWith("organizaciones/orgA/marcajes_asistencia/"));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "proyecto-test";
  montar();
  m.jwt.mockResolvedValue({ payload: payloadAnonimo });
  m.leerVinculo.mockResolvedValue(null);
  m.tocarVinculo.mockResolvedValue(undefined);
  m.vincular.mockResolvedValue(undefined);
  m.pin.mockResolvedValue({ ok: true });
  m.rl.mockResolvedValue({ allowed: true, remaining: 5, resetIn: 1000, limit: 10 });
  m.resumen.mockResolvedValue(undefined);
  m.jornada.mockResolvedValue({});
});

describe("POST /api/asistencia/marcar: sesión y cuerpo", () => {
  it("sin cabecera Authorization: 401 y no se lee nada", async () => {
    const res = await llamar(qr(), null);
    expect(res.status).toBe(401);
    expect(fake.consultas).toHaveLength(0);
    expect(marcajes()).toHaveLength(0);
  });

  it("token inválido o expirado: 401", async () => {
    m.jwt.mockRejectedValue(new Error("JWTExpired detalle-interno"));
    const res = await llamar(qr());
    expect(res.status).toBe(401);
    expect(await res.text()).not.toContain("detalle-interno");
    expect(marcajes()).toHaveLength(0);
  });

  it("cuenta del portal del trabajador: 403 (no es staff)", async () => {
    m.jwt.mockResolvedValue({ payload: { ...payloadAnonimo, portal: true } });
    expect((await llamar(qr())).status).toBe(403);
  });

  it("body que no es JSON: 400", async () => {
    expect((await llamar("{no-es-json")).status).toBe(400);
  });

  it.each([
    ["método inválido", { metodo: "telepatia" }],
    ["sin método", { metodo: undefined }],
    ["tipo inválido", { tipo: "almuerzo" }],
    ["sin tipo", { tipo: undefined }],
    ["sin trabajador", { trabajadorId: undefined }],
    ["trabajador que no es texto", { trabajadorId: 7 }],
  ])("%s: 400 y no se escribe nada", async (_n, cambio) => {
    expect((await llamar({ ...qr(), ...cambio })).status).toBe(400);
    expect(marcajes()).toHaveLength(0);
  });
});

describe("POST /api/asistencia/marcar: método qr_scan", () => {
  it("sin token de QR: 400", async () => {
    expect((await llamar(qr({ qrToken: undefined }))).status).toBe(400);
  });

  it("QR inexistente: 404", async () => {
    expect((await llamar(qr({ qrToken: "nope" }))).status).toBe(404);
  });

  it("QR revocado: 403", async () => {
    expect((await llamar(qr({ qrToken: "qrRevocado" }))).status).toBe(403);
    expect(marcajes()).toHaveLength(0);
  });

  it("QR mal formado (sin proyecto): 422", async () => {
    expect((await llamar(qr({ qrToken: "qrRoto" }))).status).toBe(422);
  });

  it("sin deviceId: 400", async () => {
    expect((await llamar(qr({ deviceId: undefined }))).status).toBe(400);
  });

  it("un teléfono que ya marcó por OTRO trabajador hoy: 403", async () => {
    const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" }).format(new Date());
    montar({
      "organizaciones/orgA/marcajes_asistencia/previo": {
        metodo: "qr_scan",
        deviceId: "dev1",
        fechaISO: hoy,
        trabajadorId: "otraPersona",
      },
    });
    const res = await llamar(qr());
    expect(res.status).toBe(403);
    expect(marcajes()).toHaveLength(1); // solo el previo
  });

  it("sesión ya vinculada a OTRO trabajador: 403 y pide liberar la sesión", async () => {
    m.leerVinculo.mockResolvedValue({ trabajadorId: "otraPersona" });
    const res = await llamar(qr());
    expect(res.status).toBe(403);
    expect((await res.json()).requiereLiberarSesion).toBe(true);
    expect(m.pin).not.toHaveBeenCalled();
    expect(marcajes()).toHaveLength(0);
  });

  it("un PIN antiguo de 4 dígitos sigue marcando asistencia", async () => {
    expect((await llamar(qr())).status).toBe(200);
    expect(m.pin).toHaveBeenCalledWith(expect.any(String), "1234", { admitirPinCorto: true });
  });

  it("sin PIN y sin vínculo: 401 pinRequerido", async () => {
    const res = await llamar(qr({ pin: undefined }));
    expect(res.status).toBe(401);
    expect((await res.json()).pinRequerido).toBe(true);
    expect(marcajes()).toHaveLength(0);
  });

  it.each([
    ["PIN no configurado", { ok: false, pinNoConfigurado: true, error: "x", status: 409 }, 409],
    ["PIN bloqueado", { ok: false, pinBloqueado: true, error: "bloqueado", status: 423 }, 423],
    ["PIN incorrecto", { ok: false, error: "PIN incorrecto", status: 401 }, 401],
  ])("%s: se rechaza y no se vincula la sesión ni se marca", async (_n, resultado, status) => {
    m.pin.mockResolvedValue(resultado);
    const res = await llamar(qr());
    expect(res.status).toBe(status);
    expect(m.vincular).not.toHaveBeenCalled();
    expect(marcajes()).toHaveLength(0);
  });

  it("orden de controles: el trabajador de OTRA organización se rechaza ANTES de probar el PIN (sin oráculo de PIN)", async () => {
    const res = await llamar(qr({ trabajadorId: "tB" }));
    expect(res.status).toBe(404);
    expect(m.pin).not.toHaveBeenCalled();
    expect(marcajes()).toHaveLength(0);
  });

  it("trabajador de otro proyecto: 422 y sin PIN probado", async () => {
    const res = await llamar(qr({ trabajadorId: "tOtroProyecto" }));
    expect(res.status).toBe(422);
    expect(m.pin).not.toHaveBeenCalled();
  });

  it("topes de PIN: se consultan por IP y por trabajador ANTES de probar el PIN", async () => {
    await llamar(qr());
    const claves = m.rl.mock.calls.map((c) => c[0] as string);
    expect(claves.some((k) => k.startsWith("asistencia-pin-ip:"))).toBe(true);
    expect(claves).toContain("asistencia-pin-trab:tA");
    expect(m.rl.mock.invocationCallOrder[0]).toBeLessThan(m.pin.mock.invocationCallOrder[0]);
  });

  it.each([
    ["la IP", "asistencia-pin-ip:"],
    ["el trabajador", "asistencia-pin-trab:"],
  ])("tope de PIN superado por %s: 429 con Retry-After, sin probar el PIN ni marcar", async (_n, prefijo) => {
    m.rl.mockImplementation(async (clave: string) => ({
      allowed: !clave.startsWith(prefijo),
      remaining: 0,
      resetIn: 30_000,
      limit: 10,
    }));
    const res = await llamar(qr());
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.vincular).not.toHaveBeenCalled();
    expect(marcajes()).toHaveLength(0);
  });

  it("con la sesión ya vinculada no se gasta tope de PIN (no hay intento de PIN)", async () => {
    m.leerVinculo.mockResolvedValue({ trabajadorId: "tA" });
    const res = await llamar(qr({ pin: undefined }));
    expect(res.status).toBe(200);
    expect(m.rl).not.toHaveBeenCalled();
    expect(m.pin).not.toHaveBeenCalled();
  });

  it.each(["inactivo", "finiquitado", "suspendido"])(
    "ficha en estado «%s»: el QR responde 404 y no prueba el PIN",
    async (estado) => {
      montar({ "trabajadores/tA": { organizationId: "orgA", proyectoId: "pA", nombres: "Ana", apellidos: "Rojas", estado } });
      const res = await llamar(qr());
      expect(res.status).toBe(404);
      expect(m.pin).not.toHaveBeenCalled();
      expect(marcajes()).toHaveLength(0);
    },
  );

  it.each(["activo", "licencia"])("ficha en estado «%s»: el QR sigue permitido", async (estado) => {
    montar({ "trabajadores/tA": { organizationId: "orgA", proyectoId: "pA", nombres: "Ana", apellidos: "Rojas", estado } });
    expect((await llamar(qr())).status).toBe(200);
  });

  it("camino feliz: org y proyecto salen del QR (no del body), nombre de la nómina, reloj del servidor y sesión vinculada", async () => {
    const res = await llamar(
      qr({ organizationId: "orgB", proyectoId: "pZ", trabajadorNombre: "Nombre Inventado", timestamp: 1, fechaISO: "2000-01-01" }),
    );
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({
      organizationId: "orgA",
      proyectoId: "pA",
      trabajadorId: "tA",
      trabajadorNombre: "Ana Rojas",
      tipo: "entrada",
      metodo: "qr_scan",
      hashPrevio: "GENESIS",
      evidenciaIdentidad: "pin",
      sesionVinculadaUid: "anon1",
      estado: "valido",
    });
    expect(cuerpo.timestamp).toBeGreaterThan(1_700_000_000_000); // reloj del servidor, no el del body
    expect(cuerpo.fechaISO).not.toBe("2000-01-01");
    expect(m.vincular).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ organizationId: "orgA", uid: "anon1", trabajadorId: "tA" }));
    expect(m.tocarVinculo).toHaveBeenCalled();
    expect(marcajes()).toHaveLength(1);
    expect(fake.escriturasEn("organizaciones/orgB")).toHaveLength(0);
    // Auditoría y resumen de jornada con la organización correcta.
    expect(fake.escriturasEn("organizaciones/orgA/audit_log_asistencia")).toHaveLength(1);
    expect(m.resumen).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "orgA", proyectoId: "pA", trabajadorId: "tA" }));
  });

  it("el hash cumple la fórmula de la cadena y el siguiente marcaje enlaza con el anterior", async () => {
    const primero = await (await llamar(qr())).json();
    const esperado = createHash("sha256")
      .update(`GENESIS|tA|entrada|pA|orgA|${primero.timestamp}`)
      .digest("hex");
    expect(primero.hash).toBe(esperado);
    expect(fake.docs.get("organizaciones/orgA/asistencia_tails/tA")).toMatchObject({ hash: primero.hash });

    m.leerVinculo.mockResolvedValue({ trabajadorId: "tA" }); // ya vinculada: sin PIN
    const segundo = await (await llamar(qr({ tipo: "salida", deviceId: "dev1" }))).json();
    expect(segundo.hashPrevio).toBe(primero.hash);
    expect(segundo.evidenciaIdentidad).toBe("sesion_vinculada");
    expect(m.pin).toHaveBeenCalledTimes(1);
  });

  it("geocerca: marca dentro/fuera según la distancia", async () => {
    const dentro = await (await llamar(qr({ geolocalizacion: { lat: -33.45, lng: -70.66 } }))).json();
    expect(dentro).toMatchObject({ dentroGeocerca: true });
    m.leerVinculo.mockResolvedValue({ trabajadorId: "tA" });
    const fuera = await (await llamar(qr({ tipo: "salida", geolocalizacion: { lat: -33.5, lng: -70.66 } }))).json();
    expect(fuera.dentroGeocerca).toBe(false);
    expect(fuera.distanciaMetros).toBeGreaterThan(1000);
  });

  it("si el resumen de jornada falla después de guardar, responde 200 y deja una sola marca", async () => {
    m.resumen.mockRejectedValue(new Error("resumen caído"));
    const res = await llamar(qr());
    expect(res.status).toBe(200);
    expect(marcajes()).toHaveLength(1);
  });

  it("fallo al escribir: 500 sin filtrar el detalle", async () => {
    fake.db.runTransaction = async () => {
      throw new Error("firestore: secreto-interno");
    };
    const res = await llamar(qr());
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secreto-interno");
  });
});

describe("POST /api/asistencia/marcar: métodos capataz y manual_supervisor", () => {
  beforeEach(() => {
    m.jwt.mockResolvedValue({ payload: payloadStaff });
  });

  it("sin organización en el token: 403", async () => {
    m.jwt.mockResolvedValue({ payload: { sub: "staff1", role: "editor" } });
    expect((await llamar(capataz())).status).toBe(403);
    expect(marcajes()).toHaveLength(0);
  });

  it("rol de solo lectura: 403", async () => {
    m.jwt.mockResolvedValue({ payload: { ...payloadStaff, role: "lector" } });
    expect((await llamar(capataz())).status).toBe(403);
    expect(marcajes()).toHaveLength(0);
  });

  it.each(["CLIENTE", "ITO", "CONTADOR", "BODEGUERO", "PRESUPUESTADOR", "SUBCONTRATISTA"])(
    "rol %s no puede marcar a nombre de otro: 403 y no se escribe",
    async (rol) => {
      m.jwt.mockResolvedValue({ payload: { ...payloadStaff, rolAplicacion: rol } });
      expect((await llamar(capataz())).status).toBe(403);
      expect(marcajes()).toHaveLength(0);
    },
  );

  it("sin rol de aplicación (y sin ser dueño): 403", async () => {
    m.jwt.mockResolvedValue({ payload: { ...payloadStaff, rolAplicacion: undefined } });
    expect((await llamar(capataz())).status).toBe(403);
  });

  it("dueño con token antiguo sin rol de aplicación sí puede", async () => {
    m.jwt.mockResolvedValue({ payload: { ...payloadStaff, role: "owner", rolAplicacion: undefined } });
    expect((await llamar(capataz())).status).toBe(200);
  });

  it("manual_supervisor sin motivo: 400", async () => {
    expect((await llamar(capataz({ metodo: "manual_supervisor" }))).status).toBe(400);
    expect((await llamar(capataz({ metodo: "manual_supervisor", motivoManual: "   " }))).status).toBe(400);
    expect(marcajes()).toHaveLength(0);
  });

  it("el motivo manual se corta a 500 caracteres", async () => {
    const res = await llamar(capataz({ metodo: "manual_supervisor", motivoManual: "x".repeat(2000) }));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { motivoManual: string }).motivoManual).toHaveLength(500);
  });

  it("sin proyecto: 400", async () => {
    expect((await llamar(capataz({ proyectoId: undefined }))).status).toBe(400);
  });

  it("camino feliz capataz: organización del token (no del body), validadoPor del token, sin PIN", async () => {
    const res = await llamar(capataz({ organizationId: "orgB" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      organizationId: "orgA",
      validadoPor: "staff1",
      validadoPorNombre: "Capataz Pérez",
      evidenciaIdentidad: "rol_autorizado",
      sesionVinculadaUid: null,
    });
    expect(m.pin).not.toHaveBeenCalled();
    expect(m.leerVinculo).not.toHaveBeenCalled();
    expect(fake.escriturasEn("organizaciones/orgB")).toHaveLength(0);
  });

  it("manual_supervisor queda con rol de auditoría rrhh y motivo manual", async () => {
    const res = await llamar(capataz({ metodo: "manual_supervisor", motivoManual: "Olvidó marcar" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ metodo: "manual_supervisor", motivoManual: "Olvidó marcar" });
    expect(fake.escriturasEn("organizaciones/orgA/audit_log_asistencia")[0].data).toMatchObject({ rolUsuario: "rrhh" });
  });

  it("aislamiento: un trabajador de OTRA organización responde 404 y no se marca", async () => {
    const res = await llamar(capataz({ trabajadorId: "tB" }));
    expect(res.status).toBe(404);
    expect(marcajes()).toHaveLength(0);
    expect(fake.escriturasEn("organizaciones/orgA/asistencia_tails")).toHaveLength(0);
  });

  it("aislamiento: un proyecto distinto al del trabajador responde 422", async () => {
    const res = await llamar(capataz({ proyectoId: "pOtraOrg" }));
    expect(res.status).toBe(422);
    expect(marcajes()).toHaveLength(0);
  });

  it("trabajador inexistente: 404", async () => {
    expect((await llamar(capataz({ trabajadorId: "fantasma" }))).status).toBe(404);
  });
});
