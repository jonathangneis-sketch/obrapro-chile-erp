/**
 * POST /api/rrhh/trabajadores/importar — la puerta de entrada de una
 * constructora nueva.
 *
 * Garantías que se fijan aquí:
 *  · Solo roles de administración de personal pueden cargar nómina.
 *  · Reimportar el mismo archivo NO duplica personas (idempotencia por RUT).
 *  · El dry-run no escribe nada.
 *  · Un RUT inválido no entra jamás, aunque el cliente diga que sí.
 *  · Nunca se reporta éxito cuando hubo errores.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  registrarAuditoria: vi.fn(),
  /** RUTs que la organización ya tiene en Firestore. */
  rutsEnBase: [] as string[],
  /** Documentos efectivamente escritos. */
  escritos: [] as Array<Record<string, unknown>>,
  batches: [] as Array<Array<Record<string, unknown>>>,
  failEnBatch: null as number | null,
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
}));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: h.registrarAuditoria,
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
  Timestamp: { fromDate: (d: Date) => ({ __ts: d.toISOString() }) },
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const snapDe = (data: Record<string, unknown> | undefined) => ({
    exists: data !== undefined,
    data: () => data,
    id: "x",
  });
  return {
    adminDb: () => ({
      // Las fichas no existen aún: nadie más tiene ese RUT en otra organización.
      getAll: async (...refs: unknown[]) => refs.map(() => snapDe(undefined)),
      collection: (nombre: string) => ({
        where: () => ({
          select: () => ({
            limit: () => ({
              get: async () => ({
                docs: h.rutsEnBase.map((r) => snapDe({ rut: r })),
              }),
              startAfter: () => ({
                get: async () => ({ docs: [] }),
              }),
            }),
          }),
        }),
        doc: (id?: string) => {
          let n = 0;
          return {
            __id: id,
            // La obra "proj_1" es de org_1 (la importación comprueba que la
            // obra elegida sea de la organización de quien importa).
            get: async () =>
              snapDe(nombre === "proyectos" && id === "proj_1" ? { organizationId: "org_1" } : undefined),
            set: (data: Record<string, unknown>) => {
              n += 1;
              h.escritos.push({
                ...data,
                _ref: `${nombre}/${id ?? `doc${n}`}`,
              });
            },
          };
        },
      }),
      batch: () => {
        const lote: Array<Record<string, unknown>> = [];
        return {
          set: (
            ref: { __id?: string },
            data: Record<string, unknown>,
            opciones?: Record<string, unknown>,
          ) => {
            lote.push({
              ...data,
              _ref: `trabajadores/${ref.__id ?? "?"}`,
              _opciones: opciones,
            });
          },
          commit: async () => {
            const idx = h.batches.length;
            if (h.failEnBatch === idx) {
              throw new Error("Firestore: quota excedida");
            }
            h.batches.push(lote);
            h.escritos.push(...lote);
          },
        };
      },
    }),
  };
});

import { POST } from "@/app/api/rrhh/trabajadores/importar/route";

const MAPEO = {
  rut: "rut",
  nombres: "nombres",
  apellidos: "apellidos",
  cargo: "cargo",
  tipoContrato: "tipo",
  fechaIngreso: "ingreso",
  sueldoBase: "sueldo",
  afp: "afp",
  prevision: "prevision",
  mutual: "mutual",
};

const fila = (rut: string, over: Record<string, unknown> = {}) => ({
  rut,
  nombres: "Juan",
  apellidos: "Pérez",
  cargo: "Maestro",
  tipo: "indefinido",
  ingreso: "2024-01-15",
  sueldo: "450.000",
  afp: "AFP Habitat",
  prevision: "fonasa",
  mutual: "achs",
  ...over,
});

const SESION_OK = {
  ok: true,
  sesion: {
    uid: "u_admin",
    organizationId: "org_1",
    role: "editor",
    rolAplicacion: "RRHH",
  },
};

const post = (body: unknown) =>
  POST(
    new Request("http://local/api/rrhh/trabajadores/importar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer t",
      },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.verificarSesionStaff.mockResolvedValue(SESION_OK);
  h.registrarAuditoria.mockResolvedValue(undefined);
  h.rutsEnBase = [];
  h.escritos = [];
  h.batches = [];
  h.failEnBatch = null;
});

