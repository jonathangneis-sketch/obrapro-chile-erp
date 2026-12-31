import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  auditar: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.db!.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { delete: () => null } }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditar }));

import { PATCH } from "../route";

const sesion = { uid: "u1", organizationId: "org-1", role: "owner", rolAplicacion: "SUPER_ADMIN" };
const cabecera = {
  nombre: "Edificio Norte", mandante: "Serviu", estado: "ACTIVO", fechaInicio: "2027-01-04", plazoDias: 90,
  presupuestoVenta: 120_000_000, presupuestoMeta: 95_000_000,
};
const llamar = (id: string, body: unknown) =>
  PATCH(
    new Request(`http://localhost/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(body) }) as never,
    { params: Promise.resolve({ id }) },
  );
const obra = (id = "p1") => m.db!.docs.get(`proyectos/${id}`) as Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({ ok: true, sesion });
  m.db = crearDbMemoria({
    // Así nace una obra desde una licitación: sin fechas, sin plazo y sin meta.
    "proyectos/p1": { organizationId: "org-1", nombre: "Obra 1", estado: "ADJUDICADO", presupuestoVenta: 80_000_000 },
    "proyectos/p-ajena": { organizationId: "org-2", nombre: "Ajena", estado: "ACTIVO" },
    "proyectos/p-archivada": { organizationId: "org-1", nombre: "Vieja", estado: "HISTORICO" },
  });
});

describe("PATCH /api/projects/[id]", () => {
  it("completa una obra nacida de licitación: ahora tiene plazo, término y precio", async () => {
    expect(vistaProyecto({ id: "p1", ...obra() })).toMatchObject({ fechaInicio: "", fechaTermino: "" });
    expect((await llamar("p1", cabecera)).status).toBe(200);
    expect(vistaProyecto({ id: "p1", ...obra() })).toMatchObject({
      nombre: "Edificio Norte", fase: "ejecucion", fechaInicio: "2027-01-04", fechaTermino: "2027-04-04", presupuesto: 120_000_000,
    });
    expect(obra().presupuestoMeta).toBe(95_000_000);
    expect(m.auditar).toHaveBeenCalledWith(expect.objectContaining({ accion: "cabecera_editada", organizationId: "org-1" }));
  });

  it("no toca obras de otra empresa ni acepta campos fuera de la lista", async () => {
    expect((await llamar("p-ajena", cabecera)).status).toBe(404);
    expect(obra("p-ajena").nombre).toBe("Ajena");
    await llamar("p1", { ...cabecera, organizationId: "org-2", avance: 100 });
    expect(obra()).toMatchObject({ organizationId: "org-1" });
    expect(obra()).not.toHaveProperty("avance");
  });

  it("una obra archivada no se activa por aquí: saltaría el cupo del plan", async () => {
    expect((await llamar("p-archivada", cabecera)).status).toBe(409);
    expect((await llamar("p1", { ...cabecera, estado: "HISTORICO" })).status).toBe(400);
  });

  it.each([
    { nombre: " " }, { mandante: "" }, { plazoDias: -1 }, { plazoDias: 1.5 }, { presupuestoVenta: "10" }, { fechaInicio: "2027-02-30" },
  ])("rechaza %o y no escribe", async (cambio) => {
    expect((await llamar("p1", { ...cabecera, ...cambio })).status).toBe(400);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("solo gerencia, nunca solo lectura", async () => {
    await llamar("p1", cabecera);
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"]);
    m.sesion.mockResolvedValue({ ok: true, sesion: { ...sesion, role: "lector" } });
    expect((await llamar("p1", cabecera)).status).toBe(403);
  });
});
