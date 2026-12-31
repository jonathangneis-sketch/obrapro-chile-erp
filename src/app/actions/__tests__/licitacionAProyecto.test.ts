/**
 * Cadena 6 de la auditoría de vinculación (16-dic-2026): al adjudicar una
 * licitación el sistema creaba un proyecto "vacío" (sin cliente del CRM), no
 * respetaba el límite de proyectos del plan y, si se pulsaba dos veces, daba
 * error en vez de devolver el proyecto ya creado.
 *
 * Todo con datos falsos y una base de datos en memoria: no toca Firestore real.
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
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));
vi.mock("@/lib/services/catalogoLicitaciones", () => ({
  invalidarCacheLicitaciones: vi.fn(),
  leerCatalogoLicitaciones: vi.fn(async () => []),
}));

import { pasarAEjecucionE2E } from "../licitaciones";

const ADMIN = { uid: "u-admin", organizationId: "org-1", role: "owner", rolAplicacion: "ADMIN" };
// Maneja licitaciones pero no el CRM.
const PRESUPUESTADOR = { uid: "u-pres", organizationId: "org-1", role: "editor", rolAplicacion: "PRESUPUESTADOR" };
const JEFE = { uid: "u-jefe", organizationId: "org-1", role: "editor", rolAplicacion: "JEFE_TERRENO" };
const BODEGUERO = { uid: "u-bod", organizationId: "org-1", role: "editor", rolAplicacion: "BODEGUERO" };

const entrada = {
  idToken: "tok",
  licitacionId: "1234-56-LP26",
  objeto: "Mejoramiento de plaza demo",
  monto: 150_000_000,
  mandante: "Municipalidad de Demo",
};

const idDe = (r: Awaited<ReturnType<typeof pasarAEjecucionE2E>>) => (r.success ? r.proyectoId : undefined);
const proyectosDe = (db: DbMemoria, org: string) =>
  [...db.docs.entries()].filter(([k, v]) => k.startsWith("proyectos/") && v.organizationId === org);
const clientesDe = (db: DbMemoria, org: string) =>
  [...db.docs.entries()].filter(([k, v]) => k.startsWith("crm_clientes/") && v.organizationId === org);

beforeEach(() => {
  vi.clearAllMocks();
  m.getActivePlan.mockResolvedValue("pro");
  m.verifyIdToken.mockResolvedValue(ADMIN);
  m.db = crearDbMemoria({
    "crm_clientes/c-demo": {
      organizationId: "org-1",
      razonSocial: "Municipalidad de Demo",
      rut: "69123456-0",
      archivado: false,
    },
    "crm_clientes/c-otra-org": {
      organizationId: "org-2",
      razonSocial: "Constructora Ajena Demo",
      rut: "76111222-3",
      archivado: false,
    },
  });
});

describe("licitación adjudicada -> proyecto", () => {
  it("enlaza el proyecto con el cliente del CRM de la misma organización", async () => {
    const r = await pasarAEjecucionE2E(entrada);
    expect(r.success).toBe(true);
    const [, proyecto] = proyectosDe(m.db!, "org-1")[0];
    expect(proyecto.clienteId).toBe("c-demo");
    expect(proyecto.mandante).toBe("Municipalidad de Demo");
    expect(clientesDe(m.db!, "org-1")).toHaveLength(1); // no duplica al existente
  });

  it("guarda el monto adjudicado como presupuesto de referencia y el vínculo de origen", async () => {
    await pasarAEjecucionE2E(entrada);
    const [, proyecto] = proyectosDe(m.db!, "org-1")[0];
    expect(proyecto.presupuestoVenta).toBe(150_000_000);
    expect(proyecto.licitacionOrigenId).toBe("1234-56-LP26");
    expect(proyecto.estado).toBe("ADJUDICADO");
  });

  it("si el cliente no existe lo crea en el CRM de la organización", async () => {
    const r = await pasarAEjecucionE2E({ ...entrada, mandante: "Servicio de Vivienda Demo" });
    expect(r.success).toBe(true);
    const nuevos = clientesDe(m.db!, "org-1").filter(([k]) => k !== "crm_clientes/c-demo");
    expect(nuevos).toHaveLength(1);
    expect(nuevos[0][1]).toMatchObject({ razonSocial: "Servicio de Vivienda Demo", archivado: false });
    const [, proyecto] = proyectosDe(m.db!, "org-1")[0];
    expect(proyecto.clienteId).toBe(nuevos[0][0].replace("crm_clientes/", ""));
  });

  it("nunca enlaza con un cliente de otra organización", async () => {
    await pasarAEjecucionE2E({ ...entrada, mandante: "Constructora Ajena Demo" });
    const [, proyecto] = proyectosDe(m.db!, "org-1")[0];
    expect(proyecto.clienteId).not.toBe("c-otra-org");
    expect(m.db!.docs.get("crm_clientes/c-otra-org")?.organizationId).toBe("org-2");
  });

  it("es idempotente: pulsar dos veces devuelve el mismo proyecto sin crear otro", async () => {
    const a = await pasarAEjecucionE2E(entrada);
    const b = await pasarAEjecucionE2E(entrada);
    expect(a.success).toBe(true);
    expect(b.success).toBe(true);
    expect(idDe(b)).toBe(idDe(a));
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(1);
    // Al crearlo dice que el precio es el del mandante, no el de nuestra oferta.
    expect(a.success && a.avisos.join(" ")).toContain("monto estimado por el mandante");
    expect(b.success && b.avisos).toEqual([]);
  });

  it("respeta el límite de proyectos del plan gratuito", async () => {
    m.getActivePlan.mockResolvedValue("free");
    m.db = crearDbMemoria({ "proyectos/p-previo": { organizationId: "org-1", nombre: "Obra previa" } });
    const r = await pasarAEjecucionE2E(entrada);
    expect(r.success).toBe(false);
    expect((r as { upgrade?: boolean }).upgrade).toBe(true);
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(1);
  });

  it("un proyecto ya creado se devuelve aunque el plan esté al límite", async () => {
    const a = await pasarAEjecucionE2E(entrada);
    m.getActivePlan.mockResolvedValue("free");
    const b = await pasarAEjecucionE2E(entrada);
    expect(b.success).toBe(true);
    expect(idDe(b)).toBe(idDe(a));
  });

  it("un rol sin acceso al CRM crea el proyecto pero no lee ni escribe clientes", async () => {
    m.verifyIdToken.mockResolvedValue(PRESUPUESTADOR);
    const r = await pasarAEjecucionE2E(entrada);
    expect(r.success).toBe(true);
    const [, proyecto] = proyectosDe(m.db!, "org-1")[0];
    expect(proyecto.clienteId).toBeUndefined();
    expect(proyecto.mandante).toBe("Municipalidad de Demo");
    expect(m.db!.consultas.some((c) => c.coleccion === "crm_clientes")).toBe(false);
    expect(m.db!.escriturasEn("crm_clientes")).toHaveLength(0);
  });

  it.each([
    ["JEFE_TERRENO", JEFE],
    ["BODEGUERO", BODEGUERO],
  ])("un %s no puede adjudicar licitaciones: no se crea proyecto ni centro de costo", async (_n, claims) => {
    m.verifyIdToken.mockResolvedValue(claims);
    const r = await pasarAEjecucionE2E(entrada);
    expect(r.success).toBe(false);
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(0);
    expect(m.db!.escriturasEn("centros_costo")).toHaveLength(0);
  });

  it("sigue leyendo seguimientos antiguos: si ya tenían proyectoRefId devuelve ese proyecto", async () => {
    m.db = crearDbMemoria({
      "organizaciones/org-1/oportunidades_seguimiento/1234-56-LP26": { proyectoRefId: "p-antiguo" },
      "proyectos/p-antiguo": { organizationId: "org-1", nombre: "Obra antigua" },
    });
    const r = await pasarAEjecucionE2E(entrada);
    expect(r.success).toBe(true);
    expect(idDe(r)).toBe("p-antiguo");
    expect(proyectosDe(m.db!, "org-1")).toHaveLength(1);
  });
});
