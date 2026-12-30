/** SEC-04: cada organización lee SOLO su propio análisis de bases, y el global se limpia. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => m.db!.db,
}));

import { getAnalisisBases } from "../licitacionesSeguimiento";
import { getLicitaciones } from "../licitaciones";

beforeEach(() => {
  m.db = crearDbMemoria({
    "licitaciones/lic-1": {
      id: "lic-1",
      nombre: "Obra",
      redFlags: ["regla"],
      resumenIA: "RESUMEN GLOBAL ANTIGUO (no confiable)",
      habilitantes: [{ nombre: "x" }],
      analisisIA: { generadoPorUid: "desconocido" },
      textoBases: "TEXTO",
    },
    "organizaciones/org1/analisis_licitaciones/lic-1": {
      organizationId: "org1",
      resumenIA: "de org1",
      textoBases: "TEXTO LARGO",
      basesExtraidas: true,
    },
    "organizaciones/org2/analisis_licitaciones/lic-1": { organizationId: "org2", resumenIA: "de org2" },
  });
  m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org1", rolAplicacion: "PRESUPUESTADOR" });
});

describe("getAnalisisBases", () => {
  it("devuelve solo el análisis de la organización del token, sin el texto de las bases", async () => {
    const r = await getAnalisisBases("tok");
    expect(r.success).toBe(true);
    expect(Object.keys(r.data)).toEqual(["lic-1"]);
    expect(r.data["lic-1"].resumenIA).toBe("de org1");
    expect(JSON.stringify(r.data)).not.toContain("TEXTO LARGO");
    expect(JSON.stringify(r.data)).not.toContain("org2");
  });

  it("un rol fuera del equipo de licitaciones (p. ej. JEFE_TERRENO o CLIENTE) no recibe nada", async () => {
    for (const rol of ["JEFE_TERRENO", "CLIENTE", "BODEGUERO"]) {
      m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org1", rolAplicacion: rol });
      const r = await getAnalisisBases("tok");
      expect(r.success).toBe(false);
      expect(Object.keys(r.data)).toHaveLength(0);
    }
  });

  it("un dueño con token antiguo sin rol de aplicación sí lo recibe", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org1", role: "owner" });
    expect((await getAnalisisBases("tok")).success).toBe(true);
  });

  it("sin organización, sin token o con cuenta de portal: nada", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1" });
    expect((await getAnalisisBases("tok")).success).toBe(false);
    expect((await getAnalisisBases("")).success).toBe(false);
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org1", portal: true });
    expect((await getAnalisisBases("tok")).success).toBe(false);
  });
});

describe("getLicitaciones", () => {
  it("no entrega el análisis IA que haya en el documento global (puede ser de otra organización)", async () => {
    const r = await getLicitaciones("tok");
    expect(r.success).toBe(true);
    const lic = r.data[0] as unknown as Record<string, unknown>;
    expect(lic.nombre).toBe("Obra");
    expect(lic.redFlags).toEqual(["regla"]);
    for (const campo of ["resumenIA", "habilitantes", "analisisIA", "textoBases"]) {
      expect(lic[campo]).toBeUndefined();
    }
  });
});
