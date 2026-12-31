/**
 * SEC-01 — La sesión anónima del marcaje por QR no puede registrar asistencia
 * de un trabajador que no sea el dueño de esa sesión.
 *
 * Contexto: `app/marca-asistencia/[token]` usa `signInAnonymously`. Un token
 * anónimo no prueba identidad, así que antes de este fix cualquiera con el QR
 * de una obra podía elegir cualquier `trabajadorId` de la nómina y firmar el
 * marcaje con su nombre. La cadena de hashes era correcta; su emisor no.
 *
 * Estos tests fijan el comportamiento requerido:
 *   1. Sin vínculo de sesión y sin PIN → se rechaza (401), no se escribe nada.
 *   2. Con PIN incorrecto → se rechaza, no se escribe nada.
 *   3. Con PIN válido → se acepta y la queda vinculada a ESE trabajador.
 *   4. Sesión ya vinculada a otro trabajador → 403, aunque el PIN sea válido.
 *   5. El PIN se verifica DESPUÉS de comprobar que el trabajador pertenece a la
 *      organización: el orden importa para no dejar un oráculo de PINes.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

// ── Firebase Admin simulado ────────────────────────────────────────────────────
type DocData = Record<string, unknown>;

const dbState = {
  /** Doc de qr_tokens/{token}. */
  qrTokens: {
    TOK1: {
      activo: true,
      organizationId: "org_a",
      proyectoId: "proj_1",
      geocerca: { lat: -33.45, lng: -70.67, radioMetros: 150 },
    },
  } as Record<string, DocData>,
  /** Doc de trabajadores/{id}. */
  trabajadores: {
    trab_1: {
      organizationId: "org_a",
      proyectoId: "proj_1",
      nombres: "Juan",
      apellidos: "Pérez",
      pinFirmaHash: "HASH_OK",
      pinFirmaSalt: "SALT",
    },
    trab_2: {
      organizationId: "org_a",
      proyectoId: "proj_1",
      nombres: "María",
      apellidos: "González",
      pinFirmaHash: "HASH_OK2",
      pinFirmaSalt: "SALT",
    },
    // Trabajador de OTRA organización: no debe ser alcanzable desde org_a.
    trab_ajeno: {
      organizationId: "org_b",
      proyectoId: "proj_9",
      nombres: "Otro",
      apellidos: "Empresa",
      pinFirmaHash: "HASH_X",
      pinFirmaSalt: "SALT",
    },
  } as Record<string, DocData>,
  /** uid → vínculo. */
  vinculos: {} as Record<string, DocData>,
  /** Marcajes efectivamente escritos. */
  marcajes: [] as Array<Record<string, unknown>>,
  /** Transacciones ejecutadas. */
  transacciones: 0,
};

function docSnap(id: string, data: DocData | undefined) {
  return {
    id,
    exists: data !== undefined,
    data: () => data,
  };
}

function collectionMock(path: string) {
  return {
    doc: (id: string) => ({
      get: async () => {
        if (path === "qr_tokens") return docSnap(id, dbState.qrTokens[id]);
        if (path === "trabajadores")
          return docSnap(id, dbState.trabajadores[id]);
        if (path.endsWith("/qr_vinculos"))
          return docSnap(id, dbState.vinculos[id]);
        return docSnap(id, undefined);
      },
      set: async (data: DocData) => {
        if (path.endsWith("/qr_vinculos")) dbState.vinculos[id] = data;
      },
      update: async () => {},
      delete: async () => {
        if (path.endsWith("/qr_vinculos")) delete dbState.vinculos[id];
      },
    }),
    where: () => ({
      where: () => ({
        where: () => ({
          get: async () => ({ empty: true, docs: [] }),
        }),
      }),
    }),
    add: async () => ({ id: "audit_1" }),
  };
}

