/**
 * /api/portal/derechos-arcop (GET, POST): solicitudes de Rectificación y
 * Oposición. Verifica sesión, que se lean solo las del trabajador de la sesión,
 * fechas en cualquier forma, validación y que lo que se guarda y a quién se avisa
 * salga de la sesión y de la ficha, no del cuerpo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { dbFalsa } from "@/lib/portal/perfil/__tests__/dbFalsa";

const { verificarSesionPortal, notificar, avisarFalla, estado, correoAdmin, notificarCampana } = vi.hoisted(() => ({
  notificarCampana: vi.fn(),
  verificarSesionPortal: vi.fn(),
  correoAdmin: vi.fn(async (): Promise<string | null> => null),
  notificar: vi.fn(),
  avisarFalla: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({
  notificarSolicitudArcopRecibida: notificar,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla }));
vi.mock("@/lib/services/email/adminOrganizacion", () => ({ correoAdministradorOrganizacion: correoAdmin }));
vi.mock("@/lib/utils/appOrigin", () => ({
  resolverAppOrigin: () => "https://app.test",
}));

vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: notificarCampana }));

import { GET, POST } from "../route";

const SESION = {
  ok: true,
  sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" },
};
const get = () =>
  GET(
    new NextRequest("http://localhost/api/portal/derechos-arcop", {
      headers: { Authorization: "Bearer t" },
    }),
  );
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/derechos-arcop", {
      method: "POST",
      headers: {
        Authorization: "Bearer t",
        "content-type": "application/json",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

/**
 * El límite de solicitudes (10/min) es por trabajador y vive en memoria: las pruebas
 * nuevas usan un trabajador propio para no agotar el del resto. Su ficha se clona de trab1.
 */
const conTrabajador = (id: string) => {
  verificarSesionPortal.mockResolvedValue({ ok: true, sesion: { ...SESION.sesion, trabajadorId: id } });
  return id;
};

const FICHA = { organizationId: "orgA", nombres: "Ana", apellidos: "Soto", rut: "12.345.678-5" };
const DETALLE = "Mi dirección registrada es la antigua, me mudé en marzo.";
let fake: ReturnType<typeof dbFalsa>;

function montar(
  extra: Record<string, Record<string, Record<string, unknown>>> = {},
) {
  fake = dbFalsa({
    trabajadores: {
      trab1: {
        organizationId: "orgA",
        nombres: "Ana",
        apellidos: "Soto",
        rut: "12.345.678-5",
      },
    },
    organizaciones: { orgA: { nombre: "Alfa", emailRrhh: "rrhh@alfa.cl" } },
    solicitudes_arcop: {},
    ...extra,
  });
  estado.db = fake.db;
}

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  notificar.mockResolvedValue(undefined);
  notificarCampana.mockResolvedValue({ creada: true });
  avisarFalla.mockResolvedValue({ alertaNueva: true, correoEnviado: true });
  montar();
});

describe("GET /api/portal/derechos-arcop", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    expect((await get()).status).toBe(401);
    expect(fake.consultas).toHaveLength(0);
  });

  it("filtra por la organización y el trabajador de la sesión, y no cachea", async () => {
    montar({
      solicitudes_arcop: {
        s1: {
          organizationId: "orgA",
          trabajadorId: "trab1",
          derecho: "rectificacion",
          detalle: "uno",
          estado: "pendiente",
          creadoEn: { toDate: () => new Date("2026-10-01T12:00:00Z") },
        },
        s2: {
          organizationId: "orgA",
          trabajadorId: "otro",
          derecho: "oposicion",
          detalle: "ajena",
          estado: "pendiente",
          creadoEn: { toDate: () => new Date("2026-10-02T12:00:00Z") },
        },
        s3: {
          organizationId: "orgB",
          trabajadorId: "trab1",
          derecho: "oposicion",
          detalle: "otra empresa",
          estado: "pendiente",
          creadoEn: { toDate: () => new Date("2026-10-03T12:00:00Z") },
        },
      },
    });
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const { solicitudes } = await r.json();
    expect(solicitudes.map((s: { id: string }) => s.id)).toEqual(["s1"]);
    expect(fake.consultas[0].filtros).toEqual([
      ["organizationId", "orgA"],
      ["trabajadorId", "trab1"],
    ]);
  });

  it("la fecha sale ISO aunque creadoEn venga como Timestamp serializado, ms o falte", async () => {
    montar({
      solicitudes_arcop: {
        a: {
          organizationId: "orgA",
          trabajadorId: "trab1",
          derecho: "rectificacion",
          detalle: "a",
          estado: "pendiente",
          creadoEn: {
            _seconds: Date.UTC(2026, 9, 5, 12) / 1000,
            _nanoseconds: 0,
          },
        },
        b: {
          organizationId: "orgA",
          trabajadorId: "trab1",
          derecho: "rectificacion",
          detalle: "b",
          estado: "pendiente",
          creadoEn: Date.UTC(2026, 9, 6, 12),
        },
        c: {
          organizationId: "orgA",
          trabajadorId: "trab1",
          derecho: "rectificacion",
          detalle: "c",
          estado: "pendiente",
        },
      },
    });
    const { solicitudes } = await (await get()).json();
    expect(solicitudes).toHaveLength(3);
    for (const s of solicitudes)
      expect(Number.isNaN(new Date(s.fechaSolicitud).getTime())).toBe(false);
  });
});

