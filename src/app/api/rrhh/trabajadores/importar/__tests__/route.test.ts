import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type Doc = { data: () => { rut?: unknown } };

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  auditoria: vi.fn(),
  coleccion: vi.fn(),
  donde: vi.fn(),
  doc: vi.fn(),
  get: vi.fn(),
  tras: vi.fn(),
  set: vi.fn(),
  commit: vi.fn(),
  batch: vi.fn(),
  getAll: vi.fn(),
  docGet: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    const consulta = {
      select: () => consulta,
      limit: () => consulta,
      get: m.get,
      startAfter: (d: unknown) => ({ get: () => m.tras(d) }),
    };
    return {
      collection: (nombre: string) => {
        m.coleccion(nombre);
        return {
          where: (...args: unknown[]) => {
            m.donde(...args);
            return consulta;
          },
          doc: (id: string) => {
            m.doc(nombre, id);
            return nombre === "proyectos" ? { id, get: () => m.docGet(nombre, id) } : { id };
          },
        };
      },
      getAll: (...refs: unknown[]) => m.getAll(...refs),
      batch: () => {
        m.batch();
        return { set: m.set, commit: m.commit };
      },
    };
  },
  adminAuth: () => ({}),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
  Timestamp: { fromDate: (d: Date) => ({ __ts: d.toISOString() }) },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const MAPEO = {
  rut: "RUT",
  nombres: "Nombres",
  apellidos: "Apellidos",
  cargo: "Cargo",
  tipoContrato: "Contrato",
  fechaIngreso: "Ingreso",
  sueldoBase: "Sueldo",
  afp: "AFP",
  prevision: "Prev",
  mutual: "Mutual",
};

