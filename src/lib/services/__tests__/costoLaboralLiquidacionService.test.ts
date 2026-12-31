/* eslint-disable @typescript-eslint/no-explicit-any -- Firestore Admin falso en memoria: solo se tipa lo que el servicio usa */
/**
 * Costo laboral de una liquidación, probado contra un Firestore Admin falso en
 * memoria (datos inventados). Invariantes:
 *  - La mano de obra de un trabajador y mes se cuenta UNA vez: o la estimación
 *    por asistencia, o el costo real de la liquidación; nunca las dos.
 *  - Sin proyecto: destino explícito «sin_proyecto» y aviso; nunca «mo_general».
 *  - Idempotente: repetir o reliquidar no duplica (solo escribe diferencias).
 *  - Cuenta por pagar de sueldo y Previred: una por liquidación y concepto.
 *  - Los asientos antiguos (incluso en «mo_general») se siguen leyendo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, fakeDb, resetStore } = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store = new Map<string, Doc>();
  let seq = 0;
  const apply = (prev: Doc | undefined, patch: Doc, merge: boolean): Doc => {
    const base: Doc = merge ? { ...(prev ?? {}) } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === "object" && "__inc" in v) base[k] = Number(base[k] ?? 0) + Number((v as { __inc: number }).__inc);
      else if (v && typeof v === "object" && "__ts" in v) base[k] = "TS";
      else if (v !== undefined) base[k] = structuredClone(v);
    }
    return base;
  };
  const snap = (path: string) => ({
    exists: store.has(path),
    id: path.split("/").pop()!,
    ref: docRef(path),
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });
  const docRef = (path: string): any => ({
    path,
    id: path.split("/").pop(),
    collection: (c: string) => colRef(`${path}/${c}`),
  });
  const colRef = (path: string): any => {
    const q = (filtros: Array<[string, unknown]>): any => ({
      where: (f: string, _op: string, v: unknown) => q([...filtros, [f, v]]),
      __query: true,
      __run: () => {
        const docs = [...store.keys()]
          .filter((p) => p.startsWith(path + "/") && !p.slice(path.length + 1).includes("/"))
          .filter((p) => filtros.every(([f, v]) => store.get(p)![f] === v))
          .map(snap);
        return { empty: docs.length === 0, docs };
      },
    });
    return { ...q([]), doc: (id?: string) => docRef(`${path}/${id ?? `auto${++seq}`}`) };
  };
  const fakeDb = {
    collection: (c: string) => colRef(c),
    runTransaction: async (fn: (tx: any) => Promise<unknown>) => {
      const ops: Array<() => void> = [];
      const tx = {
        get: async (x: any) => ("__query" in x ? x.__run() : snap(x.path)),
        create: (ref: any, d: Doc) =>
          void ops.push(() => {
            if (store.has(ref.path)) throw new Error("ALREADY_EXISTS " + ref.path);
            store.set(ref.path, apply(undefined, d, false));
          }),
        set: (ref: any, d: Doc) => void ops.push(() => store.set(ref.path, apply(undefined, d, false))),
        update: (ref: any, d: Doc) =>
          void ops.push(() => {
            if (!store.has(ref.path)) throw new Error("NOT_FOUND " + ref.path);
            store.set(ref.path, apply(store.get(ref.path), d, true));
          }),
      };
      const r = await fn(tx);
      ops.forEach((o) => o()); // todo o nada: si algo lanza antes, no se aplica nada
      return r;
    },
  };
  return { store, fakeDb, resetStore: () => { store.clear(); seq = 0; } };
});

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => fakeDb }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { increment: (n: number) => ({ __inc: n }), serverTimestamp: () => ({ __ts: true }) },
}));

import { imputarCostoLaboralLiquidacion } from "../costoLaboralLiquidacionService";

const ORG = "orgA";
const LEDGER = `organizaciones/${ORG}/cost_ledger`;
const partida = (obra: string, id: string) => store.get(`proyectos/${obra}/presupuesto_partidas/${id}`)!;
const ledger = () => [...store.entries()].filter(([p]) => p.startsWith(LEDGER + "/")).map(([, v]) => v);
const netoLedger = (filtro: (e: Record<string, unknown>) => boolean = () => true) =>
  ledger().filter(filtro).reduce((s, e) => s + Number(e.signo) * Number(e.monto), 0);
const facturas = () => [...store.entries()].filter(([p]) => p.startsWith("finanzas_facturacion/")).map(([, v]) => v);

const COSTO_EMPRESA = 1_000_000;
const liqBase = (extra: Record<string, unknown> = {}) => ({
  id: "t1_2026-11",
  organizationId: ORG,
  trabajadorId: "t1",
  trabajadorNombre: "Ana Prueba",
  trabajadorRut: "11.111.111-1",
  periodo: "2026-11",
  proyectoId: "p1",
  estado: "borrador",
  totalHaberes: 800_000,
  alcanceLiquido: 700_000,
  descuentoAFP: { monto: 80_000 },
  descuentoSalud: { monto: 56_000 },
  descuentoSeguroCesantia: 4_800,
  costoEmpleador: { sis: 0, mutual: 9_000, afcEmpleador: 19_200, ccaf: 0, reformaPrevisional: { total: 28_000 }, costoTotalEmpleador: COSTO_EMPRESA },
  ...extra,
});

function seedObra() {
  store.set("proyectos/p1", { organizationId: ORG });
  store.set("proyectos/pAjeno", { organizationId: "otraOrg" });
  store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 0, costoIncurridoTotal: 0 });
  store.set("proyectos/p1/presupuesto_partidas/B", { costoIncurridoManoObra: 0, costoIncurridoTotal: 0 });
}
const asis = (fecha: string, extra: Record<string, unknown> = {}) => {
  store.set(`asistencia_diaria/t1_${fecha}`, {
    organizationId: ORG, trabajadorId: "t1", fecha, estado: "presente", partidaId: "A", proyectoId: "p1", costoImputado: 40_000, ...extra,
  });
};
const correr = (id = "t1_2026-11", org = ORG) => imputarCostoLaboralLiquidacion({ organizationId: org, liquidacionId: id, actorUid: "uRRHH" });

beforeEach(() => resetStore());

describe("(a) la mano de obra no se cuenta dos veces", () => {
  it("con asistencia: se retira la estimación y queda solo el costo real de la liquidación", async () => {
    seedObra();
    // Asistencia ya sumó 3 días × 40.000 a la partida A (estimación).
    asis("2026-11-02"); asis("2026-11-03"); asis("2026-11-04");
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 120_000, costoIncurridoTotal: 120_000 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());

    const r = await correr();
    expect(r.ok).toBe(true);
    // Antes del arreglo: 120.000 (asistencia) + 1.000.000 (liquidación) = 1.120.000.
    expect(partida("p1", "A").costoIncurridoManoObra).toBe(COSTO_EMPRESA);
    expect(partida("p1", "A").costoIncurridoTotal).toBe(COSTO_EMPRESA);
    expect(netoLedger()).toBe(COSTO_EMPRESA);
    // Los días quedan marcados como reemplazados y sin costo estimado vigente.
    const dia = store.get("asistencia_diaria/t1_2026-11-02")!;
    expect(dia).toMatchObject({ costoImputado: 0, costoEstimadoPorAsistencia: 40_000, costoReemplazadoPorLiquidacion: "t1_2026-11" });
    if (r.ok) expect(r.estimacionAsistenciaRetirada).toBe(120_000);
  });

  it("el rollup de la partida coincide con el libro de costos (sin otras estimaciones)", async () => {
    seedObra();
    asis("2026-11-02", { partidaId: "A" }); asis("2026-11-03", { partidaId: "B" });
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 40_000, costoIncurridoTotal: 40_000 });
    store.set("proyectos/p1/presupuesto_partidas/B", { costoIncurridoManoObra: 40_000, costoIncurridoTotal: 40_000 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    for (const id of ["A", "B"]) {
      expect(partida("p1", id).costoIncurridoTotal).toBe(netoLedger((e) => e.partidaId === id));
    }
    expect(netoLedger()).toBe(COSTO_EMPRESA);
  });

  it("sin asistencia no inventa la partida «mo_general»: queda en la obra, sin partida", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    const e = ledger();
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ obraId: "p1", partidaId: null, monto: COSTO_EMPRESA, signo: 1, categoria: "MANO_OBRA", origenTipo: "LIQUIDACION" });
    expect(JSON.stringify([...store.keys()])).not.toContain("mo_general");
  });

  it("la asistencia de otro mes u otro trabajador no se toca", async () => {
    seedObra();
    asis("2026-10-30"); // mes anterior: sigue estimando
    store.set("asistencia_diaria/t2_2026-11-02", { organizationId: ORG, trabajadorId: "t2", fecha: "2026-11-02", estado: "presente", partidaId: "A", proyectoId: "p1", costoImputado: 99 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    expect(store.get("asistencia_diaria/t1_2026-10-30")).toMatchObject({ costoImputado: 40_000 });
    expect(store.get("asistencia_diaria/t1_2026-10-30")).not.toHaveProperty("costoReemplazadoPorLiquidacion");
    expect(store.get("asistencia_diaria/t2_2026-11-02")).toMatchObject({ costoImputado: 99 });
  });

  it("asistencia antigua sin proyecto guardado: se retira de la partida del proyecto del trabajador", async () => {
    seedObra();
    store.set("asistencia_diaria/t1_2026-11-02", { organizationId: ORG, trabajadorId: "t1", fecha: "2026-11-02", estado: "presente", partidaId: "A", costoImputado: 40_000 });
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 40_000, costoIncurridoTotal: 40_000 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    expect(partida("p1", "A").costoIncurridoTotal).toBe(COSTO_EMPRESA);
  });
});

describe("(b) sin proyecto y proyectos ajenos", () => {
  it("sin proyecto: queda en «sin_proyecto» (destino visible) y avisa", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ proyectoId: undefined }));
    const r = await correr();
    expect(ledger()[0]).toMatchObject({ obraId: "sin_proyecto", partidaId: null, monto: COSTO_EMPRESA });
    expect(r.ok && r.destinos[0]).toMatchObject({ obraId: "sin_proyecto", sinProyecto: true });
    expect(r.ok && r.avisos.join(" ")).toMatch(/Sin proyecto/);
  });

  it("un proyecto de otra empresa jamás recibe costo: cae en «sin_proyecto» y avisa", async () => {
    seedObra();
    store.set("proyectos/pAjeno/presupuesto_partidas/A", { costoIncurridoTotal: 0 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ proyectoId: "pAjeno" }));
    asis("2026-11-02", { proyectoId: "pAjeno" });
    const r = await correr();
    expect(ledger().every((e) => e.obraId === "sin_proyecto")).toBe(true);
    expect(store.get("proyectos/pAjeno/presupuesto_partidas/A")).toEqual({ costoIncurridoTotal: 0 });
    expect(r.ok && r.avisos.length).toBeGreaterThan(0);
  });

  it("una partida que ya no existe no se inventa: el costo queda en la obra y se avisa", async () => {
    seedObra();
    asis("2026-11-02", { partidaId: "BORRADA", costoImputado: 0 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    const r = await correr();
    expect(ledger()).toHaveLength(1);
    expect(ledger()[0]).toMatchObject({ obraId: "p1", partidaId: null });
    expect(r.ok && r.avisos.join(" ")).toMatch(/ya no existe/);
  });
});

describe("(b) quién puede hacerlo: la ruta, no las reglas del navegador", () => {
  it("una liquidación de otra organización responde como inexistente y no escribe nada", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ organizationId: "otraOrg" }));
    const antes = store.size;
    const r = await correr();
    expect(r).toMatchObject({ ok: false, motivo: "no_encontrada" });
    expect(store.size).toBe(antes);
  });

  it("liquidación inexistente: no escribe nada", async () => {
    const r = await correr("no-existe");
    expect(r).toMatchObject({ ok: false, motivo: "no_encontrada" });
    expect(store.size).toBe(0);
  });

  it("período inválido: error claro y sin escrituras", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ periodo: "2026-13" }));
    expect(await correr()).toMatchObject({ ok: false, motivo: "datos_invalidos" });
    expect(ledger()).toHaveLength(0);
  });
});

describe("idempotencia", () => {
  it("repetir la imputación no duplica libro, rollup ni cuentas por pagar", async () => {
    seedObra();
    asis("2026-11-02"); asis("2026-11-03");
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 80_000, costoIncurridoTotal: 80_000 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    const foto = JSON.stringify([...store.entries()]);
    const r2 = await correr();
    await correr();
    expect(JSON.stringify([...store.entries()])).toBe(foto);
    expect(r2.ok && r2.asientosEscritos).toBe(0);
    expect(ledger()).toHaveLength(1);
    expect(facturas()).toHaveLength(2);
    expect(partida("p1", "A").costoIncurridoTotal).toBe(COSTO_EMPRESA);
  });

  it("reliquidar con otro costo escribe solo la diferencia (ajuste con signo) y el rollup sigue igual al libro", async () => {
    seedObra();
    asis("2026-11-02");
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: 40_000, costoIncurridoTotal: 40_000 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    // Se corrige el borrador: baja el costo a 900.000.
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ costoEmpleador: { ...(liqBase().costoEmpleador as object), costoTotalEmpleador: 900_000 } }));
    const r = await correr();
    expect(r.ok && r.asientosEscritos).toBe(1);
    expect(netoLedger()).toBe(900_000);
    expect(ledger()).toHaveLength(2);
    expect(ledger().find((e) => e.signo === -1)).toMatchObject({ monto: 100_000, partidaId: "A" });
    expect(partida("p1", "A").costoIncurridoTotal).toBe(900_000);
  });

  it("si cambia el reparto (el trabajador pasa de la partida A a la B), el costo se mueve sin duplicarse", async () => {
    seedObra();
    asis("2026-11-02", { costoImputado: 0 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    store.set("asistencia_diaria/t1_2026-11-02", { ...store.get("asistencia_diaria/t1_2026-11-02")!, partidaId: "B" });
    await correr();
    expect(netoLedger()).toBe(COSTO_EMPRESA);
    expect(netoLedger((e) => e.partidaId === "A")).toBe(0);
    expect(netoLedger((e) => e.partidaId === "B")).toBe(COSTO_EMPRESA);
    expect(partida("p1", "A").costoIncurridoTotal).toBe(0);
    expect(partida("p1", "B").costoIncurridoTotal).toBe(COSTO_EMPRESA);
  });
});

describe("cuentas por pagar de sueldos", () => {
  it("crea sueldo y Previred una sola vez, con id determinístico", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    const r = await correr();
    await correr();
    expect(facturas()).toHaveLength(2);
    expect(store.has("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")).toBe(true);
    const sueldo = store.get("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")!;
    expect(sueldo).toMatchObject({ monto: 700_000, organizationId: ORG, liquidacionId: "t1_2026-11", concepto: "sueldo_liquido", estado: "Pendiente", fechaVencimiento: "2026-12-05", origen: "nomina" });
    expect(r.ok && r.cuentasPorPagar).toEqual({ sueldo: "creada", previred: "creada" });
  });

  it("reliquidar actualiza el monto mientras está pendiente, y una pagada no se «des-paga»", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ alcanceLiquido: 650_000 }));
    await correr();
    expect(store.get("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")).toMatchObject({ monto: 650_000, estado: "Pendiente" });
    store.set("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido", { ...store.get("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")!, estado: "Pagada" });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ alcanceLiquido: 600_000 }));
    const r = await correr();
    expect(store.get("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")).toMatchObject({ monto: 650_000, estado: "Pagada" });
    expect(r.ok && r.cuentasPorPagar.sueldo).toBe("omitida");
  });

  it("una cuenta por pagar antigua (id al azar, creada por el navegador) se reutiliza, no se duplica", async () => {
    seedObra();
    store.set("finanzas_facturacion/viejoId", { organizationId: ORG, liquidacionId: "t1_2026-11", concepto: "sueldo_liquido", estado: "Pendiente", monto: 1 });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    expect(store.get("finanzas_facturacion/viejoId")).toMatchObject({ monto: 700_000 });
    expect(store.has("finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido")).toBe(false);
  });

  it("si el archivo Previred del período ya generó la deuda agregada, no duplica la de Previred", async () => {
    seedObra();
    store.set("finanzas_facturacion/agregada", { organizationId: ORG, periodo: "2026-11", numeroFactura: "PREVIRED-2026-11", estado: "Pendiente" });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    const r = await correr();
    expect(r.ok && r.cuentasPorPagar.previred).toBe("no_aplica");
  });
});

describe("documentos antiguos", () => {
  it("un asiento antiguo en «mo_general» se lee, se compensa y el costo pasa a la obra", async () => {
    seedObra();
    // Lo que dejaba el suscriptor antiguo: ledger con partida inexistente y rollup nunca actualizado.
    store.set(`${LEDGER}/viejo1`, {
      orgId: ORG, obraId: "p1", partidaId: "mo_general", tipo: "INCURRIDO", categoria: "MANO_OBRA",
      monto: COSTO_EMPRESA, signo: 1, origenTipo: "LIQUIDACION", origenId: "t1_2026-11",
    });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    await correr();
    expect(netoLedger((e) => e.partidaId === "mo_general")).toBe(0);
    expect(netoLedger()).toBe(COSTO_EMPRESA);
    expect(netoLedger((e) => e.obraId === "p1" && e.partidaId === null)).toBe(COSTO_EMPRESA);
    // No intenta tocar una partida que no existe.
    expect(store.has("proyectos/p1/presupuesto_partidas/mo_general")).toBe(false);
  });

  it("un asiento antiguo que ya está bien (misma partida y monto) no se repite", async () => {
    seedObra();
    asis("2026-11-02", { costoImputado: 0 });
    store.set(`${LEDGER}/viejo2`, {
      orgId: ORG, obraId: "p1", partidaId: "A", tipo: "INCURRIDO", categoria: "MANO_OBRA",
      monto: COSTO_EMPRESA, signo: 1, origenTipo: "LIQUIDACION", origenId: "t1_2026-11",
    });
    store.set("proyectos/p1/presupuesto_partidas/A", { costoIncurridoManoObra: COSTO_EMPRESA, costoIncurridoTotal: COSTO_EMPRESA });
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    const r = await correr();
    expect(r.ok && r.asientosEscritos).toBe(0);
    expect(ledger()).toHaveLength(1);
    expect(partida("p1", "A").costoIncurridoTotal).toBe(COSTO_EMPRESA);
  });

  it("borrador: registra costo y rotula la cuenta; al emitir quita el rótulo sin duplicar", async () => {
    seedObra();
    store.set("liquidaciones_sueldo/t1_2026-11", liqBase());
    const imputar = () => imputarCostoLaboralLiquidacion({ organizationId: ORG, liquidacionId: "t1_2026-11", actorUid: "u1" });
    await imputar();
    expect(netoLedger()).toBe(COSTO_EMPRESA);
    expect(facturas()).toHaveLength(2);
    expect(facturas().every((f) => f.liquidacionBorrador === true)).toBe(true);

    store.set("liquidaciones_sueldo/t1_2026-11", liqBase({ estado: "emitida" }));
    await imputar();
    expect(facturas()).toHaveLength(2);
    expect(facturas().every((f) => f.liquidacionBorrador === false)).toBe(true);
    expect(netoLedger()).toBe(COSTO_EMPRESA);
  });
});
