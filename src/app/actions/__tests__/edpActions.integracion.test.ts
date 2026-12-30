/**
 * Integración de crearEdpAction con un Firestore Admin falso en memoria.
 *
 * El falso modela la semántica de transacción de Firestore: cada `tx.get`
 * registra qué versión leyó; al confirmar, si algún documento (o resultado de
 * consulta) leído cambió por otra transacción, la función se REINTENTA completa
 * (hasta 5 veces, como el SDK real). Así `Promise.all` de dos creaciones
 * ejercita de verdad la carrera de numeración: una implementación que leyera el
 * contador fuera de la transacción asignaría el mismo número a las dos.
 *
 * La autorización corre con el `assertAccesoProyecto` REAL (token, tenencia de
 * la organización y rol); solo se falsifican el Auth y Firestore del Admin SDK.
 *
 * Invariantes:
 *  - numeración única y consecutiva, también bajo concurrencia;
 *  - el contador se siembra con el mayor `numeroEdp` existente;
 *  - no se crea un EDP si el anterior sigue sin aprobar;
 *  - rol lector / sin permiso / otra organización: no se escribe nada;
 *  - los montos los recalcula el servidor: los del cliente se ignoran.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { store, fakeDb, resetStore, claims, stats } = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  interface Resultado {
    empty: boolean;
    size: number;
    docs: Snap[];
  }
  interface Snap {
    exists: boolean;
    id: string;
    ref: Ref;
    data: () => Doc | undefined;
  }
  interface Ref {
    path: string;
    id: string;
    collection: (c: string) => Col;
    get: () => Promise<Snap>;
  }
  interface Consulta {
    __consulta: true;
    where: (f: string, op: string, v: unknown) => Consulta;
    orderBy: (f: string, dir?: "asc" | "desc") => Consulta;
    limit: (n: number) => Consulta;
    get: () => Promise<Resultado>;
    __ejecutar: () => Resultado;
  }
  interface Col extends Consulta {
    doc: (id?: string) => Ref;
  }
  interface Tx {
    get: (x: Ref | Consulta) => Promise<Snap | Resultado>;
    set: (ref: Ref, d: Doc, o?: { merge?: boolean }) => void;
  }

  const store = new Map<string, Doc>();
  const version = new Map<string, number>();
  const claims: Record<string, Record<string, unknown>> = {};
  const stats = { reintentos: 0, escrituras: 0, fallaAlConfirmar: null as Error | null };
  let seq = 0;
  const MAX_INTENTOS = 5; // DEFAULT_MAX_TRANSACTION_ATTEMPTS del SDK real

  const aplicar = (previo: Doc | undefined, d: Doc, merge: boolean): Doc => {
    const base: Doc = merge ? { ...(previo ?? {}) } : {};
    for (const [k, v] of Object.entries(d)) {
      if (typeof v === "object" && v !== null && "__ts" in v) base[k] = "TS";
      else if (v !== undefined) base[k] = structuredClone(v);
    }
    return base;
  };
  const escribir = (path: string, d: Doc, merge: boolean) => {
    store.set(path, aplicar(store.get(path), d, merge));
    version.set(path, (version.get(path) ?? 0) + 1);
    stats.escrituras++;
  };

  const snap = (path: string): Snap => ({
    exists: store.has(path),
    id: path.split("/").pop() as string,
    ref: docRef(path),
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });
  const docRef = (path: string): Ref => ({
    path,
    id: path.split("/").pop() as string,
    collection: (c) => colRef(`${path}/${c}`),
    get: async () => snap(path),
  });
  const consulta = (
    path: string,
    filtros: Array<[string, unknown]> = [],
    orden?: [string, "asc" | "desc"],
    limite?: number,
  ): Consulta => {
    const ejecutar = (): Resultado => {
      let rutas = [...store.keys()].filter(
        (p) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/"),
      );
      rutas = rutas.filter((p) => filtros.every(([f, v]) => store.get(p)?.[f] === v));
      if (orden) {
        const [campo, dir] = orden;
        // Firestore excluye de un orderBy los documentos que no tienen el campo.
        rutas = rutas.filter((p) => store.get(p)?.[campo] !== undefined);
        rutas.sort((a, b) => {
          const x = Number(store.get(a)?.[campo]);
          const y = Number(store.get(b)?.[campo]);
          return dir === "desc" ? y - x : x - y;
        });
      }
      const docs = rutas.slice(0, limite).map(snap);
      return { empty: docs.length === 0, size: docs.length, docs };
    };
    return {
      __consulta: true,
      where: (f, _op, v) => consulta(path, [...filtros, [f, v]], orden, limite),
      orderBy: (f, dir = "asc") => consulta(path, filtros, [f, dir], limite),
      limit: (n) => consulta(path, filtros, orden, n),
      get: async () => ejecutar(),
      __ejecutar: ejecutar,
    };
  };
  const colRef = (path: string): Col => ({
    ...consulta(path),
    doc: (id) => docRef(`${path}/${id ?? `auto${++seq}`}`),
  });

  const fakeDb = {
    collection: (c: string) => colRef(c),
    runTransaction: async <T>(fn: (tx: Tx) => Promise<T>): Promise<T> => {
      for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
        const lecturas = new Map<string, number>();
        const consultas: Array<{ q: Consulta; rutas: string }> = [];
        const pendientes: Array<() => void> = [];
        const tx: Tx = {
          get: async (x) => {
            // Como la red real: cede el turno, así otra transacción puede intercalarse.
            await Promise.resolve();
            if ("__consulta" in x) {
              const r = x.__ejecutar();
              consultas.push({ q: x, rutas: r.docs.map((d) => d.ref.path).join("|") });
              for (const d of r.docs) lecturas.set(d.ref.path, version.get(d.ref.path) ?? 0);
              return r;
            }
            lecturas.set(x.path, version.get(x.path) ?? 0);
            return snap(x.path);
          },
          set: (ref, d, o) => void pendientes.push(() => escribir(ref.path, d, o?.merge === true)),
        };
        const resultado = await fn(tx);
        // Confirmación: validar y aplicar sin ceder el turno (atómico en JS).
        const obsoleto =
          [...lecturas].some(([p, v]) => (version.get(p) ?? 0) !== v) ||
          consultas.some(({ q, rutas }) => q.__ejecutar().docs.map((d) => d.ref.path).join("|") !== rutas);
        if (obsoleto) {
          stats.reintentos++;
          continue;
        }
        if (stats.fallaAlConfirmar) throw stats.fallaAlConfirmar;
        pendientes.forEach((aplicarEscritura) => aplicarEscritura());
        return resultado;
      }
      throw new Error("ABORTED: demasiados reintentos de la transacción");
    },
  };

  return {
    store,
    fakeDb,
    claims,
    stats,
    resetStore: () => {
      store.clear();
      version.clear();
      for (const k of Object.keys(claims)) delete claims[k];
      stats.reintentos = 0;
      stats.escrituras = 0;
      stats.fallaAlConfirmar = null;
      seq = 0;
    },
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => fakeDb,
  adminAuth: () => ({
    verifyIdToken: async (token: string) => {
      const c = claims[token];
      // Mismo error que lanza el Admin SDK real ante un token mal formado.
      if (!c) {
        throw Object.assign(
          new Error("Decoding Firebase ID token failed. Make sure you passed the entire string JWT which represents an ID token."),
          { code: "auth/argument-error" },
        );
      }
      return c;
    },
  }),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => ({ __ts: true }) },
}));

import { CONFIGURACION_ECONOMICA_DEFAULT } from "@/lib/domain/economia";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";
import type { EntradaCrearEdp } from "@/lib/domain/finanzas/crearEdp";
import { crearEdpAction, type CrearEdpResultado } from "../edpActions";

const P = "proyectos/p1";
const EDP_COL = `${P}/estados_de_pago`;
const CONTADOR = `${P}/contadores/edp`;

const sesion = (uid: string, rolAplicacion: string, role: string, organizationId = "org1") => ({
  uid,
  organizationId,
  rolAplicacion,
  role,
  email: `${uid}@obra.cl`,
  email_verified: true,
});

function sembrarSesiones() {
  claims["tok-admin"] = sesion("u-admin", "ADMIN", "editor");
  claims["tok-gerente"] = sesion("u-ger", "GERENTE_PROYECTO", "editor");
  claims["tok-cliente"] = sesion("u-cli", "CLIENTE", "lector");
  claims["tok-ito"] = sesion("u-ito", "ITO", "lector");
  // Token incoherente: rol de aplicación de escritura pero tenencia de solo lectura.
  claims["tok-lector-admin"] = sesion("u-lec", "ADMIN", "lector");
  claims["tok-bodega"] = sesion("u-bod", "BODEGUERO", "editor");
  claims["tok-otra-org"] = sesion("u-otra", "ADMIN", "editor", "org2");
}

const manual = (over: Record<string, unknown> = {}) =>
  ({
    origen: "manual",
    nombreCorto: "",
    fechaCorte: "2026-11-15",
    fechaEmision: "2026-11-16",
    porcentajeAvanceAcumulado: 20,
    montoNetoCobrado: 1_000_000,
    porcentajeRetencionGarantia: 5,
    mandanteId: "",
    ...over,
  }) as unknown as EntradaCrearEdp;

const avance = (over: Record<string, unknown> = {}) =>
  ({ origen: "avance", fechaCorte: "2026-11-15", porcentajeRetencionGarantia: 5, ...over }) as unknown as EntradaCrearEdp;

const crear = (entrada: EntradaCrearEdp, token = "tok-admin", proyectoId = "p1") =>
  crearEdpAction(token, proyectoId, entrada);

function exitoso(r: CrearEdpResultado) {
  if (!r.ok) throw new Error(`se esperaba éxito y falló con: ${r.error}`);
  return r;
}
function fallo(r: CrearEdpResultado) {
  if (r.ok) throw new Error("se esperaba un rechazo y se creó el EDP");
  return r.error;
}

const edps = (): Array<Record<string, unknown> & { id: string }> =>
  [...store.entries()]
    .filter(([p]) => p.startsWith(`${EDP_COL}/`))
    .map(([p, d]) => ({ ...d, id: p.split("/").pop() as string }));
const numeros = () => edps().map((e) => e.numeroEdp as number).sort((a, b) => a - b);
const sembrarEdp = (id: string, d: Record<string, unknown>) => void store.set(`${EDP_COL}/${id}`, d);
const sembrarPartida = (id: string, d: Record<string, unknown> = {}) =>
  void store.set(`${P}/presupuesto_partidas/${id}`, {
    codigo: "1.1",
    descripcion: "Excavación",
    unidad: "m3",
    cantidad: 100,
    precioUnitario: 1000,
    cantidadEjecutada: 40,
    cantidadFacturada: 0,
    ...d,
  });

beforeEach(() => {
  resetStore();
  limpiarCacheRevocacion();
  sembrarSesiones();
  store.set("proyectos/p1", { organizationId: "org1" });
  store.set("proyectos/p2", { organizationId: "org2" });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("numeración atómica", () => {
  it("el primer EDP es el N° 1 y deja el contador en 1", async () => {
    const r = exitoso(await crear(manual()));
    expect(r.edp.numeroEdp).toBe(1);
    expect(r.edp.nombreCorto).toBe("EDP N° 1");
    expect(store.get(CONTADOR)).toMatchObject({ ultimo: 1 });
    expect(store.get(`${EDP_COL}/${r.id}`)).toMatchObject({ numeroEdp: 1, nombreCorto: "EDP N° 1" });
  });

  it("dos creaciones simultáneas (Promise.all) reciben números distintos y consecutivos", async () => {
    const [a, b] = await Promise.all([
      crear(manual({ nombreCorto: "A" })),
      crear(manual({ nombreCorto: "B" }), "tok-gerente"),
    ]);
    const ra = exitoso(a);
    const rb = exitoso(b);
    expect(new Set([ra.edp.numeroEdp, rb.edp.numeroEdp])).toEqual(new Set([1, 2]));
    expect(ra.id).not.toBe(rb.id);
    expect(numeros()).toEqual([1, 2]);
    expect(store.get(CONTADOR)).toMatchObject({ ultimo: 2 });
    // La carrera ocurrió de verdad: una de las dos tuvo que reintentar con datos nuevos.
    expect(stats.reintentos).toBeGreaterThan(0);
  });

  it("una ráfaga de cuatro creaciones simultáneas no repite ni salta números", async () => {
    const resultados = await Promise.all([1, 2, 3, 4].map((n) => crear(manual({ nombreCorto: `EDP ${n}` }))));
    resultados.forEach((r) => exitoso(r));
    expect(numeros()).toEqual([1, 2, 3, 4]);
    expect(store.get(CONTADOR)).toMatchObject({ ultimo: 4 });
  });

  it("siembra el contador con el mayor numeroEdp existente cuando no hay contador", async () => {
    sembrarEdp("e1", { numeroEdp: 1, flujoEstado: "aprobado_mandante" });
    sembrarEdp("e3", { numeroEdp: 3, flujoEstado: "facturado" });
    sembrarEdp("e7", { numeroEdp: 7, flujoEstado: "pagado" });
    expect(store.has(CONTADOR)).toBe(false);

    const r = exitoso(await crear(manual()));
    expect(r.edp.numeroEdp).toBe(8);
    expect(store.get(CONTADOR)).toMatchObject({ ultimo: 8 });
  });

  it("un contador atrasado respecto de los EDP existentes no repite un número usado", async () => {
    sembrarEdp("e5", { numeroEdp: 5, flujoEstado: "aprobado_mandante" });
    store.set(CONTADOR, { ultimo: 2 });
    expect(exitoso(await crear(manual())).edp.numeroEdp).toBe(6);
  });

  it("un contador adelantado se respeta: los números ya emitidos no se reutilizan", async () => {
    sembrarEdp("e5", { numeroEdp: 5, flujoEstado: "aprobado_mandante" });
    store.set(CONTADOR, { ultimo: 9 });
    expect(exitoso(await crear(manual())).edp.numeroEdp).toBe(10);
  });

  it("un rechazo no consume número: el contador no avanza", async () => {
    sembrarEdp("e4", { numeroEdp: 4, flujoEstado: "borrador", lineas: [{ partidaId: "pa1" }] });
    store.set(CONTADOR, { ultimo: 4 });
    fallo(await crear(manual()));
    expect(store.get(CONTADOR)).toEqual({ ultimo: 4 });
    expect(numeros()).toEqual([4]);
  });

  it("el falso detecta lecturas obsoletas: dos transacciones que incrementan a la vez no pierden una actualización", async () => {
    const ref = fakeDb.collection("proyectos").doc("x").collection("contadores").doc("prueba");
    const incrementar = () =>
      fakeDb.runTransaction(async (tx) => {
        const s = (await tx.get(ref)) as { data: () => { ultimo?: number } | undefined };
        const n = (s.data()?.ultimo ?? 0) + 1;
        tx.set(ref, { ultimo: n }, { merge: true });
        return n;
      });
    const [a, b] = await Promise.all([incrementar(), incrementar()]);
    expect([a, b].sort()).toEqual([1, 2]);
    expect(store.get("proyectos/x/contadores/prueba")).toEqual({ ultimo: 2 });
  });
});

describe("EDP anterior sin aprobar", () => {
  it.each(["borrador", "enviado"])("rechaza si el anterior está %s y cobra partidas", async (flujoEstado) => {
    sembrarEdp("e4", { numeroEdp: 4, flujoEstado, lineas: [{ partidaId: "pa1" }] });
    const error = fallo(await crear(avance()));
    expect(error).toMatch(/N° 4 todavía no está aprobado por el mandante/);
    expect(numeros()).toEqual([4]);
    expect(store.has(CONTADOR)).toBe(false);
  });

  it("la misma regla vale para el EDP manual", async () => {
    sembrarEdp("e4", { numeroEdp: 4, flujoEstado: "enviado", lineas: [{ partidaId: "pa1" }] });
    expect(fallo(await crear(manual()))).toMatch(/todavía no está aprobado/);
    expect(numeros()).toEqual([4]);
  });

  it.each(["aprobado_mandante", "facturado", "pagado"])("crea si el anterior está %s", async (flujoEstado) => {
    sembrarEdp("e4", { numeroEdp: 4, flujoEstado, lineas: [{ partidaId: "pa1" }] });
    sembrarPartida("pa1");
    expect(exitoso(await crear(avance())).edp.numeroEdp).toBe(5);
  });

  it("evalúa el EDP de MAYOR número, no el último insertado", async () => {
    sembrarEdp("e9", { numeroEdp: 2, flujoEstado: "aprobado_mandante", lineas: [] });
    sembrarEdp("e1", { numeroEdp: 3, flujoEstado: "borrador", lineas: [{ partidaId: "pa1" }] });
    expect(fallo(await crear(manual()))).toMatch(/N° 3 todavía no está aprobado/);
  });

  it("un EDP manual pendiente (sin líneas) no bloquea el siguiente", async () => {
    sembrarEdp("e2", { numeroEdp: 2, flujoEstado: "borrador", lineas: [] });
    expect(exitoso(await crear(manual())).edp.numeroEdp).toBe(3);
  });

  it("dos EDP de avance simultáneos: el segundo se rechaza (no se cobra dos veces el mismo avance)", async () => {
    sembrarPartida("pa1");
    const [a, b] = await Promise.all([crear(avance()), crear(avance(), "tok-gerente")]);
    const resultados = [a, b];
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const rechazo = resultados.find((r) => !r.ok);
    expect(rechazo && !rechazo.ok ? rechazo.error : "").toMatch(/N° 1 todavía no está aprobado/);
    expect(numeros()).toEqual([1]);
  });
});

describe("autorización", () => {
  const sinEscrituras = () => {
    expect(edps()).toHaveLength(0);
    expect(store.has(CONTADOR)).toBe(false);
    expect(stats.escrituras).toBe(0);
  };

  it.each([
    ["Cliente (tenencia lector)", "tok-cliente"],
    ["ITO (tenencia lector)", "tok-ito"],
    ["token con rol de escritura pero tenencia lector", "tok-lector-admin"],
  ])("rechaza el rol de solo lectura: %s", async (_n, token) => {
    const error = fallo(await crear(manual(), token));
    expect(error).toMatch(/No autorizado/);
    sinEscrituras();
  });

  it("rechaza un rol de aplicación sin permiso de EDP (Bodeguero)", async () => {
    expect(fallo(await crear(manual(), "tok-bodega"))).toMatch(/No autorizado: se requiere uno de estos roles/);
    sinEscrituras();
  });

  it("rechaza un proyecto de otra organización", async () => {
    expect(fallo(await crear(manual(), "tok-otra-org"))).toMatch(/pertenece a otra organización/);
    sinEscrituras();
    expect(store.has("proyectos/p1/estados_de_pago")).toBe(false);
  });

  it("rechaza un token inválido y un token vacío, sin mostrar texto técnico", async () => {
    expect(fallo(await crear(manual(), "token-falso"))).not.toMatch(/Firebase|Decoding|token failed/i);
    expect(fallo(await crear(manual(), ""))).toMatch(/falta token/);
    sinEscrituras();
  });

  it("rechaza un proyecto inexistente", async () => {
    expect(fallo(await crear(manual(), "tok-admin", "zzz"))).toMatch(/Proyecto no encontrado/);
    sinEscrituras();
  });

  it("administración y gerencia pueden crear", async () => {
    exitoso(await crear(manual(), "tok-admin"));
    exitoso(await crear(manual(), "tok-gerente"));
    expect(numeros()).toEqual([1, 2]);
  });
});

describe("EDP manual: los montos se recalculan en el servidor", () => {
  it("ignora IVA, total, retención y líquido que mande el cliente", async () => {
    const r = exitoso(
      await crear(
        manual({
          montoIvaCobrado: 1,
          montoTotalCobrado: 2,
          montoRetencionGarantia: 3,
          montoLiquidoAPagar: 4,
        }),
      ),
    );
    expect(r.edp).toMatchObject({
      montoNetoCobrado: 1_000_000,
      montoIvaCobrado: 190_000,
      montoTotalCobrado: 1_190_000,
      montoRetencionGarantia: 50_000,
      montoLiquidoAPagar: 1_140_000,
    });
    expect(store.get(`${EDP_COL}/${r.id}`)).toMatchObject({
      montoIvaCobrado: 190_000,
      montoTotalCobrado: 1_190_000,
      montoRetencionGarantia: 50_000,
      montoLiquidoAPagar: 1_140_000,
    });
  });

  it("organización, autor, estado y facturación los pone el servidor, no el cliente", async () => {
    const r = exitoso(
      await crear(
        manual({
          organizationId: "org-ajena",
          projectId: "p2",
          creadoPor: "otro-uid",
          flujoEstado: "aprobado_mandante",
          estadoPago: "pagado",
          facturado: true,
          numeroEdp: 99,
          lineas: [{ partidaId: "x" }],
          retencionDevuelta: true,
        }),
      ),
    );
    const guardado = store.get(`${EDP_COL}/${r.id}`)!;
    expect(guardado).toMatchObject({
      organizationId: "org1",
      projectId: "p1",
      creadoPor: "u-admin",
      flujoEstado: "borrador",
      estadoPago: "pendiente",
      facturado: false,
      numeroEdp: 1,
    });
    expect(guardado).not.toHaveProperty("lineas");
    expect(guardado).not.toHaveProperty("retencionDevuelta");
    expect(store.has("proyectos/p2/estados_de_pago")).toBe(false);
  });

  it("escribe los mismos campos y estados que el modal escribía antes (más `origen` y `_ts`)", async () => {
    const r = exitoso(await crear(manual({ nombreCorto: "Anticipo", mandanteId: "mand_1" })));
    expect(Object.keys(store.get(`${EDP_COL}/${r.id}`)!).sort()).toEqual(
      [
        "organizationId",
        "projectId",
        "numeroEdp",
        "nombreCorto",
        "fechaCorte",
        "fechaEmision",
        "porcentajeAvanceAcumulado",
        "montoNetoCobrado",
        "montoIvaCobrado",
        "montoTotalCobrado",
        "porcentajeRetencionGarantia",
        "montoRetencionGarantia",
        "montoLiquidoAPagar",
        "facturado",
        "estadoPago",
        "creadoPor",
        "flujoEstado",
        "mandanteId",
        "origen",
        "_ts",
      ].sort(),
    );
    expect(store.get(`${EDP_COL}/${r.id}`)).toMatchObject({
      nombreCorto: "Anticipo",
      mandanteId: "mand_1",
      fechaCorte: "2026-11-15",
      fechaEmision: "2026-11-16",
      porcentajeAvanceAcumulado: 20,
      porcentajeRetencionGarantia: 5,
      origen: "manual",
      _ts: "TS",
    });
  });

  it("devuelve el EDP tal como quedó guardado para que la lista lo muestre sin releer", async () => {
    const r = exitoso(await crear(manual()));
    const { _ts, ...guardado } = store.get(`${EDP_COL}/${r.id}`)!;
    void _ts;
    expect(r.edp).toEqual(guardado);
  });

  it("retención 0 es válida y no descuenta nada", async () => {
    const r = exitoso(await crear(manual({ porcentajeRetencionGarantia: 0 })));
    expect(r.edp).toMatchObject({ montoRetencionGarantia: 0, montoLiquidoAPagar: 1_190_000 });
  });
});

describe("EDP desde avance: líneas y montos salen de las partidas de la obra", () => {
  it("valoriza a precio con la configuración semilla y recalcula IVA, retención y líquido", async () => {
    sembrarPartida("pa1"); // 40 de 100 m3 a $1.000 → CD del período 40.000 (presupuesto 100.000)
    const r = exitoso(await crear(avance()));
    expect(r.edp.lineas).toHaveLength(1);
    expect(r.edp.lineas?.[0]).toMatchObject({ partidaId: "pa1", cantidadEjecutadaPeriodo: 40, montoCobrarPeriodo: 40_000 });
    expect(r.edp.montoTotalBruto).toBe(40_000);
    // GG 12 %, imprevistos 3 %, utilidad 8 % del presupuesto, en proporción al avance (40 %).
    expect(r.edp.valorizacion).toMatchObject({ gastosGenerales: 4_800, imprevistos: 1_200, utilidad: 3_200, neto: 49_200 });
    expect(r.edp).toMatchObject({
      montoNetoCobrado: 49_200,
      montoIvaCobrado: 9_348,
      montoTotalCobrado: 58_548,
      montoRetencionGarantia: 2_460,
      montoLiquidoAPagar: 56_088,
      porcentajeAvanceAcumulado: 40,
      porcentajeRetencionGarantia: 5,
      nombreCorto: "EDP N° 1",
      flujoEstado: "borrador",
      estadoPago: "pendiente",
      facturado: false,
      origen: "avance",
      creadoPor: "u-admin",
      organizationId: "org1",
      projectId: "p1",
    });
    expect(store.get(`${EDP_COL}/${r.id}`)).toMatchObject({ montoNetoCobrado: 49_200, _ts: "TS" });
  });

  it("la fecha de emisión es la fecha calendario de Chile, no la de UTC (F29 del mes correcto)", async () => {
    sembrarPartida("pa1");
    // 31-ene-2027 22:00 en Chile (verano, UTC-3) = 1-feb-2027 01:00 UTC.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-02-01T01:00:00Z"));
    try {
      const r = exitoso(await crear(avance()));
      expect(r.edp.fechaEmision).toBe("2027-01-31");
      expect(store.get(`${EDP_COL}/${r.id}`)).toMatchObject({ fechaEmision: "2027-01-31" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignora lo que el cliente diga del avance, de las líneas y de los montos", async () => {
    sembrarPartida("pa1");
    const r = exitoso(
      await crear(
        avance({
          montoNetoCobrado: 1,
          montoTotalBruto: 1,
          montoIvaCobrado: 1,
          montoLiquidoAPagar: 1,
          porcentajeAvanceAcumulado: 99,
          lineas: [{ partidaId: "inventada", montoCobrarPeriodo: 999_999_999 }],
        }),
      ),
    );
    expect(r.edp.lineas?.map((l) => l.partidaId)).toEqual(["pa1"]);
    expect(r.edp).toMatchObject({ montoTotalBruto: 40_000, montoNetoCobrado: 49_200, porcentajeAvanceAcumulado: 40 });
  });

  it("solo cobra el delta: lo ya facturado en EDP aprobados no se vuelve a cobrar", async () => {
    sembrarPartida("pa1", { cantidadEjecutada: 70, cantidadFacturada: 40 });
    sembrarPartida("pa2", { cantidadEjecutada: 10, cantidadFacturada: 10 }); // ya cobrada
    const r = exitoso(await crear(avance({ porcentajeRetencionGarantia: 0 })));
    expect(r.edp.lineas?.map((l) => l.partidaId)).toEqual(["pa1"]);
    expect(r.edp.lineas?.[0]).toMatchObject({ cantidadEjecutadaAnterior: 40, cantidadEjecutadaPeriodo: 30, cantidadAcumulada: 70 });
    expect(r.edp.montoTotalBruto).toBe(30_000);
  });

  it("usa la configuración económica del proyecto cuando existe", async () => {
    sembrarPartida("pa1");
    store.set(`${P}/configuracion/economica`, {
      ...CONFIGURACION_ECONOMICA_DEFAULT,
      ambito: "proyecto",
      proyectoId: "p1",
      version: 7,
      gastosGenerales: { pct: 20, base: "CD" },
    });
    const r = exitoso(await crear(avance({ porcentajeRetencionGarantia: 0 })));
    expect(r.edp.valorizacion).toMatchObject({
      gastosGenerales: 8_000, // 20 % de 100.000 × 40 %
      configuracion: { version: 7, ambito: "proyecto" },
    });
  });

  it("sin configuración de la obra usa la global de la plataforma", async () => {
    sembrarPartida("pa1");
    store.set("configuracion_economica/global", {
      ...CONFIGURACION_ECONOMICA_DEFAULT,
      version: 3,
      gastosGenerales: { pct: 10, base: "CD" },
    });
    const r = exitoso(await crear(avance({ porcentajeRetencionGarantia: 0 })));
    expect(r.edp.valorizacion).toMatchObject({ gastosGenerales: 4_000, configuracion: { version: 3, ambito: "global" } });
  });

  it("deja como respaldo los partes diarios cerrados desde el corte anterior", async () => {
    sembrarPartida("pa1");
    sembrarEdp("e1", { numeroEdp: 1, flujoEstado: "aprobado_mandante", fechaCorte: "2026-10-31", lineas: [] });
    for (const [fecha, numero, estado] of [
      ["2026-10-30", 1, "cerrado"], // antes del corte previo
      ["2026-11-03", 2, "cerrado"],
      ["2026-11-04", 3, "borrador"], // nunca respalda cobro
      ["2026-11-10", 4, "cerrado"],
      ["2026-11-20", 5, "cerrado"], // después del corte
    ] as const) {
      store.set(`${P}/partes_diarios/${fecha}`, { fecha, numero, estado });
    }
    const r = exitoso(await crear(avance()));
    expect(r.edp.numeroEdp).toBe(2);
    expect(r.edp.respaldoPartesDiarios).toEqual({
      desde: "2026-11-01",
      hasta: "2026-11-15",
      cantidad: 2,
      referencias: [
        { fecha: "2026-11-03", numero: 2 },
        { fecha: "2026-11-10", numero: 4 },
      ],
    });
  });

  it("una obra sin partidas crea un EDP en cero sin dividir por cero", async () => {
    const r = exitoso(await crear(avance()));
    expect(r.edp.lineas).toEqual([]);
    expect(r.edp).toMatchObject({ montoNetoCobrado: 0, montoLiquidoAPagar: 0, porcentajeAvanceAcumulado: 0 });
  });
});

describe("EDP desde avance: partes diarios del período sin cerrar", () => {
  const parte = (fecha: string, d: Record<string, unknown>) => void store.set(`${P}/partes_diarios/${fecha}`, { fecha, ...d });
  const conAvance = [{ partidaId: "pa1", cantidadHoy: 5 }];

  it("se detiene con aviso (cantidad y fechas) si hay partes en borrador con avance, y no escribe nada", async () => {
    sembrarPartida("pa1");
    parte("2026-11-04", { numero: 1, estado: "cerrado", avance: conAvance });
    parte("2026-11-06", { numero: 2, avance: conAvance }); // se guardó sin estado: borrador
    parte("2026-11-09", { numero: 3, estado: "borrador", avance: conAvance });
    const r = await crear(avance());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/2 partes diarios del período sin cerrar \(06-11-2026, 09-11-2026\)/);
    expect(r.partesEnBorrador).toEqual({ cantidad: 2, fechas: ["2026-11-06", "2026-11-09"] });
    expect(edps()).toHaveLength(0);
    expect(stats.escrituras).toBe(0);
  });

  it("con confirmarConBorradores crea el EDP igual", async () => {
    sembrarPartida("pa1");
    parte("2026-11-06", { numero: 2, estado: "borrador", avance: conAvance });
    const r = exitoso(await crear(avance({ confirmarConBorradores: true })));
    expect(r.edp.numeroEdp).toBe(1);
    expect(edps()).toHaveLength(1);
  });

  it("no avisa por borradores sin avance, fuera del período ni posteriores al corte", async () => {
    sembrarPartida("pa1");
    sembrarEdp("e1", { numeroEdp: 1, flujoEstado: "aprobado_mandante", fechaCorte: "2026-10-31", lineas: [] });
    parte("2026-11-03", { numero: 1, estado: "borrador", avance: [] }); // sin avance: no cambia el cobro
    parte("2026-10-20", { numero: 2, estado: "borrador", avance: conAvance }); // antes del corte previo
    parte("2026-11-20", { numero: 3, estado: "borrador", avance: conAvance }); // después del corte
    exitoso(await crear(avance()));
    expect(edps()).toHaveLength(2);
  });

  it("el EDP manual no se detiene (no cobra avance de partidas)", async () => {
    parte("2026-11-06", { numero: 2, estado: "borrador", avance: conAvance });
    exitoso(await crear(manual()));
  });
});

describe("validación de la solicitud y mensajes", () => {
  const sinEscrituras = () => {
    expect(edps()).toHaveLength(0);
    expect(stats.escrituras).toBe(0);
  };

  it.each([
    ["monto neto cero", manual({ montoNetoCobrado: 0 }), /mayor que cero/],
    ["monto neto negativo", manual({ montoNetoCobrado: -1 }), /mayor que cero/],
    ["retención mayor a 100", manual({ porcentajeRetencionGarantia: 150 }), /entre 0 y 100/],
    ["fecha de corte inválida", avance({ fechaCorte: "2026-13-40" }), /fecha de corte válida/],
    ["fecha de emisión inválida", manual({ fechaEmision: "mañana" }), /fecha de emisión válida/],
    ["origen desconocido", { ...manual(), origen: "otro" } as unknown as EntradaCrearEdp, /avance o con un monto manual/],
    ["entrada vacía", undefined as unknown as EntradaCrearEdp, /no es válida/],
  ])("rechaza %s sin escribir nada", async (_nombre, entrada, mensaje) => {
    expect(fallo(await crear(entrada))).toMatch(mensaje);
    sinEscrituras();
  });

  it("un fallo interno de Firestore se muestra en español, sin texto técnico", async () => {
    stats.fallaAlConfirmar = new Error("PERMISSION_DENIED: false for 'create' @ L713");
    const error = fallo(await crear(manual()));
    expect(error).not.toMatch(/PERMISSION_DENIED|@ L\d+|Firestore/i);
    expect(error).toMatch(/No tienes permiso/);
    sinEscrituras();
  });

  it("un error desconocido cae en el mensaje genérico del módulo", async () => {
    stats.fallaAlConfirmar = Object.assign(new Error("INTERNAL: stack overflow in rpc"), { code: "internal" });
    expect(fallo(await crear(manual()))).toBe("No se pudo crear el estado de pago. No se guardó nada — inténtalo de nuevo.");
    sinEscrituras();
  });
});

describe("EDP anulado", () => {
  it.each(["avance", "manual"])(
    "un EDP anulado (que cobraba partidas) no bloquea el siguiente (%s) y su número no se reutiliza",
    async (origen) => {
      sembrarEdp("e4", {
        numeroEdp: 4,
        flujoEstado: "anulado",
        motivoAnulacion: "Corte equivocado",
        lineas: [{ partidaId: "pa1" }],
      });
      sembrarPartida("pa1");
      const r = exitoso(await crear(origen === "avance" ? avance() : manual()));
      expect(r.edp.numeroEdp).toBe(5);
      expect(numeros()).toEqual([4, 5]);
      expect(store.get(`${EDP_COL}/e4`)?.flujoEstado).toBe("anulado");
    },
  );

  it("un anulado posterior no esconde un EDP vigente que sigue pendiente", async () => {
    sembrarEdp("e4", { numeroEdp: 4, flujoEstado: "enviado", lineas: [{ partidaId: "pa1" }] });
    sembrarEdp("e5", { numeroEdp: 5, flujoEstado: "anulado", lineas: [{ partidaId: "pa1" }] });
    expect(fallo(await crear(manual()))).toMatch(/N° 4 todavía no está aprobado/);
    expect(numeros()).toEqual([4, 5]);
  });

  it("el corte del período sale del último EDP vigente, no del anulado", async () => {
    sembrarPartida("pa1");
    sembrarEdp("e1", { numeroEdp: 1, flujoEstado: "aprobado_mandante", fechaCorte: "2026-10-31", lineas: [] });
    // El anulado tenía un corte posterior: si contara, el parte del 05-11 quedaría fuera del período.
    sembrarEdp("e2", { numeroEdp: 2, flujoEstado: "anulado", fechaCorte: "2026-11-10", lineas: [{ partidaId: "pa1" }] });
    store.set(`${P}/partes_diarios/2026-11-05`, {
      fecha: "2026-11-05",
      numero: 1,
      estado: "borrador",
      avance: [{ partidaId: "pa1", cantidadHoy: 3 }],
    });
    const r = await crear(avance());
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.partesEnBorrador).toEqual({ cantidad: 1, fechas: ["2026-11-05"] });
    expect(numeros()).toEqual([1, 2]);
  });
});
