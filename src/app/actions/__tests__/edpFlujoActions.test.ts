/**
 * avanzarFlujoEdpAction: enviar y aprobar un estado de pago desde el servidor.
 *
 * La autorización corre con el `assertAccesoProyecto` REAL (token, tenencia de la
 * organización y rol); solo se falsifican el Auth y Firestore del Admin SDK y la
 * bitácora. Antes de esta acción el navegador escribía el EDP directo y la única
 * barrera era la regla de Firestore.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { store, claims, auditorias, resetStore } = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store = new Map<string, Doc>();
  const claims: Record<string, Record<string, unknown>> = {};
  const auditorias: Array<Record<string, unknown>> = [];

  const aplicar = (previo: Doc | undefined, d: Doc): Doc => {
    const base: Doc = { ...(previo ?? {}) };
    for (const [k, v] of Object.entries(d)) {
      if (typeof v === "object" && v !== null && "__ts" in v) base[k] = "TS";
      else if (typeof v === "object" && v !== null && "__inc" in v) {
        base[k] = Number(base[k] ?? 0) + Number((v as { __inc: number }).__inc);
      } else if (v !== undefined) base[k] = structuredClone(v);
    }
    return base;
  };
  const ref = (path: string) => ({
    path,
    id: path.split("/").pop() as string,
    collection: (c: string) => col(`${path}/${c}`),
    get: async () => snap(path),
  });
  const col = (path: string) => ({ doc: (id: string) => ref(`${path}/${id}`) });
  const snap = (path: string) => ({
    exists: store.has(path),
    id: path.split("/").pop() as string,
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });

  const fakeDb = {
    collection: (c: string) => col(c),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const pendientes: Array<() => void> = [];
      const tx = {
        get: async (r: { path: string }) => snap(r.path),
        set: (r: { path: string }, d: Doc) => void pendientes.push(() => store.set(r.path, aplicar(undefined, d))),
        update: (r: { path: string }, d: Doc) => {
          pendientes.push(() => {
            if (!store.has(r.path)) throw new Error("5 NOT_FOUND: No document to update: proyectos/p1/presupuesto_partidas/pa1");
            store.set(r.path, aplicar(store.get(r.path), d));
          });
        },
      };
      const resultado = await fn(tx);
      pendientes.forEach((p) => p());
      return resultado;
    },
  };
  (globalThis as Record<string, unknown>).__fakeDbEdpFlujo = fakeDb;

  return {
    store,
    claims,
    auditorias,
    resetStore: () => {
      store.clear();
      auditorias.length = 0;
      for (const k of Object.keys(claims)) delete claims[k];
    },
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => (globalThis as Record<string, unknown>).__fakeDbEdpFlujo,
  adminAuth: () => ({
    verifyIdToken: async (token: string) => {
      const c = claims[token];
      if (!c) throw Object.assign(new Error("Decoding Firebase ID token failed."), { code: "auth/argument-error" });
      return c;
    },
  }),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => ({ __ts: true }),
    increment: (n: number) => ({ __inc: n }),
  },
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: async (e: Record<string, unknown>) => void auditorias.push(e),
}));

import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";
import { anularEdpAction, avanzarFlujoEdpAction } from "../edpFlujoActions";

const P = "proyectos/p1";
const EDP = `${P}/estados_de_pago/e1`;
const CXC = "cuentas_por_cobrar/edp_p1_e1";

const sesion = (uid: string, rolAplicacion: string, role: string, organizationId = "org1") => ({
  uid,
  organizationId,
  rolAplicacion,
  role,
  email: `${uid}@obra.cl`,
  email_verified: true,
});

function sembrarEdp(over: Record<string, unknown> = {}) {
  store.set(EDP, {
    organizationId: "org1",
    numeroEdp: 3,
    nombreCorto: "EDP N° 3",
    flujoEstado: "borrador",
    montoNetoCobrado: 1_000_000,
    montoTotalCobrado: 1_190_000,
    mandanteId: "man1",
    lineas: [{ partidaId: "pa1", cantidadEjecutadaPeriodo: 12 }],
    ...over,
  });
}

beforeEach(() => {
  resetStore();
  limpiarCacheRevocacion();
  claims["tok-admin"] = sesion("u-admin", "ADMIN", "editor");
  claims["tok-conta"] = sesion("u-conta", "CONTADOR", "editor");
  claims["tok-cliente"] = sesion("u-cli", "CLIENTE", "lector");
  claims["tok-bodega"] = sesion("u-bod", "BODEGUERO", "editor");
  claims["tok-lector-admin"] = sesion("u-lec", "ADMIN", "lector");
  claims["tok-otra-org"] = sesion("u-otra", "ADMIN", "editor", "org2");
  store.set("proyectos/p1", { organizationId: "org1" });
  store.set(`${P}/presupuesto_partidas/pa1`, { cantidadFacturada: 0 });
  sembrarEdp();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("autorización", () => {
  it("rechaza a un rol sin permiso (cliente, bodega) y no escribe nada", async () => {
    for (const tok of ["tok-cliente", "tok-bodega"]) {
      const r = await avanzarFlujoEdpAction(tok, "p1", "e1", "aprobado_mandante");
      expect(r.ok).toBe(false);
    }
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
    expect(store.has(CXC)).toBe(false);
    expect(auditorias).toHaveLength(0);
  });

  it("rechaza el rol de tenancy lector aunque el rol de aplicación sea de escritura", async () => {
    const r = await avanzarFlujoEdpAction("tok-lector-admin", "p1", "e1", "enviado");
    expect(r).toEqual({ ok: false, error: "No autorizado: tu rol es de solo lectura." });
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
  });

  it("rechaza token inválido y usuario de otra organización", async () => {
    const sinToken = await avanzarFlujoEdpAction("", "p1", "e1", "enviado");
    expect(sinToken.ok).toBe(false);
    const otra = await avanzarFlujoEdpAction("tok-otra-org", "p1", "e1", "enviado");
    expect(otra.ok).toBe(false);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
  });

  it("obra de ejemplo: no envía ni aprueba (no crea cuenta por cobrar)", async () => {
    const PE = "proyectos/obra_ejemplo_org1";
    store.set(PE, { organizationId: "org1", esEjemplo: true });
    store.set(`${PE}/estados_de_pago/e1`, { organizationId: "org1", flujoEstado: "borrador", lineas: [] });
    for (const destino of ["enviado", "aprobado_mandante"]) {
      const r = await avanzarFlujoEdpAction("tok-admin", "obra_ejemplo_org1", "e1", destino);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/obra de ejemplo/);
    }
    expect(store.get(`${PE}/estados_de_pago/e1`)?.flujoEstado).toBe("borrador");
    expect(store.has("cuentas_por_cobrar/edp_obra_ejemplo_org1_e1")).toBe(false);
    expect(auditorias).toHaveLength(0);
  });

  it("rechaza un EDP guardado con otra organización", async () => {
    sembrarEdp({ organizationId: "org2" });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "enviado");
    expect(r.ok).toBe(false);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
  });

  it("no filtra texto técnico de excepciones inesperadas", async () => {
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(true);
    // Segunda vez: transición inválida con mensaje propio; y una excepción interna usa el genérico.
    store.delete("proyectos/p1/presupuesto_partidas/pa1");
    sembrarEdp();
    const falla = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(falla.ok).toBe(false);
    if (!falla.ok) expect(falla.error).toMatch(/^No se pudo avanzar el estado de pago/);
  });
});

describe("transiciones", () => {
  it("rechaza un destino que no es enviado ni aprobado_mandante", async () => {
    for (const destino of ["facturado", "pagado", "borrador", "cualquiera", ""]) {
      const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", destino);
      expect(r.ok).toBe(false);
    }
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
  });

  it("rechaza aprobar un EDP ya aprobado o facturado", async () => {
    for (const estado of ["aprobado_mandante", "facturado"]) {
      sembrarEdp({ flujoEstado: estado });
      const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
      expect(r).toEqual({ ok: false, error: "Solo se pueden aprobar EDPs en Borrador o Enviado" });
      expect(store.get(EDP)?.flujoEstado).toBe(estado);
    }
    expect(store.has(CXC)).toBe(false);
  });

  it("rechaza enviar un EDP que no está en borrador", async () => {
    sembrarEdp({ flujoEstado: "aprobado_mandante" });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "enviado");
    expect(r.ok).toBe(false);
    expect(store.get(EDP)?.flujoEstado).toBe("aprobado_mandante");
  });

  it("rechaza un EDP inexistente", async () => {
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "no-existe", "enviado");
    expect(r).toEqual({ ok: false, error: "El estado de pago no existe en este proyecto." });
  });
});

describe("usuario autorizado", () => {
  it("envía un borrador al mandante y deja bitácora", async () => {
    const r = await avanzarFlujoEdpAction("tok-conta", "p1", "e1", "enviado");
    expect(r).toEqual({ ok: true, flujoEstado: "enviado" });
    expect(store.get(EDP)?.flujoEstado).toBe("enviado");
    expect(auditorias).toHaveLength(1);
    expect(auditorias[0]).toMatchObject({
      organizationId: "org1",
      entidad: "estado_de_pago",
      entidadId: "e1",
      accion: "enviado_al_mandante",
      realizadoPor: "u-conta",
      rolUsuario: "CONTADOR",
    });
  });

  it("aprueba un EDP enviado: estado, aprobador, cuenta por cobrar y sellado de partidas", async () => {
    sembrarEdp({ flujoEstado: "enviado" });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r).toEqual({ ok: true, flujoEstado: "aprobado_mandante" });
    expect(store.get(EDP)).toMatchObject({ flujoEstado: "aprobado_mandante", aprobadoPor: "u-admin" });
    // La cuenta por cobrar la arma el servidor con los montos guardados y la organización del token.
    expect(store.get(CXC)).toMatchObject({
      organizationId: "org1",
      edpId: "e1",
      projectId: "p1",
      mandanteId: "man1",
      numeroEdp: 3,
      montoNeto: 1_000_000,
      montoTotal: 1_190_000,
      estadoCobranza: "pendiente",
    });
    expect(store.get(`${P}/presupuesto_partidas/pa1`)?.cantidadFacturada).toBe(12);
    expect(auditorias[0]).toMatchObject({
      accion: "aprobado_mandante",
      realizadoPor: "u-admin",
      valorAnterior: { flujoEstado: "enviado" },
    });
  });

  it("bloquea la aprobación si el subcontratista no tiene F30-1 al día y no escribe nada", async () => {
    sembrarEdp({ subcontratoId: "s1" });
    store.set(`${P}/subcontratos/s1`, { tieneF30_1AlDia: false });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/F30-1/);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
    expect(store.has(CXC)).toBe(false);
    expect(store.get(`${P}/presupuesto_partidas/pa1`)?.cantidadFacturada).toBe(0);
  });

  it("bloquea la aprobación si el subcontrato del EDP no existe (no se puede verificar el F30-1)", async () => {
    sembrarEdp({ subcontratoId: "s-borrado" });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/subcontrato asociado.*no existe.*F30-1/);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
    expect(store.has(CXC)).toBe(false);
    expect(store.get(`${P}/presupuesto_partidas/pa1`)?.cantidadFacturada).toBe(0);
  });

  it("verifica el F30-1 en la ficha actual (colección plana `subcontratos`, id proyecto__RUT)", async () => {
    sembrarEdp({ subcontratoId: "76.123.456-k" });
    store.set("subcontratos/p1__76123456-K", { organizationId: "org1", projectId: "p1", tieneF30_1AlDia: true });
    const ok = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(ok.ok).toBe(true);
    expect(store.get(EDP)?.flujoEstado).toBe("aprobado_mandante");
  });

  it("bloquea si la ficha plana tiene el F30-1 vencido", async () => {
    sembrarEdp({ subcontratoId: "p1__76123456-K" });
    store.set("subcontratos/p1__76123456-K", { organizationId: "org1", projectId: "p1", tieneF30_1AlDia: false });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/no tiene su Certificado F30-1 al día/);
    expect(store.has(CXC)).toBe(false);
  });

  it.each(["si", 1, "false", {}])("un F30-1 que no es exactamente true (%j) no aprueba", async (valor) => {
    sembrarEdp({ subcontratoId: "s9" });
    store.set("subcontratos/s9", { organizationId: "org1", tieneF30_1AlDia: valor });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/F30-1/);
  });

  it("una ficha de subcontratista de otra organización no sirve para aprobar", async () => {
    sembrarEdp({ subcontratoId: "s9" });
    store.set("subcontratos/s9", { organizationId: "org2", tieneF30_1AlDia: true });
    const r = await avanzarFlujoEdpAction("tok-admin", "p1", "e1", "aprobado_mandante");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/no existe/);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
  });
});

describe("anularEdpAction (ene-2027)", () => {
  const motivo = "Cantidades mal ingresadas en la partida 3.2";

  it("anula un EDP enviado con quién, cuándo y motivo, sin borrarlo ni tocar partidas", async () => {
    sembrarEdp({ flujoEstado: "enviado" });
    const r = await anularEdpAction("tok-admin", "p1", "e1", `  ${motivo}  `);
    expect(r).toEqual({ ok: true });
    const edp = store.get(EDP)!;
    expect(edp.flujoEstado).toBe("anulado");
    expect(edp.anuladoPor).toBe("u-admin");
    expect(edp.motivoAnulacion).toBe(motivo);
    expect(typeof edp.anuladoEn).toBe("string");
    expect(store.get(`${P}/presupuesto_partidas/pa1`)?.cantidadFacturada).toBe(0);
    expect(store.has(CXC)).toBe(false);
    expect(auditorias).toHaveLength(1);
    expect(auditorias[0]).toMatchObject({ accion: "anulado", entidadId: "e1", motivo });
  });

  it("no anula un EDP aprobado ni sin motivo, ni con un rol sin permiso", async () => {
    sembrarEdp({ flujoEstado: "aprobado_mandante" });
    expect((await anularEdpAction("tok-admin", "p1", "e1", motivo)).ok).toBe(false);
    sembrarEdp({ flujoEstado: "borrador" });
    expect((await anularEdpAction("tok-admin", "p1", "e1", "corto")).ok).toBe(false);
    expect((await anularEdpAction("tok-bodega", "p1", "e1", motivo)).ok).toBe(false);
    expect((await anularEdpAction("tok-otra-org", "p1", "e1", motivo)).ok).toBe(false);
    expect(store.get(EDP)?.flujoEstado).toBe("borrador");
    expect(auditorias).toHaveLength(0);
  });
});
