/** /api/portal/ausencias: licencias y permisos propios, con las etiquetas del panel. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbFalsa, type DocFalso } from "@/components/portal/asistencia/__tests__/fakeFirestore";

const { verificarSesionPortal, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };

const aus = (id: string, data: Record<string, unknown>): DocFalso => ({
  id,
  data: { organizationId: "orgA", trabajadorId: "trab1", estado: "registrada", ...data },
});

const get = () => GET(new NextRequest("http://localhost/api/portal/ausencias", { headers: { Authorization: "Bearer t" } }));

function montar(docs: DocFalso[]) {
  const fake = crearDbFalsa({ rrhh_ausencias: docs });
  estado.db = fake.db;
  return fake;
}

beforeEach(() => {
  verificarSesionPortal.mockReset();
  verificarSesionPortal.mockResolvedValue(SESION);
});

describe("GET /api/portal/ausencias", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 403, error: "Esta sección es solo para cuentas del portal." });
    montar([]);
    expect((await get()).status).toBe(403);
  });

  it("solo trae las ausencias del trabajador y la organización de la sesión, sin caché", async () => {
    const fake = montar([
      aus("a1", { tipo: "licencia_medica", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5 }),
      aus("a2", { tipo: "licencia_medica", trabajadorId: "otro", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5 }),
      aus("a3", { tipo: "licencia_medica", organizationId: "orgB", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5 }),
    ]);
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const { ausencias } = await r.json();
    expect(ausencias.map((a: { id: string }) => a.id)).toEqual(["a1"]);
    const filtros = fake.consultas.find((c) => c.coleccion === "rrhh_ausencias")!.filtros;
    expect(filtros).toContainEqual(["organizationId", "==", "orgA"]);
    expect(filtros).toContainEqual(["trabajadorId", "==", "trab1"]);
  });

  it("usa las mismas etiquetas que el panel y entrega folio y tipo de licencia", async () => {
    montar([
      aus("a1", { tipo: "licencia_medica", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5, folioLicencia: "  123456789 ", tipoLicencia: "5" }),
      aus("a2", { tipo: "permiso_fallecimiento_padre_madre", fechaInicio: "2026-09-01", fechaFin: "2026-09-04", dias: 4 }),
      aus("a3", { tipo: "permiso_sin_goce", fechaInicio: "2026-08-03", fechaFin: "2026-08-03", dias: 1 }),
    ]);
    const { ausencias } = await (await get()).json();
    const por = Object.fromEntries(ausencias.map((a: { id: string }) => [a.id, a]));
    expect(por.a1).toMatchObject({
      etiqueta: "Licencia médica",
      categoria: "licencia",
      efecto: "subsidio",
      folioLicencia: "123456789",
      tipoLicencia: "5",
      tipoLicenciaEtiqueta: "Accidente del trabajo o de trayecto",
      computo: "corridos",
      dias: 5,
    });
    expect(por.a2).toMatchObject({ etiqueta: "Fallecimiento de padre o madre", categoria: "permiso", baseLegal: "Art. 66 CT", efecto: "pagado", computo: "habiles" });
    expect(por.a3).toMatchObject({ etiqueta: "Permiso sin goce de sueldo", efecto: "descuento" });
    // Más reciente primero.
    expect(ausencias.map((a: { id: string }) => a.id)).toEqual(["a1", "a2", "a3"]);
  });

  it("no manda las observaciones de RRHH ni las ausencias anuladas", async () => {
    montar([
      aus("a1", { tipo: "licencia_medica", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5, observaciones: "diagnóstico reservado" }),
      aus("a2", { tipo: "licencia_medica", fechaInicio: "2026-09-05", fechaFin: "2026-09-09", dias: 5, estado: "anulada" }),
    ]);
    const cuerpo = await (await get()).json();
    expect(cuerpo.ausencias).toHaveLength(1);
    expect(JSON.stringify(cuerpo)).not.toContain("diagnóstico");
    expect(cuerpo.ausencias[0].observaciones).toBeUndefined();
  });

  it("normaliza fechas en Timestamp y no inventa datos cuando faltan", async () => {
    montar([
      aus("a1", {
        tipo: "permiso_matrimonio",
        fechaInicio: { _seconds: Math.floor(Date.UTC(2026, 9, 5, 15) / 1000), _nanoseconds: 0 },
        fechaFin: "fecha mala",
        dias: "cinco",
      }),
      aus("a2", { tipo: "permiso_inventado" }),
    ]);
    const { ausencias } = await (await get()).json();
    const por = Object.fromEntries(ausencias.map((a: { id: string }) => [a.id, a]));
    expect(por.a1).toMatchObject({ fechaInicio: "2026-10-05", fechaFin: null, dias: null });
    // Un tipo que el catálogo no conoce se muestra legible, sin efecto inventado.
    expect(por.a2).toMatchObject({ etiqueta: "Permiso inventado", efecto: null, baseLegal: null, folioLicencia: null, fechaInicio: null });
  });

  it("responde vacío, sin error, si no tiene ausencias", async () => {
    montar([]);
    const r = await get();
    expect(r.status).toBe(200);
    expect((await r.json()).ausencias).toEqual([]);
  });
});
