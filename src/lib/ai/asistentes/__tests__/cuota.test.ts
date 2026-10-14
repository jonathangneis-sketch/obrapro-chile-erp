import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

// FieldValue.increment se simula como un marcador que el Firestore falso interpreta.
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => ({ __incremento: n }) },
}));

import {
  claveMes,
  consumirCuotaIA,
  crearRepositorioUsoFirestore,
  devolverCuotaIA,
  estadoCuotaParaJSON,
  exigirPlanIA,
  leerEstadoCuota,
  setRepositorioUsoParaTests,
  type FirestoreMinimo,
  type RepositorioUso,
  type SolicitudConsumo,
} from "../cuota";
import { ErrorAsistente } from "../tipos";
import { planLimits } from "@/types/billing";

// ── Firestore falso: documentos en un Map, transacciones serializadas ────────
type Doc = Record<string, unknown>;

function aplicar(actual: Doc, parche: Doc): Doc {
  const salida: Doc = { ...actual };
  for (const [k, v] of Object.entries(parche)) {
    if (v && typeof v === "object" && "__incremento" in (v as object)) {
      salida[k] = ((salida[k] as number) ?? 0) + (v as { __incremento: number }).__incremento;
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      salida[k] = aplicar((salida[k] as Doc) ?? {}, v as Doc);
    } else {
      salida[k] = v;
    }
  }
  return salida;
}

function crearDbFalso() {
  const docs = new Map<string, Doc>();
  let cola: Promise<unknown> = Promise.resolve();
  const ref = (path: string) => ({ path });
  const db: FirestoreMinimo & { docs: Map<string, Doc> } = {
    docs,
    collection: (c1: string) => ({
      doc: (d1: string) => ({
        collection: (c2: string) => ({ doc: (d2: string) => ref(`${c1}/${d1}/${c2}/${d2}`) }),
      }),
    }),
    runTransaction<T>(fn: (tx: never) => Promise<T>): Promise<T> {
      // Serializa: emula el aislamiento de una transacción de Firestore.
      const ejecutar = async () => {
        const escrituras: Array<[string, Doc, boolean]> = [];
        const tx = {
          get: async (r: { path: string }) => ({
            exists: docs.has(r.path),
            data: () => docs.get(r.path),
          }),
          set: (r: { path: string }, data: Doc, op?: { merge: boolean }) => {
            escrituras.push([r.path, data, !!op?.merge]);
          },
        };
        const out = await fn(tx as never);
        for (const [path, data, merge] of escrituras) {
          docs.set(path, merge ? aplicar(docs.get(path) ?? {}, data) : aplicar({}, data));
        }
        return out;
      };
      const p = cola.then(ejecutar, ejecutar);
      cola = p.catch(() => undefined);
      return p;
    },
  } as never;
  return db;
}

const RUTA = (org: string, mes: string) => `organizaciones/${org}/uso_ia/${mes}`;
const sol = (o: Partial<SolicitudConsumo> = {}): SolicitudConsumo => ({
  organizationId: "org1",
  mes: "2026-10",
  asistente: "lookahead",
  uid: "u1",
  cantidad: 1,
  limite: 3,
  ...o,
});

