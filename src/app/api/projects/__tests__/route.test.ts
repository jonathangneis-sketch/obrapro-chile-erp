import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getActivePlan: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => m.db!.db,
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: m.getActivePlan,
}));

import { POST } from "../route";

function llamar(rawBody: string) {
  return POST(
    new NextRequest("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawBody,
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.getActivePlan.mockResolvedValue("free");
  m.verifyIdToken.mockResolvedValue({
    uid: "u-owner",
    organizationId: "org-1",
    role: "owner",
  });
  m.db = crearDbMemoria({
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Obra ajena" },
  });
});

describe("POST /api/projects", () => {
  it("400 con body no JSON", async () => {
    expect((await llamar("{mal")).status).toBe(400);
  });

  it("401 sin idToken o con token inválido", async () => {
    expect((await llamar(JSON.stringify({ data: { nombre: "Obra" } }))).status).toBe(401);
    m.verifyIdToken.mockRejectedValueOnce(new Error("expired"));
    expect((await llamar(JSON.stringify({ idToken: "bad", data: { nombre: "Obra" } }))).status).toBe(401);
  });

  it("403 para cuentas del portal del trabajador", async () => {
    m.verifyIdToken.mockResolvedValueOnce({
      uid: "u-portal",
      portal: true,
    });
    const res = await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra" } }));
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("403 para rol lector (solo lectura)", async () => {
    m.verifyIdToken.mockResolvedValueOnce({
      uid: "u-lector",
      organizationId: "org-1",
      role: "lector",
    });
    const res = await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra" } }));
    expect(res.status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it.each(["BODEGUERO", "RRHH", "CONTADOR", "CLIENTE", "SUBCONTRATISTA", "ITO"])(
    "403 para el rol %s, que no crea obras",
    async (rol) => {
      m.verifyIdToken.mockResolvedValueOnce({
        uid: "u-x",
        organizationId: "org-1",
        role: "editor",
        rolAplicacion: rol,
      });
      const res = await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra" } }));
      expect(res.status).toBe(403);
      expect(m.db!.escrituras).toHaveLength(0);
    },
  );

  it("revisa que la sesión no esté revocada", async () => {
    await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra", mandante: "X" } }));
    expect(m.verifyIdToken).toHaveBeenCalledWith("tok", true);
  });

  it("403 cuando el plan free ya alcanzó su máximo de proyectos (sin contar proyectos de otra org)", async () => {
    m.db = crearDbMemoria({
      "proyectos/p-1": { organizationId: "org-1", nombre: "Existente" },
      "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Ajeno" },
    });
    const res = await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Segundo" } }));
    expect(res.status).toBe(403);
    const data = (await res.json()) as { upgrade?: boolean };
    expect(data.upgrade).toBe(true);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con nombre vacío, monto negativo o estado inicial no permitido", async () => {
    expect((await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "   " } }))).status).toBe(400);
    expect(
      (await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra", presupuestoTotal: -100 } }))).status,
    ).toBe(400);
    expect(
      (await llamar(JSON.stringify({ idToken: "tok", data: { nombre: "Obra", estado: "TERMINADO" } }))).status,
    ).toBe(400);
  });

  it("201 camino feliz: aplica lista blanca, ignora organizationId/createdBy del body y usa el del token", async () => {
    const res = await llamar(
      JSON.stringify({
        idToken: "tok",
        data: {
          nombre: "Edificio Costanera",
          presupuestoTotal: 500_000_000,
          organizationId: "org-ajena",
          createdBy: "otro-uid",
          campoInventado: "malicioso",
        },
      }),
    );
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    expect(id).toBeTruthy();
    const guardado = m.db!.docs.get(`proyectos/${id}`);
    expect(guardado?.organizationId).toBe("org-1");
    expect(guardado?.createdBy).toBe("u-owner");
    expect(guardado?.nombre).toBe("Edificio Costanera");
    expect(guardado).not.toHaveProperty("campoInventado");
  });

  it("201 con lo mínimo que envía «Nueva obra»: nombre y mandante, el resto vacío o en 0", async () => {
    const res = await llamar(
      JSON.stringify({
        idToken: "tok",
        data: {
          nombre: "Obra de prueba",
          mandante: "Cliente Falso SpA",
          estado: "EN_ESTUDIO",
          ubicacion: { region: "", comuna: "", direccion: "" },
          plazoDias: 0,
          presupuestoVenta: 0,
          costoDirectoEstimado: 0,
          moneda: "CLP",
        },
      }),
    );
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const guardado = m.db!.docs.get(`proyectos/${id}`);
    expect(guardado?.mandante).toBe("Cliente Falso SpA");
    expect(guardado?.presupuestoVenta).toBe(0);
    expect(guardado?.plazoDias).toBe(0);
  });
});
