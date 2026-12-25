/**
 * Cadena 6.2 de la auditoría de vinculación (16-dic-2026): una propuesta
 * aceptada en el CRM solo movía la oportunidad a "contrato_firmado"; no había
 * forma de crear el proyecto y el cliente del CRM nunca llegaba a la obra.
 *
 * Datos falsos, base en memoria: no toca Firestore real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getActivePlan: vi.fn(),
  db: null as DbMemoria | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.verifyIdToken }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));

import { crearProyectoDesdePropuestaAction } from "../proyectoDesdeOrigenActions";

const ADMIN = { uid: "u-admin", organizationId: "org-1", role: "owner", rolAplicacion: "ADMIN" };

const proyectosDe = (db: DbMemoria, org: string) =>
  [...db.docs.entries()].filter(([k, v]) => k.startsWith("proyectos/") && v.organizationId === org);

function baseDatos(extra: Record<string, Record<string, unknown>> = {}) {
  return crearDbMemoria({
    "crm_clientes/c-1": {
      organizationId: "org-1",
      razonSocial: "Inmobiliaria Demo SpA",
      rut: "76123456-0",
      archivado: false,
    },
    "crm_oportunidades/op-1": {
      organizationId: "org-1",
      clienteRazonSocial: "Inmobiliaria Demo SpA",
      rutCliente: "76123456-0",
      nombreProyecto: "Edificio Demo",
      montoEstimadoNeto: 1,
      etapaActual: "contrato_firmado",
    },
    "crm_propuestas/pr-1": {
      organizationId: "org-1",
      oportunidadId: "op-1",
      clienteId: "c-1",
      clienteNombre: "Inmobiliaria Demo SpA",
      cliente: { nombre: "Inmobiliaria Demo SpA", rut: "76123456-0" },
      proyecto: "Edificio Demo etapa 1",
      montoTotal: 480_000_000,
      estado: "APROBADA",
    },
    "crm_propuestas/pr-borrador": {
      organizationId: "org-1",
      clienteId: "c-1",
      proyecto: "Aun no aceptada",
      montoTotal: 10,
      estado: "ENVIADA",
    },
    "crm_propuestas/pr-ajena": {
      organizationId: "org-2",
      clienteNombre: "Otra",
      proyecto: "Ajena",
      montoTotal: 10,
      estado: "APROBADA",
    },
    ...extra,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  m.getActivePlan.mockResolvedValue("pro");
  m.verifyIdToken.mockResolvedValue(ADMIN);
  m.db = baseDatos();
});

describe("propuesta aceptada -> proyecto", () => {
  it("crea el proyecto con cliente enlazado, monto y vínculos de origen", async () => {
    const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
    expect(r.success).toBe(true);
    const filas = proyectosDe(m.db!, "org-1");
    expect(filas).toHaveLength(1);
    expect(filas[0][1]).toMatchObject({
      nombre: "Edificio Demo etapa 1",
      clienteId: "c-1",
      mandante: "Inmobiliaria Demo SpA",
      // La propuesta guarda el total con IVA ($480.000.000); el contrato del proyecto es el neto.
      presupuestoVenta: 403_361_345,
      estado: "ADJUDICADO",
      propuestaOrigenId: "pr-1",
      oportunidadOrigenId: "op-1",
      organizationId: "org-1",
    });
  });

  it("deja el aviso del proyecto en la propuesta y en la oportunidad", async () => {
    const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
    if (!r.success) throw new Error("debía crear");
    expect(m.db!.docs.get("crm_propuestas/pr-1")?.proyectoId).toBe(r.proyectoId);
    expect(m.db!.docs.get("crm_oportunidades/op-1")?.proyectoId).toBe(r.proyectoId);
  });

  it("es idempotente: segunda llamada devuelve el mismo proyecto", async () => {
    const a = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
    const b = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
    if (!a.success || !b.success) throw new Error("debían ser exitosas");
    expect(b.proyectoId).toBe(a.proyectoId);
    expect(b.yaExistia).toBe(true);
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(1);
  });

  it("rechaza una propuesta que aún no fue aceptada", async () => {
    const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-borrador" });
    expect(r.success).toBe(false);
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(0);
  });

  it("rechaza una propuesta de otra organización", async () => {
    const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-ajena" });
    expect(r.success).toBe(false);
    expect(m.db!.escriturasEn("proyectos")).toHaveLength(0);
  });

  it("rechaza roles sin acceso al CRM, lectores y portal", async () => {
    for (const token of [
      { ...ADMIN, rolAplicacion: "JEFE_TERRENO", role: "editor" },
      { ...ADMIN, role: "lector" },
      { uid: "t1", portal: true },
      { ...ADMIN, rolAplicacion: undefined },
    ]) {
      m.verifyIdToken.mockResolvedValue(token);
      const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
      expect(r.success).toBe(false);
    }
    expect(m.db!.escriturasEn("proyectos")).toHaveLength(0);
  });

  it("respeta el límite del plan gratuito", async () => {
    m.getActivePlan.mockResolvedValue("free");
    m.db = baseDatos({ "proyectos/p-previo": { organizationId: "org-1", nombre: "Previa" } });
    const r = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-1" });
    expect(r.success).toBe(false);
    expect((r as { upgrade?: boolean }).upgrade).toBe(true);
  });

  it("si la propuesta no trae clienteId busca por RUT y crea el cliente solo si falta", async () => {
    m.db = baseDatos({
      "crm_propuestas/pr-sin-id": {
        organizationId: "org-1",
        cliente: { nombre: "Nombre Distinto", rut: "76.123.456-0" },
        proyecto: "Obra por RUT",
        montoTotal: 5,
        estado: "APROBADA",
      },
      "crm_propuestas/pr-nuevo": {
        organizationId: "org-1",
        cliente: { nombre: "Cliente Nuevo Demo", rut: "12345678-5" },
        proyecto: "Obra cliente nuevo",
        montoTotal: 7,
        estado: "APROBADA",
      },
    });
    const a = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-sin-id" });
    if (!a.success) throw new Error("debía crear");
    expect(m.db!.docs.get(`proyectos/${a.proyectoId}`)?.clienteId).toBe("c-1");

    const b = await crearProyectoDesdePropuestaAction({ idToken: "t", propuestaId: "pr-nuevo" });
    if (!b.success) throw new Error("debía crear");
    const idNuevo = m.db!.docs.get(`proyectos/${b.proyectoId}`)?.clienteId as string;
    expect(m.db!.docs.get(`crm_clientes/${idNuevo}`)).toMatchObject({
      razonSocial: "Cliente Nuevo Demo",
      rut: "12345678-5",
      organizationId: "org-1",
      archivado: false,
    });
  });
});
