/** Rutas de accidentes sobre Firestore en memoria. Solo se simula la sesión. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  mem: null as DbMemoria | null,
  sesion: { uid: "u1", organizationId: "orgA", rolAplicacion: "JEFE_TERRENO", role: "editor", email: "jefe@a.cl" },
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.mem!.db, adminAuth: () => ({ getUser: async () => ({ displayName: "Jefa Obra" }) }) }));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: async (_r: Request, roles?: readonly string[]) =>
    !roles || roles.includes(h.sesion.rolAplicacion) ? { ok: true, sesion: h.sesion } : { ok: false, status: 403, error: "Tu rol no tiene permiso." },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: vi.fn(async () => undefined) }));

import * as lista from "@/app/api/prevencion/accidentes/route";
import * as uno from "@/app/api/prevencion/accidentes/[id]/route";
import type { AccidenteObra } from "@/lib/domain/prevencion/accidentes";

const CLAVE = "clave-de-prueba-0001";
const datos = () => ({
  proyectoId: "obra1", clave: CLAVE, fecha: "2026-12-30", tipo: "leve", trayecto: false, diasPerdidos: 2, descripcion: "Golpe en el pie", area: "Patio",
  conocidoEn: "2026-12-30T12:00:00Z",
});
const post = (cuerpo: unknown) => new Request("http://x/api", { method: "POST", body: JSON.stringify(cuerpo) });
const listar = async (obra = "obra1") => {
  const res = await lista.GET(new Request(`http://x/api?proyectoId=${obra}`));
  return { status: res.status, ...((await res.json()) as { completo: boolean; accidentes: AccidenteObra[] }) };
};
const registrar = async (c: Record<string, unknown> = {}) => {
  const res = await lista.POST(post({ ...datos(), ...c }));
  return { status: res.status, accidente: ((await res.json()) as { accidente: AccidenteObra }).accidente };
};
const cambiar = (id: string, cuerpo: Record<string, unknown>) => uno.POST(post(cuerpo), { params: Promise.resolve({ id }) });
const como = (rolAplicacion: string, organizationId = "orgA") => { h.sesion = { ...h.sesion, rolAplicacion, organizationId }; };

const VIEJO = { id: "acc-1", fecha: "2026-11-02", tipo: "grave", diasPerdidos: 5, descripcion: "Caída de andamio", area: "Fachada", resuelto: false };

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-31T15:00:00Z"), toFake: ["Date"] });
  h.mem = crearDbMemoria({
    "proyectos/obra1": { organizationId: "orgA", nombre: "Edificio" },
    "proyectos/obra1/herramientas/sso": { version: 3, data: { accidentes: [VIEJO], iperItems: [{ id: "i1" }] } },
    "proyectos/obraB": { organizationId: "orgB", nombre: "Ajena" },
  });
  como("JEFE_TERRENO");
});

describe("accidentes de la obra", () => {
  it("copia los anteriores una sola vez, sin tocar el original ni inventar la hora", async () => {
    const antes = JSON.stringify(h.mem!.docs.get("proyectos/obra1/herramientas/sso"));
    const a = await listar();
    const b = await listar();
    expect(a.accidentes).toHaveLength(1);
    expect(b.accidentes).toEqual(a.accidentes);
    expect(a.accidentes[0]).toMatchObject({ descripcion: "Caída de andamio", tipo: "grave", conocidoEn: null, denuncia: null });
    expect(JSON.stringify(h.mem!.docs.get("proyectos/obra1/herramientas/sso"))).toBe(antes);
  });

  it("borrarlo del documento antiguo ya no lo hace desaparecer, y lo corregido no se pisa", async () => {
    const id = (await listar()).accidentes[0].id;
    expect((await cambiar(id, { ...VIEJO, accion: "corregir", diasPerdidos: 20, motivo: "Se extendió la licencia" })).status).toBe(200);
    expect((await listar()).accidentes[0].diasPerdidos).toBe(20);
    h.mem!.docs.set("proyectos/obra1/herramientas/sso", { data: { accidentes: [] } });
    expect((await listar()).accidentes).toHaveLength(1);
  });

  it("registra con historial, y reintentar el mismo envío no duplica", async () => {
    const a = await registrar();
    const b = await registrar();
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(b.accidente.id).toBe(a.accidente.id);
    expect((await listar()).accidentes).toHaveLength(2);
    expect(a.accidente.historial).toEqual([{ en: "2026-12-31T15:00:00.000Z", por: "Jefa Obra", accion: "registrar", detalle: "" }]);
  });

  it("ninguna ruta borra: solo hay GET y POST, y anular conserva el documento", async () => {
    expect(Object.keys(uno).filter((k) => /^(GET|PUT|PATCH|DELETE)$/.test(k))).toEqual([]);
    expect("DELETE" in lista).toBe(false);
    const { accidente } = await registrar();
    expect((await cambiar(accidente.id, { accion: "anular", motivo: "Se registró por error" })).status).toBe(200);
    expect(h.mem!.docs.get(`accidentes_obra/${accidente.id}`)).toMatchObject({ descripcion: "Golpe en el pie", anulado: { motivo: "Se registró por error" } });
    expect((await cambiar(accidente.id, { accion: "resolver", medidas: "Se cambió el calzado" })).status).toBe(409);
    expect(h.mem!.escrituras.filter((e) => e.op === "delete")).toEqual([]);
  });

  it("otra empresa no lee, no registra y no cambia", async () => {
    const { accidente } = await registrar();
    como("ADMIN", "orgB");
    expect((await listar()).status).toBe(404);
    expect((await registrar()).status).toBe(404);
    expect((await cambiar(accidente.id, { accion: "anular", motivo: "Intento desde otra empresa" })).status).toBe(404);
    expect(h.mem!.docs.get(`accidentes_obra/${accidente.id}`)).toMatchObject({ anulado: null });
  });

  it("el ITO ve los totales, no el relato, y no puede escribir", async () => {
    const { accidente } = await registrar();
    como("ITO");
    const l = await listar();
    expect(l.completo).toBe(false);
    expect(l.accidentes).toHaveLength(2);
    expect(JSON.stringify(l)).not.toMatch(/Golpe|andamio|Patio|Jefa/);
    expect((await registrar()).status).toBe(403);
    expect((await cambiar(accidente.id, { accion: "anular", motivo: "Sin permiso para esto" })).status).toBe(403);
  });
});