describe("claveMes", () => {
  it("usa el mes calendario de Chile, no el UTC", () => {
    // 1-nov 02:00 UTC = 31-oct 23:00 en Santiago (UTC-3 en verano, UTC-4 en invierno)
    expect(claveMes(new Date("2026-11-01T02:00:00Z"))).toBe("2026-10");
    expect(claveMes(new Date("2026-11-01T04:00:00Z"))).toBe("2026-11");
    expect(claveMes(new Date("2026-01-15T12:00:00Z"))).toBe("2026-01");
    expect(claveMes(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12");
  });
});

describe("repositorio Firestore (transacción + increment)", () => {
  it("escribe en organizaciones/{orgId}/uso_ia/{yyyy-mm} y suma por asistente", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    expect(await repo.consumir(sol())).toEqual({ permitido: true, usado: 1 });
    expect(await repo.consumir(sol({ asistente: "reuniones", uid: "u2" }))).toEqual({ permitido: true, usado: 2 });
    const d = db.docs.get(RUTA("org1", "2026-10"))!;
    expect(d).toMatchObject({
      mes: "2026-10",
      consultas: 2,
      porAsistente: { lookahead: 1, reuniones: 1 },
      ultimoUid: "u2",
    });
    expect(typeof d.actualizadoEn).toBe("string");
  });

  it("rechaza cuando se alcanza el límite y NO escribe nada", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    for (let i = 0; i < 3; i++) await repo.consumir(sol());
    const antes = JSON.stringify(db.docs.get(RUTA("org1", "2026-10")));
    expect(await repo.consumir(sol())).toEqual({ permitido: false, usado: 3 });
    expect(JSON.stringify(db.docs.get(RUTA("org1", "2026-10")))).toBe(antes);
  });

  it("es atómico: 20 solicitudes simultáneas con límite 5 → exactamente 5 pasan", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    const res = await Promise.all(Array.from({ length: 20 }, () => repo.consumir(sol({ limite: 5 }))));
    expect(res.filter((r) => r.permitido)).toHaveLength(5);
    expect(db.docs.get(RUTA("org1", "2026-10"))!.consultas).toBe(5);
  });

  it("límite Infinity = sin tope; consumos por lote respetan el tope exacto", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    for (let i = 0; i < 50; i++) await repo.consumir(sol({ limite: Infinity }));
    expect((await repo.leer("org1", "2026-10")).consultas).toBe(50);
    const db2 = crearDbFalso();
    const repo2 = crearRepositorioUsoFirestore(() => db2);
    expect((await repo2.consumir(sol({ cantidad: 3, limite: 3 }))).permitido).toBe(true);
    expect((await repo2.consumir(sol({ cantidad: 1, limite: 3 }))).permitido).toBe(false);
    expect((await repo2.consumir(sol({ cantidad: 2, limite: 4, organizationId: "org2" }))).permitido).toBe(true);
    expect((await repo2.consumir(sol({ cantidad: 3, limite: 4, organizationId: "org2" }))).permitido).toBe(false);
  });

  it("aísla organizaciones y meses", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    await repo.consumir(sol());
    await repo.consumir(sol({ organizationId: "org2" }));
    await repo.consumir(sol({ mes: "2026-11" }));
    expect((await repo.leer("org1", "2026-10")).consultas).toBe(1);
    expect((await repo.leer("org2", "2026-10")).consultas).toBe(1);
    expect((await repo.leer("org1", "2026-11")).consultas).toBe(1);
    expect(await repo.leer("org3", "2026-10")).toEqual({ mes: "2026-10", consultas: 0, porAsistente: {} });
  });

  it("devolver resta, no baja de cero y no hace nada si no existe", async () => {
    const db = crearDbFalso();
    const repo = crearRepositorioUsoFirestore(() => db);
    const sinLimite = { organizationId: "org1", mes: "2026-10", asistente: "lookahead", uid: "u1", cantidad: 1 };
    await repo.devolver(sinLimite); // doc inexistente: no falla ni crea
    expect(db.docs.size).toBe(0);
    await repo.consumir(sol());
    await repo.devolver(sinLimite);
    await repo.devolver(sinLimite); // doble devolución: no queda saldo a favor
    const uso = await repo.leer("org1", "2026-10");
    expect(uso.consultas).toBe(0);
    expect(uso.porAsistente.lookahead).toBe(0);
  });
});

// ── Repositorio en memoria para probar la lógica de plan/cuota ───────────────
function repoMemoria() {
  const usado = new Map<string, number>();
  const log: string[] = [];
  const repo: RepositorioUso = {
    async consumir(s) {
      const k = `${s.organizationId}/${s.mes}`;
      const u = usado.get(k) ?? 0;
      log.push(`consumir:${s.asistente}:${s.cantidad}:${s.limite}`);
      if (u + s.cantidad > s.limite) return { permitido: false, usado: u };
      usado.set(k, u + s.cantidad);
      return { permitido: true, usado: u + s.cantidad };
    },
    async devolver(s) {
      const k = `${s.organizationId}/${s.mes}`;
      usado.set(k, Math.max((usado.get(k) ?? 0) - s.cantidad, 0));
      log.push(`devolver:${s.cantidad}`);
    },
    async leer(org, mes) {
      return { mes, consultas: usado.get(`${org}/${mes}`) ?? 0, porAsistente: {} };
    },
  };
  return { repo, usado, log };
}