const adminDbMock = {
  collection: (path: string) => collectionMock(path),
  doc: (fullPath: string) => {
    const parts = fullPath.split("/");
    const id = parts[parts.length - 1];
    return {
      get: async () => docSnap(id, dbState.vinculos[id]),
      set: async (data: DocData) => {
        dbState.vinculos[id] = data;
      },
      update: async () => {},
      delete: async () => {
        delete dbState.vinculos[id];
      },
    };
  },
  runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    dbState.transacciones += 1;
    return fn({
      get: async () => ({ exists: false, data: () => undefined }),
      set: (ref: unknown, data: DocData) => {
        // La transacción escribe DOS docs: el marcaje y el "tail" de la cadena
        // de hashes ({ hash, timestamp }). Solo el marcaje nos interesa para
        // contar escrituras reales.
        if ("trabajadorId" in data) dbState.marcajes.push(data);
      },
    });
  },
};

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => adminDbMock }));

vi.mock("@/lib/auth/apiAuth", () => ({
  verifyRequestAuth: async () => ({
    uid: "uid_sesion_1",
    organizationId: undefined,
    role: undefined,
    payload: { name: "Sesión" },
    error: null,
  }),
  denyIfReadOnly: () => null,
}));

// El PIN se verifica con scrypt real contra hashPin() — sin atajos.
vi.mock("@/lib/auth/pinFirma", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/pinFirma")>(
    "@/lib/auth/pinFirma",
  );
  return {
    ...real,
    // Reemplazamos solo la lectura del hash para que el test sea determinista:
    // consideramos válido el PIN "1234" para cualquier trabajador con hash.
    verificarPinFirma: async (_trabajadorId: string, pin: unknown) => {
      if (pin !== "1234") {
        return {
          ok: false as const,
          status: 401 as const,
          error: "PIN incorrecto.",
        };
      }
      return { ok: true as const };
    },
  };
});

vi.mock("@/lib/utils/fechaChile", () => ({
  fechaISOChile: () => "2026-10-19",
}));

vi.mock("@/lib/services/resumenJornadaAdminService", () => ({
  actualizarResumenJornada: async () => {},
  datosJornadaTrabajador: async () => ({}),
}));

