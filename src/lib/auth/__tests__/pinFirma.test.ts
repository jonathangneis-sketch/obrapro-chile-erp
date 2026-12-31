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
  estadoBloqueoPin,
  guardarPinFirma,
  hashPin,
  limpiarBloqueoPin,
  tienePinFirma,
  verificarPinFirma,
} from "../pinFirma";

type Fila = Record<string, unknown>;

const estado = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

const BORRAR = vi.hoisted(() => "__BORRAR__");
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { delete: () => BORRAR, serverTimestamp: () => "SERVER_TS" },
}));

function aplicar(previo: Fila | undefined, datos: Fila): Fila {
  const nuevo: Fila = { ...(previo ?? {}), ...datos };
  for (const [k, v] of Object.entries(nuevo)) if (v === BORRAR) delete nuevo[k];
  return nuevo;
}

function dbEnMemoria(inicial: Record<string, Fila>, opciones: { fallaEscritura?: boolean } = {}) {
  const filas = new Map<string, Fila>(
    Object.entries(inicial).map(([k, v]) => [`trabajadores/${k}`, { ...v }]),
  );
  let cola: Promise<unknown> = Promise.resolve();
  const cede = () => new Promise<void>((r) => setImmediate(r));
  const foto = (ruta: string) => {
    const f = filas.get(ruta);
    return { exists: f !== undefined, data: () => (f ? { ...f } : undefined) };
  };

  const ref = (ruta: string) => ({
    ruta,
    async get() {
      await cede();
      return foto(ruta);
    },
  });

  const db = {
    collection: (col: string) => ({ doc: (id: string) => ref(`${col}/${id}`) }),
    runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const turno = cola.then(async () => {
        const pendientes: Array<() => void> = [];
        const anotar = (op: () => void) => {
          if (opciones.fallaEscritura) throw new Error("fallo de escritura simulado");
          pendientes.push(op);
        };
        const tx = {
          async get(r: { ruta: string }) {
            await cede();
            return foto(r.ruta);
          },
          set(r: { ruta: string }, datos: Fila) {
            anotar(() => filas.set(r.ruta, { ...datos }));
          },
          update(r: { ruta: string }, datos: Fila) {
            anotar(() => filas.set(r.ruta, aplicar(filas.get(r.ruta), datos)));
          },
        };
        const resultado = await fn(tx);
        pendientes.forEach((op) => op());
        return resultado;
      });
      cola = turno.catch(() => undefined);
      return turno;
    },
  };
  return {
    db,
    ficha: (id: string) => filas.get(`trabajadores/${id}`),
    pin: (id: string) => filas.get(`pin_firmas/${id}`),
    /** Atajo para el registro ya trasladado. */
    fila: (id: string) => filas.get(`pin_firmas/${id}`),
    poner: (ruta: string, datos: Fila) => filas.set(ruta, datos),
  };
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
    expect(mem.fila("t1")?.intentosFallidos).toBe(0);
  });

  it("acepta un PIN legado de 4 dígitos donde se admite (marcaje y cambio de PIN)", async () => {
    const { hash, salt } = hashPin("1234");
    iniciar({ organizationId: "orgA", pinFirmaHash: hash, pinFirmaSalt: salt });
    expect(await verificarPinFirma("t1", "1234", { admitirPinCorto: true })).toEqual({ ok: true });
    expect(mem.fila("t1")?.debeCambiar).toBe(true);
  });

  it("con un PIN de 4 dígitos no deja firmar: pide cambiarlo, sin contar un fallo ni bloquear", async () => {
    const { hash, salt } = hashPin("1234");
    iniciar({ organizationId: "orgA", pinFirmaHash: hash, pinFirmaSalt: salt });
    for (let i = 0; i < 7; i++) {
      expect(await verificarPinFirma("t1", "1234")).toMatchObject({ ok: false, status: 409, pinDebeCambiar: true });
    }
    expect(mem.fila("t1")).toMatchObject({ debeCambiar: true, intentosFallidos: 0, bloqueadoHasta: 0 });
    // Un fallo posterior conserva la marca; con el PIN nuevo de 6 desaparece.
    await verificarPinFirma("t1", "0000");
    expect(mem.fila("t1")?.debeCambiar).toBe(true);
    await guardarPinFirma("t1", PIN);
    expect(mem.fila("t1")?.debeCambiar).toBeUndefined();
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
  });

  it("cuenta los fallos y bloquea al llegar al máximo", async () => {
    iniciar(conPin());
    for (let i = 1; i < MAX_INTENTOS_PIN; i++) {
      const r = await verificarPinFirma("t1", MALO);
      expect(r).toMatchObject({ ok: false, status: 401, intentosRestantes: MAX_INTENTOS_PIN - i });
    }
    const ultimo = await verificarPinFirma("t1", MALO);
    expect(ultimo).toMatchObject({ ok: false, status: 423, pinBloqueado: true });
    expect(mem.fila("t1")?.bloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("con el bloqueo vigente rechaza incluso el PIN correcto y no cambia nada", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA + 60_000, pinIntentosFallidos: 0 }));
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 423, pinBloqueado: true });
    expect(mem.fila("t1")).toMatchObject({ bloqueadoHasta: AHORA + 60_000, intentosFallidos: 0 });
  });

  it("REGRESIÓN: vencido el bloqueo, vuelve a bloquear tras 5 fallos seguidos", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    const resultados: number[] = [];
    for (let i = 0; i < MAX_INTENTOS_PIN; i++) {
      const r = await verificarPinFirma("t1", MALO);
      resultados.push(r.ok ? 200 : r.status);
    }
    expect(resultados).toEqual([401, 401, 401, 401, 423]);
    expect(mem.fila("t1")?.bloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("REGRESIÓN: el primer fallo tras un bloqueo vencido limpia pinBloqueadoHasta", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    await verificarPinFirma("t1", MALO);
    expect(mem.fila("t1")?.bloqueadoHasta).toBe(0);
    expect(mem.fila("t1")?.intentosFallidos).toBe(1);
  });

  it("tras un bloqueo vencido, el PIN correcto entra y deja los contadores en cero", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
    expect(mem.fila("t1")).toMatchObject({ bloqueadoHasta: 0, intentosFallidos: 0 });
  });

  it("un acierto reinicia los fallos acumulados", async () => {
    iniciar(conPin({ pinIntentosFallidos: 3 }));
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
    expect(mem.fila("t1")?.intentosFallidos).toBe(0);
  });

  it("CARRERA: intentos simultáneos erróneos bloquean igual (5 por ventana, no más)", async () => {
    iniciar(conPin());
    const rs = await Promise.all(Array.from({ length: 20 }, () => verificarPinFirma("t1", MALO)));
    const estados = rs.map((r) => (r.ok ? 200 : r.status));
    expect(estados.filter((s) => s === 401)).toHaveLength(MAX_INTENTOS_PIN - 1);
    expect(estados.filter((s) => s === 423)).toHaveLength(20 - (MAX_INTENTOS_PIN - 1));
    expect(mem.fila("t1")?.bloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("CARRERA tras un bloqueo vencido: también bloquea", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA - 1_000, pinIntentosFallidos: 0 }));
    const rs = await Promise.all(Array.from({ length: 20 }, () => verificarPinFirma("t1", MALO)));
    const estados = rs.map((r) => (r.ok ? 200 : r.status));
    expect(estados.filter((s) => s === 401)).toHaveLength(MAX_INTENTOS_PIN - 1);
    expect(estados.filter((s) => s === 423).length).toBeGreaterThan(0);
    expect(mem.fila("t1")?.bloqueadoHasta).toBe(AHORA + BLOQUEO_PIN_MS);
  });

  it("un PIN con formato inválido da 400 y no cuenta como intento", async () => {
    iniciar(conPin());
    expect(await verificarPinFirma("t1", "abc")).toMatchObject({ ok: false, status: 400 });
    expect(await verificarPinFirma("t1", 123456)).toMatchObject({ ok: false, status: 400 });
    expect(mem.pin("t1")).toBeUndefined();
    expect(mem.ficha("t1")?.pinIntentosFallidos).toBeUndefined();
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

describe("traslado del hash fuera de la ficha", () => {
  const CAMPOS = [
    "pinFirmaHash", "pinFirmaSalt", "pinFirmaConfiguradoEn",
    "pinIntentosFallidos", "pinBloqueadoHasta", "pinUltimoIntentoFallido",
  ];
  const sinRastro = () => {
    for (const c of CAMPOS) expect(mem.ficha("t1")).not.toHaveProperty(c);
  };

  it.each([
    ["acierto", PIN],
    ["fallo", MALO],
  ])("al verificar (%s) el hash pasa a pin_firmas y sale de la ficha", async (_caso, pin) => {
    const antes = conPin({ pinIntentosFallidos: 2, nombres: "Ana" });
    iniciar(antes);
    await verificarPinFirma("t1", pin);
    sinRastro();
    expect(mem.ficha("t1")?.nombres).toBe("Ana");
    expect(mem.pin("t1")).toMatchObject({
      organizationId: "orgA",
      hash: antes.pinFirmaHash,
      salt: antes.pinFirmaSalt,
    });
    // Y sigue funcionando desde la ubicación nueva.
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
  });

  it("con pin_firmas manda ese registro, no un hash que aparezca en la ficha", async () => {
    iniciar(conPin());
    await verificarPinFirma("t1", PIN);
    const otro = hashPin("111111");
    mem.poner("trabajadores/t1", { organizationId: "orgA", pinFirmaHash: otro.hash, pinFirmaSalt: otro.salt });
    expect(await verificarPinFirma("t1", "111111")).toMatchObject({ ok: false, status: 401 });
    sinRastro();
  });

  it("un registro de otra organización con el mismo id no vale", async () => {
    iniciar({ organizationId: "orgB" });
    const { hash, salt } = hashPin(PIN);
    mem.poner("pin_firmas/t1", { organizationId: "orgA", hash, salt });
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 409 });
  });

  it("sin ficha no hay firma, aunque quede el registro", async () => {
    iniciar(conPin());
    const { hash, salt } = hashPin(PIN);
    mem.poner("pin_firmas/t2", { organizationId: "orgA", hash, salt });
    expect(await verificarPinFirma("t2", PIN)).toMatchObject({ ok: false, status: 409 });
  });

  it("guardarPinFirma deja el PIN solo en pin_firmas, conserva contadores y nunca el PIN en claro", async () => {
    iniciar(conPin({ pinIntentosFallidos: 3 }));
    await guardarPinFirma("t1", "135790");
    sinRastro();
    expect(mem.pin("t1")).toMatchObject({ intentosFallidos: 3, configuradoEn: "SERVER_TS" });
    expect(JSON.stringify(mem.pin("t1"))).not.toContain("135790");
    expect(await verificarPinFirma("t1", "135790")).toEqual({ ok: true });
    expect(await verificarPinFirma("t1", PIN)).toMatchObject({ ok: false, status: 401 });
  });

  it("tienePinFirma reconoce la ficha antigua y el registro nuevo", async () => {
    iniciar(conPin());
    expect(await tienePinFirma("t1", mem.ficha("t1")!)).toBe(true);
    await verificarPinFirma("t1", PIN);
    expect(await tienePinFirma("t1", mem.ficha("t1")!)).toBe(true);
    expect(await tienePinFirma("t1", { organizationId: "orgB" })).toBe(false);
  });

  it("limpiarBloqueoPin levanta el bloqueo sin tocar el PIN, venga de donde venga", async () => {
    iniciar(conPin({ pinBloqueadoHasta: AHORA + 60_000, pinIntentosFallidos: 2 }));
    expect(await estadoBloqueoPin("t1", mem.ficha("t1")!)).toEqual({
      bloqueadoHasta: AHORA + 60_000,
      intentosFallidos: 2,
    });
    await limpiarBloqueoPin("t1");
    sinRastro();
    expect(mem.pin("t1")).toMatchObject({ bloqueadoHasta: 0, intentosFallidos: 0 });
    expect(await verificarPinFirma("t1", PIN)).toEqual({ ok: true });
  });
});