/** Calcula el dígito verificador (módulo 11) para fabricar RUTs válidos. */
function rutValido(cuerpo: number): string {
  let suma = 0;
  let factor = 2;
  for (const d of String(cuerpo).split("").reverse()) {
    suma += Number(d) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const r = 11 - (suma % 11);
  const dv = r === 11 ? "0" : r === 10 ? "K" : String(r);
  return `${cuerpo}-${dv}`;
}

const fila = (rut: string, extra: Record<string, unknown> = {}) => ({
  RUT: rut,
  Nombres: "Ana",
  Apellidos: "Pérez",
  Cargo: "Carpintero",
  Contrato: "indefinido",
  Ingreso: "2020-03-15",
  Sueldo: "650000",
  AFP: "Habitat",
  Prev: "fonasa",
  Mutual: "achs",
  ...extra,
});

const llamar = (cuerpo: unknown) =>
  POST(
    new NextRequest("http://localhost/api/rrhh/trabajadores/importar", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

const RUT_A = rutValido(12345678);
const RUT_B = rutValido(11222333);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.get.mockResolvedValue({ docs: [] as Doc[] });
  m.tras.mockResolvedValue({ docs: [] as Doc[] });
  m.commit.mockResolvedValue(undefined);
  m.auditoria.mockResolvedValue(undefined);
  // Por defecto ninguna ficha existe aún: getAll devuelve un snapshot vacío por ref.
  m.getAll.mockImplementation(async (...refs: unknown[]) =>
    refs.map(() => ({ exists: false, data: () => undefined })),
  );
  // Las obras "obra1" son de org1; cualquier otra no existe.
  m.docGet.mockImplementation(async (nombre: string, id: string) =>
    nombre === "proyectos" && id === "obra1"
      ? { exists: true, data: () => ({ organizationId: "org1" }) }
      : { exists: false, data: () => undefined },
  );
});

describe("POST /api/rrhh/trabajadores/importar", () => {
  it("solo SUPER_ADMIN, ADMIN y RRHH cargan nómina", async () => {
    await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "RRHH"]);
  });

  it("sin permiso: responde con el estado de la sesión y no toca Firestore", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(res.status).toBe(403);
    expect(m.coleccion).not.toHaveBeenCalled();
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("cuerpo que no es JSON: 400", async () => {
    const res = await llamar("{no-json");
    expect(res.status).toBe(400);
    expect(m.coleccion).not.toHaveBeenCalled();
  });

  it.each([
    ["sin filas", { mapeo: MAPEO }],
    ["filas vacías", { filas: [], mapeo: MAPEO }],
    ["filas que no es arreglo", { filas: "x", mapeo: MAPEO }],
  ])("rechaza %s con 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.coleccion).not.toHaveBeenCalled();
  });

  it("más de 5000 filas: 400 y no lee ni escribe", async () => {
    const filas = Array.from({ length: 5001 }, () => ({}));
    const res = await llamar({ filas, mapeo: MAPEO });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("5000");
    expect(m.coleccion).not.toHaveBeenCalled();
  });

  it("exactamente 5000 filas se acepta", async () => {
    const filas = Array.from({ length: 5000 }, () => ({}));
    const res = await llamar({ filas, mapeo: MAPEO, dryRun: true });
    expect(res.status).toBe(200);
  });

  it.each(["rut", "nombres", "apellidos", "sueldoBase"])(
    "mapeo sin la columna obligatoria %s: 400",
    async (campo) => {
      const res = await llamar({ filas: [fila(RUT_A)], mapeo: { ...MAPEO, [campo]: "" } });
      expect(res.status).toBe(400);
      expect(m.coleccion).not.toHaveBeenCalled();
    },
  );

  it("sin mapeo: 400", async () => {
    const res = await llamar({ filas: [fila(RUT_A)] });
    expect(res.status).toBe(400);
  });

  it("consulta la nómina existente por la organización del token", async () => {
    await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO, organizationId: "orgAjena" });
    expect(m.donde).toHaveBeenCalledWith("organizationId", "==", "org1");
    expect(m.donde).not.toHaveBeenCalledWith("organizationId", "==", "orgAjena");
  });

  it("ignora una organización enviada en el cuerpo al escribir", async () => {
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO, organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.set).toHaveBeenCalledTimes(1);
    expect(m.set.mock.calls[0][1]).toEqual(expect.objectContaining({ organizationId: "org1" }));
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "org1" }));
  });

  it("modo simulación: devuelve el plan sin escribir ni auditar", async () => {
    const res = await llamar({
      filas: [fila(RUT_A), fila("12345678-9")],
      mapeo: MAPEO,
      dryRun: true,
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual(
      expect.objectContaining({ dryRun: true, aCrear: 1, yaExistentes: 0, totalFilas: 2 }),
    );
    expect(body.errores).toHaveLength(1);
    expect(m.batch).not.toHaveBeenCalled();
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("carga feliz: el id del documento es el RUT normalizado y escribe con merge", async () => {
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual(expect.objectContaining({ creados: 1, omitidos: 0, totalFilas: 1, errores: [] }));
    expect(m.doc).toHaveBeenCalledWith("trabajadores", RUT_A);
    const [ref, datos, opciones] = m.set.mock.calls[0];
    expect(ref).toEqual({ id: RUT_A });
    expect(opciones).toEqual({ merge: true });
    expect(datos).toEqual(
      expect.objectContaining({
        rut: RUT_A,
        nombres: "Ana",
        apellidos: "Pérez",
        cargoId: "Carpintero",
        tipoContrato: "indefinido",
        sueldoBase: 650000,
        estado: "activo",
        creadoPorImportacion: true,
        creadoPor: "u1",
        importadoEn: "SERVER_TS",
      }),
    );
    expect(m.commit).toHaveBeenCalledTimes(1);
  });

  it("la fecha de ingreso es la del archivo, a mediodía UTC", async () => {
    await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(m.set.mock.calls[0][1].fechaIngreso).toEqual({ __ts: "2020-03-15T12:00:00.000Z" });
  });

  it("acepta RUT con puntos y lo guarda normalizado", async () => {
    const [cuerpo, dv] = RUT_A.split("-");
    const conPuntos = `${cuerpo.slice(0, 2)}.${cuerpo.slice(2, 5)}.${cuerpo.slice(5)}-${dv}`;
    await llamar({ filas: [fila(conPuntos)], mapeo: MAPEO });
    expect(m.set.mock.calls[0][1].rut).toBe(RUT_A);
  });

  it("el proyecto es opcional: sin proyectoId no se escribe el campo", async () => {
    await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(m.set.mock.calls[0][1]).not.toHaveProperty("proyectoId");
  });

  it("con proyectoId (recortado) se asigna a los trabajadores y a la auditoría", async () => {
    await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO, proyectoId: "  obra1  " });
    expect(m.set.mock.calls[0][1].proyectoId).toBe("obra1");
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({ valorNuevo: expect.objectContaining({ proyectoId: "obra1" }) }),
    );
  });

  it("una obra de otra empresa o inexistente se rechaza y no se escribe nada", async () => {
    m.docGet.mockImplementation(async () => ({ exists: true, data: () => ({ organizationId: "org-otra" }) }));
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO, proyectoId: "obraAjena" });
    expect(res.status).toBe(422);
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();

    m.docGet.mockImplementation(async () => ({ exists: false, data: () => undefined }));
    const res2 = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO, proyectoId: "no-existe" });
    expect(res2.status).toBe(422);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("RUT con dígito verificador inválido: fila con error y no se escribe", async () => {
    const res = await llamar({ filas: [fila("12345678-9")], mapeo: MAPEO });
    const body = await res.json();
    expect(body.creados).toBe(0);
    expect(body.errores).toEqual([expect.objectContaining({ fila: 2, campo: "rut" })]);
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
    expect(body.mensaje).toContain("Ninguna fila");
  });

  it("RUT vacío: error de RUT", async () => {
    const res = await llamar({ filas: [fila("")], mapeo: MAPEO });
    const body = await res.json();
    expect(body.errores[0]).toEqual(expect.objectContaining({ campo: "rut", mensaje: "Falta el RUT." }));
  });

  it("filas inválidas no impiden cargar las válidas y se informan con su número de línea", async () => {
    const res = await llamar({
      filas: [
        fila(RUT_A),
        fila(rutValido(14258963), { Nombres: "" }),
        fila(rutValido(15369874), { Sueldo: "abc" }),
        fila(rutValido(16471258), { Ingreso: "2020-02-31" }),
        fila(rutValido(17582369), { Contrato: "esclavitud" }),
      ],
      mapeo: MAPEO,
    });
    const body = await res.json();
    expect(body.creados).toBe(1);
    expect(body.totalFilas).toBe(5);
    expect(body.errores.map((e: { fila: number; campo: string }) => [e.fila, e.campo])).toEqual([
      [3, "nombres"],
      [4, "sueldoBase"],
      [5, "fechaIngreso"],
      [6, "tipoContrato"],
    ]);
    expect(m.set).toHaveBeenCalledTimes(1);
  });

  it("rechaza sueldo negativo y fecha de ingreso futura", async () => {
    const res = await llamar({
      filas: [
        fila(RUT_A, { Sueldo: "-100" }),
        fila(RUT_B, { Ingreso: "2999-01-01" }),
      ],
      mapeo: MAPEO,
    });
    const body = await res.json();
    expect(body.creados).toBe(0);
    expect(body.errores.map((e: { campo: string }) => e.campo)).toEqual(["sueldoBase", "fechaIngreso"]);
  });

  it("duplicados dentro del archivo: se crea una sola vez y el repetido se omite", async () => {
    const res = await llamar({ filas: [fila(RUT_A), fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(body.creados).toBe(1);
    expect(body.omitidos).toBe(1);
    expect(m.set).toHaveBeenCalledTimes(1);
  });

  it("RUT ya existente en la organización (guardado con puntos): se omite, no se duplica", async () => {
    const [cuerpo, dv] = RUT_A.split("-");
    const conPuntos = `${cuerpo.slice(0, 2)}.${cuerpo.slice(2, 5)}.${cuerpo.slice(5)}-${dv}`;
    m.get.mockResolvedValue({ docs: [{ data: () => ({ rut: conPuntos }) }] });
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(body.creados).toBe(0);
    expect(body.omitidos).toBe(1);
    expect(body.mensaje).toContain("ya estaban cargados");
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("documentos existentes sin RUT string se ignoran", async () => {
    m.get.mockResolvedValue({
      docs: [{ data: () => ({ rut: 123 }) }, { data: () => ({}) }, { data: () => ({ rut: "" }) }],
    });
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect((await res.json()).creados).toBe(1);
  });

  it("pagina la nómina existente: un RUT de la segunda página también cuenta", async () => {
    const primera = Array.from({ length: 1000 }, (_, i) => ({
      data: () => ({ rut: rutValido(20000000 + i) }),
    }));
    m.get.mockResolvedValue({ docs: primera });
    m.tras.mockResolvedValue({ docs: [{ data: () => ({ rut: RUT_A }) }] });
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(m.tras).toHaveBeenCalledTimes(1);
    expect(m.tras).toHaveBeenCalledWith(primera[999]);
    expect(body.creados).toBe(0);
    expect(body.omitidos).toBe(1);
  });

  it("no pisa la ficha de otra organización con el mismo RUT", async () => {
    m.getAll.mockImplementation(async (...refs: unknown[]) =>
      refs.map((r) => {
        const id = (r as { id: string }).id;
        return id === RUT_A
          ? { exists: true, data: () => ({ organizationId: "orgAjena" }) }
          : { exists: false, data: () => undefined };
      }),
    );
    const res = await llamar({ filas: [fila(RUT_A), fila(rutValido(30000007))], mapeo: MAPEO });
    const body = await res.json();
    expect(body.creados).toBe(1);
    expect(body.conflictos).toBe(1);
    // Solo se escribe la fila propia; la ajena no se toca.
    expect(m.set).toHaveBeenCalledTimes(1);
    expect((m.set.mock.calls[0][0] as { id: string }).id).not.toBe(RUT_A);
    // No se revela de quién es la ficha.
    expect(JSON.stringify(body)).not.toContain("orgAjena");
  });

  it("una ficha existente de la MISMA organización sí se completa (merge)", async () => {
    m.getAll.mockImplementation(async (...refs: unknown[]) =>
      refs.map(() => ({ exists: true, data: () => ({ organizationId: "org1" }) })),
    );
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(body.creados).toBe(1);
    expect(body.conflictos).toBeUndefined();
  });

  it("escribe en lotes de 400", async () => {
    const filas = Array.from({ length: 401 }, (_, i) => fila(rutValido(30000000 + i)));
    const res = await llamar({ filas, mapeo: MAPEO });
    expect((await res.json()).creados).toBe(401);
    expect(m.batch).toHaveBeenCalledTimes(2);
    expect(m.commit).toHaveBeenCalledTimes(2);
    expect(m.set).toHaveBeenCalledTimes(401);
  });

  it("auditoría en camino feliz con actor, rol y conteos", async () => {
    await llamar({
      filas: [fila(RUT_A), fila("12345678-9"), fila(RUT_A)],
      mapeo: MAPEO,
    });
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "trabajadores",
        accion: "importacion_nomina",
        realizadoPor: "u1",
        rolUsuario: "RRHH",
        valorNuevo: expect.objectContaining({
          totalFilas: 3,
          creados: 1,
          omitidosPorDuplicado: 1,
          conError: 1,
        }),
      }),
    );
  });

  it("si falla la auditoría la carga ya comprometida sigue siendo 200", async () => {
    m.auditoria.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(res.status).toBe(200);
    expect((await res.json()).creados).toBe(1);
  });

  it("falla al leer la nómina existente: 500 sin escribir ni filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.set).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla al escribir: 500 con conteo parcial, sin auditoría y sin filtrar el error", async () => {
    m.commit.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ filas: [fila(RUT_A)], mapeo: MAPEO });
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(body.creados).toEqual(expect.any(Number));
    expect(m.auditoria).not.toHaveBeenCalled();
  });
});