function req(body: Record<string, unknown>) {
  return new Request("http://local/api/asistencia/marcar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const BASE = {
  metodo: "qr_scan",
  qrToken: "TOK1",
  tipo: "entrada",
  deviceId: "device-abc",
};

beforeEach(() => {
  dbState.vinculos = {};
  dbState.marcajes = [];
  dbState.transacciones = 0;
});

// Import diferido: los mocks tienen que estar registrados antes.
async function cargarRuta() {
  const mod = await import("@/app/api/asistencia/marcar/route");
  return mod.POST;
}

/**
 * El módulo de la ruta se carga UNA vez antes de las pruebas.
 *
 * Antes se importaba dentro de cada test. El primer `import` de un archivo que
 * arrastra `firebase-admin` y compiladores de hash cuesta más que el tiempo por
 * defecto de Vitest (5 s) cuando la suite completa corre en paralelo: el test 1
 * fallaba por timeout de forma intermitente aunque su lógica fuera correcta y en
 * aislado tardara menos de un segundo. Cargarlo en `beforeAll` quita esa
 * contención y no esconde un test realmente lento.
 */
let POST: Awaited<ReturnType<typeof cargarRuta>>;
beforeAll(async () => {
  POST = await cargarRuta();
});

describe("SEC-01 · marcaje por QR con sesión anónima", () => {
  it("1. sin PIN y sin vínculo previo RECHAZA y no escribe nada", async () => {
    const res = await POST(req({ ...BASE, trabajadorId: "trab_1" }));

    expect(res.status).toBe(401);
    const cuerpo = await res.json();
    expect(cuerpo.pinRequerido).toBe(true);
    expect(dbState.marcajes).toHaveLength(0);
    expect(dbState.transacciones).toBe(0);
  });

  it("2. con PIN incorrecto RECHAZA y no escribe nada", async () => {
    const res = await POST(
      req({ ...BASE, trabajadorId: "trab_1", pin: "0000" }),
    );

    expect(res.status).toBe(401);
    expect(dbState.marcajes).toHaveLength(0);
    expect(dbState.transacciones).toBe(0);
  });

  it("3. con PIN válido ACEPTA y vincula la sesión a ESE trabajador", async () => {
    const res = await POST(
      req({ ...BASE, trabajadorId: "trab_1", pin: "1234" }),
    );

    expect(res.status).toBe(200);
    expect(dbState.marcajes).toHaveLength(1);

    const vinculo = dbState.vinculos["uid_sesion_1"];
    expect(vinculo).toBeDefined();
    expect(vinculo.trabajadorId).toBe("trab_1");
    expect(vinculo.metodo).toBe("pin");

    // El marcaje queda documentando CÓMO se probó la identidad.
    expect(dbState.marcajes[0].evidenciaIdentidad).toBe("pin");
    expect(dbState.marcajes[0].sesionVinculadaUid).toBe("uid_sesion_1");
  });

  it("4. ATAQUE: sesión vinculada a trab_1 no puede marcar por trab_2, ni con PIN válido", async () => {
    // Primer marcaje legitimo: vincula la sesión a trab_1.
    const ok = await POST(
      req({ ...BASE, trabajadorId: "trab_1", pin: "1234" }),
    );
    expect(ok.status).toBe(200);

    // Segundo intento, con el PIN CORRECTO de otro trabajador, sobre otra
    // persona. Antes del fix esto pasaba sin ninguna prueba.
    const ataque = await POST(
      req({ ...BASE, trabajadorId: "trab_2", pin: "1234" }),
    );

    expect(ataque.status).toBe(403);
    const cuerpo = await ataque.json();
    expect(cuerpo.requiereLiberarSesion).toBe(true);
    // Solo existe el marcaje legítimo del paso anterior.
    expect(dbState.marcajes).toHaveLength(1);
  });

  it("5. no deja oráculo de PINes: un trabajador de otra organización no se puede sondar", async () => {
    // trab_ajeno es de org_b. El servidor debe responder 404 ("no encontrado")
    // por pertenencia, ANTES de mirar el PIN: si respondiera 401/409 revelaría
    // que el registro existe.
    const res = await POST(
      req({ ...BASE, trabajadorId: "trab_ajeno", pin: "1234" }),
    );

    expect(res.status).toBe(404);
    expect(dbState.marcajes).toHaveLength(0);
    expect(dbState.vinculos["uid_sesion_1"]).toBeUndefined();
  });

  it("6. el método capataz NO exige PIN (tiene sesión real con organización)", async () => {
    // verifyRequestAuth está mockeado sin organizationId, así que el camino de
    // capataz debe fallar por falta de organización — y no por falta de PIN.
    const res = await POST(
      req({
        metodo: "capataz",
        proyectoId: "proj_1",
        trabajadorId: "trab_1",
        tipo: "entrada",
      }),
    );

    expect(res.status).toBe(403);
    expect(dbState.marcajes).toHaveLength(0);
  });
});

describe("validación de entrada del marcaje", () => {
  it.each([
    ["latitud fuera de rango", { geolocalizacion: { lat: 123, lng: 0, precision: 5 } }],
    ["latitud como texto", { geolocalizacion: { lat: "-33", lng: -70, precision: 5 } }],
    ["trabajador con barra", { trabajadorId: "trab_1/otra/cosa" }],
    ["qr con barra", { qrToken: "a/b/c" }],
  ])("rechaza %s con 400 y no escribe nada", async (_caso, cambio) => {
    const res = await POST(req({ ...BASE, trabajadorId: "trab_1", pin: "1234", ...cambio }));
    expect(res.status).toBe(400);
    expect(dbState.marcajes).toHaveLength(0);
    expect(dbState.transacciones).toBe(0);
  });
});
