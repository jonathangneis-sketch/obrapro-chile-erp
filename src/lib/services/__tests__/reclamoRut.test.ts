/**
 * Reclamo y cambio del RUT de empresa (30-dic-2026), sobre un Firestore falso
 * en memoria con transacciones mínimas.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auditoria: vi.fn(),
  avisar: vi.fn(),
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.avisar }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "TS",
    delete: () => "__BORRAR__",
  },
}));

import {
  cambiarRutOrganizacion,
  liberarRutDeOrganizacion,
  organizacionVigente,
  registrarReclamoRut,
  resolverReclamoRut,
} from "../reclamoRut";

type Datos = Record<string, unknown>;
const store = new Map<string, Datos>();
let auto = 0;

function aplicar(ruta: string, cambios: Datos, merge: boolean) {
  const base = merge ? { ...(store.get(ruta) ?? {}) } : {};
  for (const [k, v] of Object.entries(cambios)) {
    if (v === "__BORRAR__") delete base[k];
    else base[k] = v;
  }
  store.set(ruta, base);
}

const ref = (ruta: string) => ({
  ruta,
  id: ruta.slice(ruta.lastIndexOf("/") + 1),
  get: async () => ({ exists: store.has(ruta), id: ruta, data: () => store.get(ruta) }),
  set: async (d: Datos, o?: { merge?: boolean }) => aplicar(ruta, d, Boolean(o?.merge)),
});

const db = {
  collection: (col: string) => ({
    doc: (id?: string) => ref(`${col}/${id ?? `auto${auto++}`}`),
  }),
  runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
    fn({
      get: (r: ReturnType<typeof ref>) => r.get(),
      set: (r: { ruta: string }, d: Datos) => aplicar(r.ruta, d, false),
      update: (r: { ruta: string }, d: Datos) => aplicar(r.ruta, d, true),
      delete: (r: { ruta: string }) => void store.delete(r.ruta),
    }),
};
const DB = db as never;

beforeEach(() => {
  vi.clearAllMocks();
  store.clear();
  auto = 0;
  store.set("organizaciones/suplantador", { nombre: "Falsa", rut: "76543210-3", members: { x: "owner" } });
  store.set("organizaciones/real", { nombre: "Real", rut: "76543210-3", members: { r: "owner" } });
  store.set("rut_empresas/765432103", { rut: "76543210-3", organizationId: "suplantador" });
});

describe("organizacionVigente", () => {
  it("viva con miembros; no viva si fue dada de baja o quedó sin miembros", () => {
    expect(organizacionVigente({ members: { a: "owner" } })).toBe(true);
    expect(organizacionVigente({ members: {} })).toBe(false);
    expect(organizacionVigente({ members: { a: "owner" }, eliminadaEn: "2026-12-01" })).toBe(false);
    expect(organizacionVigente(undefined)).toBe(false);
  });
});

describe("registrarReclamoRut", () => {
  it("deja la solicitud, marca la empresa en revisión y avisa al equipo (no a la otra organización)", async () => {
    const id = await registrarReclamoRut(DB, {
      rutCanonico: "76543210-3",
      organizacionReclamante: "real",
      nombreReclamante: "Real",
      uidReclamante: "r",
      emailReclamante: "r@real.cl",
      organizacionActual: "suplantador",
    });
    expect(store.get(`reclamos_rut/${id}`)).toMatchObject({ estado: "pendiente", organizacionReclamante: "real" });
    expect(store.get("organizaciones/real")?.rutVerificacion).toMatchObject({ estado: "en_revision", reclamoId: id });
    expect(m.avisar).toHaveBeenCalledWith(expect.objectContaining({ origen: "reclamo-rut", gravedad: "aviso" }));
    // El reclamo sigue de quien lo tenía.
    expect(store.get("rut_empresas/765432103")?.organizationId).toBe("suplantador");
  });
});

describe("resolverReclamoRut", () => {
  async function solicitud() {
    return registrarReclamoRut(DB, {
      rutCanonico: "76543210-3",
      organizacionReclamante: "real",
      nombreReclamante: "Real",
      uidReclamante: "r",
      emailReclamante: "r@real.cl",
      organizacionActual: "suplantador",
    });
  }

  it("aprobar: traspasa el reclamo y la otra organización queda sin RUT, con constancia", async () => {
    const id = await solicitud();
    const r = await resolverReclamoRut(DB, { solicitudId: id, decision: "aprobar", operadorUid: "op" });
    expect(r).toEqual({ ok: true, estado: "aprobado" });
    expect(store.get("rut_empresas/765432103")).toMatchObject({ organizationId: "real", traspasadoDesde: "suplantador" });
    expect(store.get("organizaciones/real")?.rutVerificacion).toMatchObject({ estado: "verificado" });
    expect(store.get("organizaciones/suplantador")).not.toHaveProperty("rut");
    expect(store.get("organizaciones/suplantador")?.rutRetirado).toMatchObject({ rut: "76543210-3" });
    expect(store.get(`reclamos_rut/${id}`)).toMatchObject({ estado: "aprobado", resueltoPor: "op" });
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ accion: "rut_retirado_por_reclamo", organizationId: "suplantador" }));
  });

  it("rechazar: la reclamante queda sin RUT y el reclamo original no se toca", async () => {
    const id = await solicitud();
    const r = await resolverReclamoRut(DB, { solicitudId: id, decision: "rechazar", operadorUid: "op" });
    expect(r).toEqual({ ok: true, estado: "rechazado" });
    expect(store.get("rut_empresas/765432103")?.organizationId).toBe("suplantador");
    expect(store.get("organizaciones/real")).not.toHaveProperty("rut");
    expect(store.get("organizaciones/real")?.rutVerificacion).toMatchObject({ estado: "rechazado" });
  });

  it("no se resuelve dos veces ni una solicitud que no existe", async () => {
    const id = await solicitud();
    await resolverReclamoRut(DB, { solicitudId: id, decision: "rechazar", operadorUid: "op" });
    expect(await resolverReclamoRut(DB, { solicitudId: id, decision: "aprobar", operadorUid: "op" })).toMatchObject({
      ok: false,
      status: 409,
    });
    expect(await resolverReclamoRut(DB, { solicitudId: "nada", decision: "aprobar", operadorUid: "op" })).toMatchObject({
      ok: false,
      status: 404,
    });
  });
});

describe("cambiarRutOrganizacion", () => {
  it("reclama el RUT nuevo, libera el anterior y guarda el RUT normalizado", async () => {
    store.set("organizaciones/a", { rut: "76123456-0", members: { u: "owner" } });
    store.set("rut_empresas/761234560", { rut: "76123456-0", organizationId: "a" });
    const r = await cambiarRutOrganizacion(DB, { organizationId: "a", rut: "76.111.222-8", uid: "u" });
    expect(r).toEqual({ ok: true, rut: "76111222-8" });
    expect(store.get("rut_empresas/761112228")).toMatchObject({ organizationId: "a" });
    expect(store.has("rut_empresas/761234560")).toBe(false);
    expect(store.get("organizaciones/a")?.rut).toBe("76111222-8");
  });

  it("rechaza un RUT que ya tiene otra empresa viva", async () => {
    store.set("organizaciones/a", { rut: "76123456-0", members: { u: "owner" } });
    const r = await cambiarRutOrganizacion(DB, { organizationId: "a", rut: "76.543.210-3", uid: "u" });
    expect(r).toMatchObject({ ok: false, status: 409, codigo: "RUT_DUPLICADO" });
    expect(store.get("organizaciones/a")?.rut).toBe("76123456-0");
  });

  it("el mismo RUT con otro formato no cambia nada", async () => {
    const r = await cambiarRutOrganizacion(DB, { organizationId: "suplantador", rut: "76.543.210-3", uid: "x" });
    expect(r).toEqual({ ok: true, rut: "76543210-3", sinCambios: true });
  });

  it("RUT inválido o reclamo en revisión: no se cambia", async () => {
    expect(await cambiarRutOrganizacion(DB, { organizationId: "real", rut: "76.543.210-0", uid: "r" })).toMatchObject({
      status: 400,
    });
    store.set("organizaciones/real", { members: { r: "owner" }, rutVerificacion: { estado: "en_revision" } });
    expect(await cambiarRutOrganizacion(DB, { organizationId: "real", rut: "76.111.222-8", uid: "r" })).toMatchObject({
      status: 409,
    });
  });
});

describe("liberarRutDeOrganizacion", () => {
  it("solo borra el reclamo si es de esa organización", async () => {
    expect(await liberarRutDeOrganizacion(DB, "real", "76543210-3")).toBe(false);
    expect(store.has("rut_empresas/765432103")).toBe(true);
    expect(await liberarRutDeOrganizacion(DB, "suplantador", "76.543.210-3")).toBe(true);
    expect(store.has("rut_empresas/765432103")).toBe(false);
  });
});