describe("plan y cuota", () => {
  let mem: ReturnType<typeof repoMemoria>;
  beforeEach(() => {
    mem = repoMemoria();
    setRepositorioUsoParaTests(mem.repo);
  });
  afterEach(() => setRepositorioUsoParaTests(null));

  const ahora = new Date("2026-10-14T15:00:00Z");
  const base = { organizationId: "org1", asistente: "expediente", uid: "u1", ahora };

  it("los planes sin IA (free, estudio) → plan_sin_ia (402) sin tocar el contador", async () => {
    for (const plan of ["free", "estudio", undefined, "inventado"]) {
      const err = (await consumirCuotaIA({ ...base, plan }).catch((e: unknown) => e)) as ErrorAsistente;
      expect(err).toMatchObject({ codigo: "plan_sin_ia", status: 402 });
    }
    expect(mem.log).toEqual([]);
    expect(() => exigirPlanIA("free")).toThrowError(/Facturación/);
    expect(() => exigirPlanIA("pro")).not.toThrow();
  });

  it("lee el límite desde planLimits: pro = iaConsultasMes", async () => {
    const limite = planLimits("pro").iaConsultasMes;
    expect(limite).toBe(500);
    const e = await consumirCuotaIA({ ...base, plan: "pro" });
    expect(e).toMatchObject({ plan: "pro", mes: "2026-10", usado: 1, limite: 500, restante: 499 });
    expect(mem.log[0]).toBe("consumir:expediente:1:500");
  });

  it("se agota en el límite exacto con cuota_agotada (429) y no consume de más", async () => {
    mem.usado.set("org1/2026-10", 499);
    await expect(consumirCuotaIA({ ...base, plan: "pro" })).resolves.toMatchObject({ usado: 500, restante: 0 });
    const err = (await consumirCuotaIA({ ...base, plan: "pro" }).catch((e: unknown) => e)) as ErrorAsistente;
    expect(err).toMatchObject({ codigo: "cuota_agotada", status: 429 });
    expect(err.message).toMatch(/500 consultas/);
    expect(mem.usado.get("org1/2026-10")).toBe(500);
  });

  it("enterprise no tiene tope (Infinity) y se serializa como null", async () => {
    const e = await consumirCuotaIA({ ...base, plan: "enterprise", cantidad: 1000 });
    expect(e.limite).toBe(Infinity);
    expect(e.restante).toBe(Infinity);
    expect(estadoCuotaParaJSON(e)).toEqual({ plan: "enterprise", mes: "2026-10", usado: 1000, limite: null, restante: null });
    expect(JSON.parse(JSON.stringify(estadoCuotaParaJSON(e))).limite).toBeNull();
  });

  it("el mes nuevo parte de cero", async () => {
    mem.usado.set("org1/2026-10", 500);
    const e = await consumirCuotaIA({ ...base, plan: "pro", ahora: new Date("2026-11-02T12:00:00Z") });
    expect(e).toMatchObject({ mes: "2026-11", usado: 1 });
  });

  it("cantidad inválida lanza RangeError", async () => {
    await expect(consumirCuotaIA({ ...base, plan: "pro", cantidad: 0 })).rejects.toBeInstanceOf(RangeError);
    await expect(consumirCuotaIA({ ...base, plan: "pro", cantidad: 1.5 })).rejects.toBeInstanceOf(RangeError);
  });

  it("devolverCuotaIA devuelve lo consumido y nunca propaga errores", async () => {
    await consumirCuotaIA({ ...base, plan: "pro", cantidad: 2 });
    await devolverCuotaIA({ ...base, cantidad: 2, mes: "2026-10" });
    expect(mem.usado.get("org1/2026-10")).toBe(0);

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    setRepositorioUsoParaTests({ ...mem.repo, devolver: async () => { throw new Error("firestore caído"); } });
    await expect(devolverCuotaIA({ ...base })).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalled();
  });

  it("leerEstadoCuota no consume", async () => {
    mem.usado.set("org1/2026-10", 40);
    const e = await leerEstadoCuota("org1", "pro", ahora);
    expect(e).toMatchObject({ usado: 40, limite: 500, restante: 460 });
    expect(mem.usado.get("org1/2026-10")).toBe(40);
    const libre = await leerEstadoCuota("org1", "free", ahora);
    expect(libre).toMatchObject({ limite: 0, restante: 0 });
  });
});