describe("POST /api/portal/derechos-arcop", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    expect(
      (await post({ derecho: "rectificacion", detalle: DETALLE })).status,
    ).toBe(401);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("solo tramita Rectificación, Cancelación y Oposición", async () => {
    // Acceso y Portabilidad no pasan por acá: se sirven al instante en
    // /api/portal/mis-datos. Cancelación sí, porque exige decisión del
    // Responsable (obligaciones legales de conservación).
    const r = await post({ derecho: "acceso", detalle: DETALLE });
    expect(r.status).toBe(400);
    expect(
      (await post({ derecho: "portabilidad", detalle: DETALLE })).status,
    ).toBe(400);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("acepta Cancelación y la guarda como cualquier otra solicitud", async () => {
    const r = await post({
      derecho: "cancelacion",
      detalle: "Quiero que eliminen mis datos personales.",
    });
    expect(r.status).toBe(200);
    expect(fake.escrituras).toHaveLength(1);
    expect(fake.escrituras[0].data).toMatchObject({
      derecho: "cancelacion",
      estado: "pendiente",
    });
    expect(notificar).toHaveBeenCalledTimes(1);
  });

  it("pide un detalle de al menos 10 letras", async () => {
    expect(
      (await post({ derecho: "oposicion", detalle: "corto" })).status,
    ).toBe(400);
    expect((await post("no es json")).status).toBe(400);
  });

  it("guarda con los ids de la sesión (no los del cuerpo), toma nombre y RUT de la ficha y avisa a RRHH", async () => {
    const r = await post({
      derecho: "rectificacion",
      detalle: DETALLE,
      campoObjetado: "dirección",
      trabajadorId: "trab2",
      organizationId: "orgB",
      trabajadorRut: "99.999.999-9",
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(fake.escrituras).toHaveLength(1);
    const [e] = fake.escrituras;
    expect(e.col).toBe("solicitudes_arcop");
    expect(e.data).toMatchObject({
      organizationId: "orgA",
      trabajadorId: "trab1",
      trabajadorRut: "12.345.678-5",
      trabajadorNombre: "Ana Soto",
      derecho: "rectificacion",
      campoObjetado: "dirección",
      estado: "pendiente",
    });
    expect(notificar).toHaveBeenCalledTimes(1);
    const aviso = notificar.mock.calls[0][0];
    expect(aviso.destinatario).toBe("rrhh@alfa.cl");
    // La fecha límite va en formato chileno dd-mm-aaaa, no en el de la máquina del servidor.
    expect(aviso.fechaLimiteTexto).toMatch(/^\d{2}-\d{2}-\d{4}$/);
  });

  it("la solicitud queda guardada aunque falle el correo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    notificar.mockRejectedValue(new Error("smtp caído"));
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(fake.escrituras).toHaveLength(1);
  });

  it("si la organización no tiene correo de RRHH deja una alerta crítica y la solicitud queda guardada", async () => {
    const t = conTrabajador("trab-sin-correo");
    montar({ trabajadores: { [t]: FICHA }, organizaciones: { orgA: { nombre: "Alfa", emailRrhh: "  ", emailContacto: "" } } });
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(fake.escrituras).toHaveLength(1);
    expect(notificar).not.toHaveBeenCalled();
    expect(avisarFalla).toHaveBeenCalledTimes(1);
    const alerta = avisarFalla.mock.calls[0][0];
    expect(alerta.gravedad).toBe("critica");
    expect(alerta.origen).toBe("arcop-aviso");
    // Sin datos personales del trabajador en la alerta.
    const texto = JSON.stringify(alerta);
    for (const dato of ["12.345.678-5", "Ana", "Soto", DETALLE]) expect(texto).not.toContain(dato);
  });

  it("usa el correo de contacto cuando no hay correo de RRHH, ignorando campos vacíos", async () => {
    const t = conTrabajador("trab-contacto");
    montar({ trabajadores: { [t]: FICHA }, organizaciones: { orgA: { nombre: "Alfa", emailRrhh: "", emailContacto: "contacto@alfa.cl" } } });
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(notificar.mock.calls[0][0].destinatario).toBe("contacto@alfa.cl");
    expect(avisarFalla).not.toHaveBeenCalled();
  });

  it("sin ningún correo de RRHH avisa a un administrador de la empresa (el plazo de 30 días corre igual)", async () => {
    const t = conTrabajador("trab-respaldo-admin");
    montar({ trabajadores: { [t]: FICHA }, organizaciones: { orgA: { nombre: "Alfa", members: { uid1: "owner" } } } });
    correoAdmin.mockResolvedValueOnce("admin@alfa.cl");
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(notificar).toHaveBeenCalledTimes(1);
    expect(notificar.mock.calls[0][0].destinatario).toBe("admin@alfa.cl");
    expect(avisarFalla).not.toHaveBeenCalled();
  });

  it("si el correo falla, deja una alerta crítica y no rompe la solicitud", async () => {
    const t = conTrabajador("trab-correo-falla");
    montar({ trabajadores: { [t]: FICHA } });
    const espia = vi.spyOn(console, "error").mockImplementation(() => {});
    notificar.mockRejectedValue(new Error("smtp caído: rrhh@alfa.cl"));
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(avisarFalla).toHaveBeenCalledTimes(1);
    const alerta = avisarFalla.mock.calls[0][0];
    expect(alerta.gravedad).toBe("critica");
    // La alerta no arrastra el mensaje del error (puede traer un correo) ni datos del trabajador.
    const texto = JSON.stringify(alerta);
    for (const dato of ["rrhh@alfa.cl", "12.345.678-5", "Ana", "Soto", DETALLE]) expect(texto).not.toContain(dato);
    espia.mockRestore();
  });

  it("si avisarFalla rechaza, la solicitud igual responde 200", async () => {
    conTrabajador("trab-alerta-falla");
    montar({ trabajadores: { "trab-alerta-falla": FICHA }, organizaciones: { orgA: { nombre: "Alfa" } } });
    avisarFalla.mockRejectedValue(new Error("sin red"));
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect(fake.escrituras).toHaveLength(1);
  });

  it("404 si la ficha no existe", async () => {
    montar({ trabajadores: {} });
    expect(
      (await post({ derecho: "oposicion", detalle: DETALLE })).status,
    ).toBe(404);
    expect(fake.escrituras).toHaveLength(0);
  });
});

describe("POST /api/portal/derechos-arcop: aviso en la campana", () => {
  const DATOS = ["Ana", "Soto", "12.345.678-5", "rrhh@alfa.cl", "dirección registrada", "marzo"];

  it("crea la notificación para SUPER_ADMIN / ADMIN / RRHH con el enlace de ARCOP, sin datos personales", async () => {
    conTrabajador("trab-arcop-roles");
    montar({ trabajadores: { "trab-arcop-roles": { ...FICHA } } });
    const r = await post({ derecho: "rectificacion", detalle: DETALLE, campoObjetado: "dirección", organizationId: "orgB" });
    expect(r.status).toBe(200);
    expect(notificarCampana).toHaveBeenCalledTimes(1);
    const n = notificarCampana.mock.calls[0][0];
    expect(n.organizationId).toBe("orgA");
    expect(n.audiencia).toEqual({ roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] });
    expect(n.enlace).toBe("/dashboard/rrhh/derechos-arcop");
    expect(n.titulo).toBe("Nueva solicitud de derechos ARCOP recibida");
    const serializado = JSON.stringify(n);
    for (const dato of DATOS) expect(serializado).not.toContain(dato);
  });

  it("la clave de idempotencia sale del id de la solicitud y es estable", async () => {
    conTrabajador("trab-arcop-clave");
    montar({ trabajadores: { "trab-arcop-clave": { ...FICHA } } });
    await post({ derecho: "oposicion", detalle: DETALLE });
    await post({ derecho: "oposicion", detalle: DETALLE });
    const claves = notificarCampana.mock.calls.map((c) => c[0].claveUnica);
    expect(claves).toEqual(["solicitud_arcop_recibida:orgA:nuevo1", "solicitud_arcop_recibida:orgA:nuevo1"]);
  });

  it("si la campana falla la solicitud queda guardada, responde 200 y el log no trae datos personales", async () => {
    conTrabajador("trab-arcop-falla");
    montar({ trabajadores: { "trab-arcop-falla": { ...FICHA } } });
    const errores = vi.spyOn(console, "error").mockImplementation(() => {});
    notificarCampana.mockRejectedValue(
      Object.assign(new Error("fallo con Ana Soto 12.345.678-5 rrhh@alfa.cl"), { code: "unavailable" }),
    );
    const r = await post({ derecho: "oposicion", detalle: DETALLE });
    expect(r.status).toBe(200);
    expect((await r.json()).ok).toBe(true);
    expect(fake.escrituras.some((e) => e.col === "solicitudes_arcop")).toBe(true);
    const log = JSON.stringify(errores.mock.calls);
    expect(log).toContain("unavailable");
    for (const dato of [...DATOS, "fallo con"]) expect(log).not.toContain(dato);
    errores.mockRestore();
  });
});
