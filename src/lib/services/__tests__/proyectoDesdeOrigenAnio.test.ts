/**
 * El código del proyecto lleva el año. El servidor corre en UTC: el 31-dic a las
 * 23:30 en Chile ya es el 1-ene en UTC y el código salía con el año siguiente.
 * Datos falsos, base en memoria: no toca Firestore real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({ db: null as DbMemoria | null }));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.db!.db }));
vi.mock("@/lib/services/limiteProyectos", () => ({ comprobarLimiteProyectos: async () => ({ ok: true }) }));

import { crearProyectoDesdeOrigen } from "../proyectoDesdeOrigen";

const TZ_ORIGINAL = process.env.TZ;

async function codigoCreadoEn(instante: string): Promise<string> {
  vi.setSystemTime(new Date(instante));
  m.db = crearDbMemoria();
  const r = await crearProyectoDesdeOrigen({
    organizationId: "org-1",
    uid: "u1",
    origen: { tipo: "propuesta", id: "pr-1" },
    vinculos: { propuestaId: "pr-1" },
    nombre: "Obra de prueba",
    monto: 1000,
    cliente: {},
    puedeUsarCRM: false,
  });
  expect(r.ok).toBe(true);
  const proyecto = [...m.db.docs.entries()].find(([k]) => k.startsWith("proyectos/"));
  return String(proyecto?.[1].codigo);
}

beforeEach(() => {
  process.env.TZ = "UTC"; // como en el servidor (Vercel)
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  if (TZ_ORIGINAL === undefined) delete process.env.TZ;
  else process.env.TZ = TZ_ORIGINAL;
});

describe("código de proyecto desde origen: año en hora de Chile", () => {
  it("31-dic 23:30 en Chile (ya es 1-ene en UTC) usa el año 2026", async () => {
    const codigo = await codigoCreadoEn("2026-12-31T23:30:00-03:00");
    expect(codigo).toMatch(/^P-2026-/);
  });

  it("1-ene 00:30 en Chile usa el año 2027", async () => {
    const codigo = await codigoCreadoEn("2027-01-01T00:30:00-03:00");
    expect(codigo).toMatch(/^P-2027-/);
  });
});
