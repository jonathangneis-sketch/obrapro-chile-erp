/**
 * Pruebas de `verificarPinFirma` contra una base en memoria.
 *
 * El modelo de amenazas del 27-dic-2026 reprodujo dos defectos:
 *  1. Tras vencer un bloqueo, el contador se reiniciaba en 1 en cada fallo y
 *     `pinBloqueadoHasta` nunca se limpiaba: el PIN no volvía a bloquearse.
 *  2. La lectura y la escritura del contador eran separadas: intentos
 *     simultáneos leían el mismo valor y ninguno bloqueaba.
 *
 * La base falsa imita lo que importa de Firestore: `runTransaction` bloquea el
 * documento (las transacciones se ejecutan una tras otra), mientras que
 * `get`/`update` sueltos ceden el turno entre uno y otro, como en la red.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BLOQUEO_PIN_MS,
  MAX_INTENTOS_PIN,
  hashPin,
  verificarPinFirma,
} from "../pinFirma";

type Fila = Record<string, unknown>;

const estado = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

function dbEnMemoria(inicial: Record<string, Fila>, opciones: { fallaEscritura?: boolean } = {}) {
  const filas = new Map<string, Fila>(Object.entries(inicial).map(([k, v]) => [k, { ...v }]));
  let cola: Promise<unknown> = Promise.resolve();
  const cede = () => new Promise<void>((r) => setImmediate(r));

  const ref = (id: string) => ({
    id,
    async get() {
      await cede();
      const f = filas.get(id);
      return { exists: f !== undefined, data: () => (f ? { ...f } : undefined) };
    },
    async update(datos: Fila) {
      await cede();
      if (opciones.fallaEscritura) throw new Error("fallo de escritura simulado");
      filas.set(id, { ...(filas.get(id) ?? {}), ...datos });
    },
  });

  const db = {
    collection: () => ({ doc: ref }),
    runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const turno = cola.then(async () => {
        const pendientes: Array<[string, Fila]> = [];
        const tx = {
          async get(r: { id: string }) {
            await cede();
            const f = filas.get(r.id);
            return { exists: f !== undefined, data: () => (f ? { ...f } : undefined) };
          },
          update(r: { id: string }, datos: Fila) {
            if (opciones.fallaEscritura) throw new Error("fallo de escritura simulado");
            pendientes.push([r.id, datos]);
          },
        };
        const resultado = await fn(tx);
        for (const [id, datos] of pendientes) filas.set(id, { ...(filas.get(id) ?? {}), ...datos });
        return resultado;
      });
      cola = turno.catch(() => undefined);
      return turno;
    },
  };
  return { db, fila: (id: string) => filas.get(id) };
}

const PIN = "482915";
const MALO = "000000";
const AHORA = new Date("2026-12-27T15:00:00Z").getTime();

function conPin(extra: Fila = {}): Fila {
  const { hash, salt } = hashPin(PIN);
  return { organizationId: "orgA", pinFirmaHash: hash, pinFirmaSalt: salt, ...extra };
}

let mem: ReturnType<typeof dbEnMemoria>;
function iniciar(fila: Fila, opciones?: { fallaEscritura?: boolean }) {
  mem = dbEnMemoria({ t1: fila }, opciones);
  estado.db = mem.db;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(AHORA);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("verificarPinFirma", () => {
  it("acepta el PIN correcto y no escribe si no hay nada que limpiar", async () => {
    iniciar(conPin());
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
    expect(mem.fila("t1")?.pinIntentosFallidos).toBeUndefined();
  });

  it("acepta un PIN legado de 4 dígitos", async () => {
    const { hash, salt } = hashPin("1234");
    iniciar({ organizationId: "orgA", pinFirmaHash: hash, pinFirmaSalt: salt });
    expect(await verificarPinFirma("t1", "1234")).toEqual({ ok: true });
  });

  it("cuenta los fallos y bloquea al llegar al máximo", async () => {
    iniciar(conPin());
    for (let i = 1; i < MAX_INTENTOS_PIN; i++) {
      const r = await verificarPinFirma("t1", MALO);
      expect(r).toMatchObject({ ok: false, status: 401, intentosRestantes: MAX_INTENTOS_PIN - i });
    }
    const ultimo = await verificarPinFirma("t1", MALO);
    expect(ultimo).toMatchObject({ ok: false, status: 423, pinBloqueado: true });
    expect(mem.fila("t1")?.pinBloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("con el bloqueo vigente rechaza incluso el PIN correcto y no cambia nada", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA + 60_000, pinIntentosFallidos: 0 }));
    const antes = { ...mem.fila("t1") };
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 423, pinBloqueado: true });
    expect(mem.fila("t1")).toEqual(antes);
  });

  it("REGRESIÓN: vencido el bloqueo, vuelve a bloquear tras 5 fallos seguidos", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    const resultados: number[] = [];
    for (let i = 0; i < MAX_INTENTOS_PIN; i++) {
      const r = await verificarPinFirma("t1", MALO);
      resultados.push(r.ok ? 200 : r.status);
    }
    expect(resultados).toEqual([401, 401, 401, 401, 423]);
    expect(mem.fila("t1")?.pinBloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("REGRESIÓN: el primer fallo tras un bloqueo vencido limpia pinBloqueadoHasta", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    await verificarPinFirma("t1", MALO);
    expect(mem.fila("t1")?.pinBloqueadoHasta).toBe(0);
    expect(mem.fila("t1")?.pinIntentosFallidos).toBe(1);
  });

  it("tras un bloqueo vencido, el PIN correcto entra y deja los contadores en cero", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
    expect(mem.fila("t1")).toMatchObject({ pinBloqueadoHasta: 0, pinIntentosFallidos: 0 });
  });

  it("un acierto reinicia los fallos acumulados", async () => {
    iniciar(conPin({ pinIntentosFallidos: 3 }));
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
    expect(mem.fila("t1")?.pinIntentosFallidos).toBe(0);
  });

  it("CARRERA: intentos simultáneos erróneos bloquean igual (5 por ventana, no más)", async () => {
    iniciar(conPin());
    const rs = await Promise.all(Array.from({ length: 20 }, () => verificarPinFirma("t1", MALO)));
    const estados = rs.map((r) => (r.ok ? 200 : r.status));
    expect(estados.filter((s) => s === 401)).toHaveLength(MAX_INTENTOS_PIN - 1);
    expect(estados.filter((s) => s === 423)).toHaveLength(20 - (MAX_INTENTOS_PIN - 1));
    expect(mem.fila("t1")?.pinBloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("CARRERA tras un bloqueo vencido: también bloquea", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    const rs = await Promise.all(Array.from({ length: 20 }, () => verificarPinFirma("t1", MALO)));
    const estados = rs.map((r) => (r.ok ? 200 : r.status));
    expect(estados.filter((s) => s === 401)).toHaveLength(MAX_INTENTOS_PIN - 1);
    expect(estados.filter((s) => s === 423).length).toBeGreaterThan(0);
    expect(mem.fila("t1")?.pinBloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("un PIN con formato inválido da 400 y no cuenta como intento", async () => {
    iniciar(conPin());
    expect(await verificarPinFirma("t1", "abc")).toMatchObject({ ok: false, status: 400 });
    expect(await verificarPinFirma("t1", 123456)).toMatchObject({ ok: false, status: 400 });
    expect(mem.fila("t1")?.pinIntentosFallidos).toBeUndefined();
  });

  it("sin PIN configurado responde 409", async () => {
    iniciar({ organizationId: "orgA" });
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 409, pinNoConfigurado: true });
  });

  it("falla cerrado (503) si no puede registrar el intento fallido", async () => {
    iniciar(conPin(), { fallaEscritura: true });
    expect(await verificarPinFirma("t1", MALO)).toMatchObject({ ok: false, status: 503 });
  });

  it("falla cerrado (503) si la lectura de la ficha falla", async () => {
    estado.db = {
      collection: () => ({ doc: () => ({ get: async () => { throw new Error("sin red"); } }) }),
      runTransaction: async () => { throw new Error("sin red"); },
    };
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 503 });
  });
});