describe("POST /api/rrhh/trabajadores/importar", () => {
  it("exige sesión de staff autorizada", async () => {
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 403,
      error: "Tu rol no tiene permiso para esta operación.",
    });
    const r = await post({ filas: [fila("12.345.678-5")], mapeo: MAPEO });
    expect(r.status).toBe(403);
    expect(h.escritos).toHaveLength(0);
  });

  it("rechaza si no viene mapeo completo", async () => {
    const r = await post({
      filas: [fila("12.345.678-5")],
      mapeo: { ...MAPEO, rut: "" },
    });
    expect(r.status).toBe(400);
    expect(h.escritos).toHaveLength(0);
  });

  it("carga la nómina y devuelve el conteo", async () => {
    const r = await post({
      filas: [fila("12.345.678-5"), fila("20.544.034-8")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.creados).toBe(2);
    expect(cuerpo.omitidos).toBe(0);
    expect(h.escritos).toHaveLength(2);
    expect(h.escritos[0].organizationId).toBe("org_1");
    expect(h.escritos[0].proyectoId).toBe("proj_1");
  });

  it("usa el RUT normalizado como id del documento", async () => {
    // Regresión: antes se creaba con `.doc()` (id aleatorio) mientras el campo
    // `id` se guardaba como RUT. Todo el resto del producto busca la ficha con
    // `.doc(trabajadorId)`, así que el trabajador importado era invisible para
    // liquidaciones, portal y marcaje.
    await post({
      filas: [fila("12.345.678-5")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    expect(h.escritos[0]._ref).toBe("trabajadores/12345678-5");
    expect(h.escritos[0].id).toBeUndefined();
  });

  it("conserva la fecha de ingreso del archivo, no la de la importación", async () => {
    // Regresión: se escribía `serverTimestamp()`, así que un trabajador con
    // años en la empresa quedaba contratado el día de la carga. Eso mueve
    // vacaciones (Art. 67) e indemnización (Art. 163).
    await post({
      filas: [fila("12.345.678-5", { ingreso: "2024-01-15" })],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    expect(h.escritos[0].fechaIngreso).toEqual({
      __ts: "2024-01-15T12:00:00.000Z",
    });
    expect(h.escritos[0].fechaIngresoTexto).toBeUndefined();
  });

  it("escribe con merge para no borrar datos que ya existían", async () => {
    await post({
      filas: [fila("12.345.678-5")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    expect(h.escritos[0]._opciones).toEqual({ merge: true });
  });

  it("IDEMPOTENTE: reimportar el mismo archivo no duplica a nadie", async () => {
    const payload = {
      filas: [fila("12.345.678-5"), fila("20.544.034-8")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    };

    const primera = await post(payload);
    expect((await primera.json()).creados).toBe(2);

    // Segunda pasada: la base ya tiene esos RUTs.
    h.rutsEnBase = ["12.345.678-5", "20.544.034-8"];
    const segunda = await post(payload);
    const cuerpo = await segunda.json();

    expect(cuerpo.creados).toBe(0);
    expect(cuerpo.omitidos).toBe(2);
    // Un duplicado no es un error: la persona ya existe.
    expect(cuerpo.errores).toHaveLength(0);
  });

  it("IDEMPOTENTE aunque los RUTs de la base vengan con puntos", async () => {
    // Regresión: los RUTs ya guardados pueden estar formateados
    // ("12.345.678-5") mientras el archivo trae el normalizado. Comparar en
    // crudo hacía que la deduplicación fallara y se duplicara el trabajador.
    h.rutsEnBase = ["12.345.678-5", "20.544.034-8"];
    const r = await post({
      filas: [fila("12.345.678-5"), fila("20.544.034-8")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    const cuerpo = await r.json();
    expect(cuerpo.creados).toBe(0);
    expect(cuerpo.omitidos).toBe(2);
    expect(h.escritos).toHaveLength(0);
  });

  it("el dry-run NO escribe nada y devuelve el plan", async () => {
    const r = await post({
      filas: [fila("12.345.678-5"), fila("mal-rut")],
      mapeo: MAPEO,
      dryRun: true,
      proyectoId: "proj_1",
    });
    const cuerpo = await r.json();
    expect(cuerpo.dryRun).toBe(true);
    expect(cuerpo.aCrear).toBe(1);
    expect(cuerpo.errores).toHaveLength(1);
    expect(h.escritos).toHaveLength(0);
  });

  it("un RUT con dígito verificador inválido NO entra, aunque el cliente lo mande", async () => {
    const r = await post({
      filas: [fila("12.345.678-9")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    const cuerpo = await r.json();
    expect(cuerpo.creados).toBe(0);
    expect(cuerpo.errores[0].campo).toBe("rut");
    expect(h.escritos).toHaveLength(0);
  });

  it("NUNCA reporta éxito limpio si hubo filas inválidas", async () => {
    const r = await post({
      filas: [fila("12.345.678-5"), fila("basura")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    const cuerpo = await r.json();
    // Una parte entró y otra parte no: el cuerpo lo dice.
    expect(cuerpo.creados).toBe(1);
    expect(cuerpo.errores).toHaveLength(1);
  });

  it("permite cargar la nómina sin obra asignada", async () => {
    // Decisión (oct-2026): antes esta ruta exigía `proyectoId` con el argumento
    // de que «el alta sin proyecto deja al trabajador colgado». No es así:
    // `Trabajador.proyectoId` es opcional y el directorio lista por
    // `organizationId`, no por obra. Exigirlo, en cambio, bloqueaba el
    // onboarding: una constructora nueva no puede cargar su nómina antes de
    // crear la primera obra, y terminaba inventando una para poder entrar.
    // La asignación a obra se completa después, desde la ficha del trabajador.
    const r = await post({
      filas: [fila("12.345.678-5")],
      mapeo: MAPEO,
    });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.creados).toBe(1);
    expect(h.escritos[0]._ref).toBe("trabajadores/12345678-5");
    expect("proyectoId" in h.escritos[0]).toBe(false);
  });

  it("deja rastro de auditoría de la carga", async () => {
    await post({
      filas: [fila("12.345.678-5")],
      mapeo: MAPEO,
      proyectoId: "proj_1",
    });
    expect(h.registrarAuditoria).toHaveBeenCalledTimes(1);
    const entrada = h.registrarAuditoria.mock.calls[0][0] as Record<
      string,
      unknown
    >;
    expect(entrada.accion).toBe("importacion_nomina");
    expect(entrada.organizationId).toBe("org_1");
  });

  it("rechaza archivos por encima del tope", async () => {
    const muchas = Array.from({ length: 5001 }, (_, i) =>
      fila(`12.345.678-${String(i % 10)}`),
    );
    const r = await post({ filas: muchas, mapeo: MAPEO, proyectoId: "proj_1" });
    expect(r.status).toBe(400);
    expect(h.escritos).toHaveLength(0);
  });
});
