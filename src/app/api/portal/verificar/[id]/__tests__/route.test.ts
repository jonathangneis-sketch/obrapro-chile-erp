/** GET /api/portal/verificar/[id]: verificación pública de liquidaciones y contratos, con fechas ISO. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { construirPayloadCanonico, formatearCodigoVerificacion } from "@/lib/domain/hr/liquidacionVerificacion";
import { crearDbFalsa, type DocFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { repo, limite, estado } = vi.hoisted(() => ({
  repo: { getLiquidacionParaVerificacion: vi.fn(), getOrganizacion: vi.fn() },
  limite: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: repo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: limite, getClientIp: () => "1.2.3.4" }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));

import { GET } from "../route";

const get = (id: string, consulta = "") =>
  GET(new NextRequest(`http://localhost/api/portal/verificar/${id}${consulta}`), { params: Promise.resolve({ id }) });

function liquidacion(extra: Record<string, unknown> = {}) {
  const base = {
    id: "t_2026-09",
    organizationId: "orgA",
    trabajadorId: "t",
    trabajadorRut: "12.345.678-5",
    trabajadorNombre: "Ana Soto",
    periodo: "2026-09",
    tipoContrato: "indefinido",
    sueldoBase: 900000,
    horasExtrasMonto: 0,
    gratificacionLegal: 0,
    totalImponible: 900000,
    asignacionMovilizacion: 0,
    asignacionColacion: 0,
    viaticos: 0,
    totalNoImponible: 0,
    totalHaberes: 900000,
    descuentoAFP: { institucion: "Habitat", porcentaje: 11.44, monto: 100000 },
    descuentoSalud: { institucion: "Fonasa", porcentaje: 7, monto: 63000 },
    descuentoSeguroCesantia: 5400,
    impuestoUnico: 0,
    otrosDescuentos: 0,
    totalDescuentos: 168400,
    alcanceLiquido: 731600,
    generadaEn: "2026-10-01T12:00:00.000Z",
    estado: "emitida",
    emitidaEn: "2026-10-01T12:00:00.000Z",
    ...extra,
  };
  const hash = createHash("sha256").update(construirPayloadCanonico(base as never)).digest("hex");
  return { ...base, contenidoHash: hash };
}

beforeEach(() => {
  vi.clearAllMocks();
  limite.mockResolvedValue({ allowed: true });
  repo.getOrganizacion.mockResolvedValue({ id: "orgA", nombre: "Constructora Alfa", rut: "76.111.222-3" });
  estado.db = crearDbFalsa({}).db;
});

describe("verificación de liquidaciones", () => {
  it("limita las consultas por IP", async () => {
    limite.mockResolvedValue({ allowed: false });
    expect((await get("t_2026-09")).status).toBe(429);
  });

  it("sin código solo confirma que existe, sin datos", async () => {
    repo.getLiquidacionParaVerificacion.mockResolvedValue(liquidacion());
    const cuerpo = await (await get("t_2026-09")).json();
    expect(cuerpo).toMatchObject({ encontrado: true, requiereCodigo: true });
    expect(cuerpo.documento).toBeUndefined();
  });

  it("con el código correcto verifica, enmascara el RUT y no publica montos", async () => {
    const liq = liquidacion({ firmadaEn: "2026-10-02T12:00:00.000Z" });
    repo.getLiquidacionParaVerificacion.mockResolvedValue(liq);
    const codigo = formatearCodigoVerificacion(liq.contenidoHash);
    const cuerpo = await (await get("t_2026-09", `?c=${codigo.toLowerCase()}`)).json();
    expect(cuerpo).toMatchObject({ valido: true, integro: true });
    expect(cuerpo.documento).toMatchObject({
      tipo: "liquidacion",
      periodo: "2026-09",
      empresa: "Constructora Alfa",
      rutTrabajador: "•••••678-5",
      emitidaEn: "2026-10-01T12:00:00.000Z",
      firmada: true,
      firmadaEn: "2026-10-02T12:00:00.000Z",
      codigoVerificacion: codigo,
    });
    const texto = JSON.stringify(cuerpo);
    expect(texto).not.toContain("731600");
    expect(texto).not.toContain("Ana Soto");
  });

  it("entrega las fechas como ISO aunque Firestore las tenga como Timestamp, y null si no se pueden leer", async () => {
    const liq = liquidacion({ emitidaEn: { _seconds: Date.parse("2026-10-01T12:00:00Z") / 1000 }, firmadaEn: "no es fecha" });
    repo.getLiquidacionParaVerificacion.mockResolvedValue(liq);
    const cuerpo = await (await get("t_2026-09", `?c=${formatearCodigoVerificacion(liq.contenidoHash)}`)).json();
    expect(cuerpo.documento.emitidaEn).toBe("2026-10-01T12:00:00.000Z");
    expect(cuerpo.documento.firmadaEn).toBeNull();
  });

  it("acepta el código escrito a mano sin guiones o con espacios", async () => {
    const liq = liquidacion();
    repo.getLiquidacionParaVerificacion.mockResolvedValue(liq);
    const codigo = formatearCodigoVerificacion(liq.contenidoHash);
    for (const c of [codigo.replace(/-/g, ""), codigo.replace(/-/g, " ").toLowerCase()]) {
      const cuerpo = await (await get("t_2026-09", `?c=${encodeURIComponent(c)}`)).json();
      expect(cuerpo).toMatchObject({ valido: true, integro: true });
    }
  });

  it("detecta datos cambiados después de emitir", async () => {
    const liq = liquidacion();
    const codigo = formatearCodigoVerificacion(liq.contenidoHash);
    repo.getLiquidacionParaVerificacion.mockResolvedValue({ ...liq, alcanceLiquido: 999999 });
    const cuerpo = await (await get("t_2026-09", `?c=${codigo}`)).json();
    expect(cuerpo).toMatchObject({ valido: true, integro: false });
  });

  it("código equivocado, borrador e inexistente no entregan datos", async () => {
    repo.getLiquidacionParaVerificacion.mockResolvedValue(liquidacion());
    const malo = await (await get("t_2026-09", "?c=AAAA-BBBB-CCCC-DDDD")).json();
    expect(malo).toMatchObject({ encontrado: true, valido: false });
    expect(malo.documento).toBeUndefined();

    repo.getLiquidacionParaVerificacion.mockResolvedValue(liquidacion({ estado: "borrador" }));
    expect((await get("t_2026-09", "?c=AAAA")).status).toBe(404);
    repo.getLiquidacionParaVerificacion.mockResolvedValue(null);
    expect((await get("nada")).status).toBe(404);
  });

  it("500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repo.getLiquidacionParaVerificacion.mockRejectedValue(new Error("boom"));
    expect((await get("t_2026-09")).status).toBe(500);
  });
});

describe("verificación de contratos (t=contrato)", () => {
  const CONTRATO: DocFalso = {
    id: "c1",
    data: {
      organizationId: "orgA",
      trabajadorRut: "12.345.678-5",
      estadoContrato: "vigente",
      codigoVerificacion: "A1B2-C3D4-E5F6",
      pdfGeneradoEn: { _seconds: Date.parse("2026-03-03T15:00:00Z") / 1000 },
      firmadaEn: "2026-03-05T12:00:00.000Z",
      sueldoBase: 900000,
    },
  };

  beforeEach(() => {
    estado.db = crearDbFalsa({ contratos_trabajo: [CONTRATO] }).db;
  });

  it("verifica el código impreso (tolera minúsculas y sin guiones), sin afirmar que el contenido no cambió", async () => {
    for (const c of ["A1B2-C3D4-E5F6", "a1b2c3d4e5f6", "a1b2 c3d4 e5f6"]) {
      const cuerpo = await (await get("c1", `?t=contrato&c=${encodeURIComponent(c)}`)).json();
      expect(cuerpo).toMatchObject({ encontrado: true, valido: true, integro: null });
      expect(cuerpo.documento).toMatchObject({
        tipo: "contrato",
        periodo: null,
        empresa: "Constructora Alfa",
        rutTrabajador: "•••••678-5",
        emitidaEn: "2026-03-03T15:00:00.000Z",
        firmada: true,
        firmadaEn: "2026-03-05T12:00:00.000Z",
        codigoVerificacion: "A1B2-C3D4-E5F6",
      });
    }
    expect(repo.getLiquidacionParaVerificacion).not.toHaveBeenCalled();
  });

  it("sin código solo confirma que existe; con otro código no entrega datos", async () => {
    const sin = await (await get("c1", "?t=contrato")).json();
    expect(sin).toMatchObject({ encontrado: true, requiereCodigo: true });
    expect(sin.documento).toBeUndefined();
    const malo = await (await get("c1", "?t=contrato&c=0000-0000-0000")).json();
    expect(malo).toMatchObject({ valido: false });
    expect(malo.documento).toBeUndefined();
    expect(JSON.stringify(malo)).not.toContain("900000");
  });

  it("404 para un contrato inexistente, en borrador o sin código generado", async () => {
    expect((await get("nada", "?t=contrato&c=A1B2-C3D4-E5F6")).status).toBe(404);
    estado.db = crearDbFalsa({ contratos_trabajo: [{ id: "c1", data: { ...CONTRATO.data, estadoContrato: "borrador" } }] }).db;
    expect((await get("c1", "?t=contrato&c=A1B2-C3D4-E5F6")).status).toBe(404);
    estado.db = crearDbFalsa({ contratos_trabajo: [{ id: "c1", data: { ...CONTRATO.data, codigoVerificacion: undefined } }] }).db;
    expect((await get("c1", "?t=contrato&c=A1B2-C3D4-E5F6")).status).toBe(404);
  });
});

describe("verificación de cartas de aviso (t=carta162) y anexos (t=anexo)", () => {
  const TRABAJADOR: DocFalso = { id: "t1", data: { organizationId: "orgA", rut: "12.345.678-5", sueldoBase: 900000 } };
  const CARTA: DocFalso = {
    id: "k1",
    data: { organizationId: "orgA", trabajadorId: "t1", codigoVerificacion: "AAAA-1111-BBBB-2222", firmado: true, hechos: "secreto" },
  };
  const ANEXO: DocFalso = {
    id: "a1",
    data: { organizationId: "orgA", trabajadorId: "t1", codigoVerificacion: "CCCC-3333-DDDD-4444", sueldoBaseNuevo: 1200000 },
  };

  beforeEach(() => {
    estado.db = crearDbFalsa({ cartas_aviso_162: [CARTA], contratos_anexos: [ANEXO], trabajadores: [TRABAJADOR] }).db;
  });

  it("el QR de la carta verifica contra el código guardado y no publica los hechos", async () => {
    const cuerpo = await (await get("k1", "?t=carta162&c=AAAA-1111-BBBB-2222")).json();
    expect(cuerpo).toMatchObject({ encontrado: true, valido: true, integro: null });
    expect(cuerpo.documento).toMatchObject({ tipo: "carta162", rutTrabajador: "•••••678-5", firmada: true });
    expect(JSON.stringify(cuerpo)).not.toContain("secreto");
    expect(repo.getLiquidacionParaVerificacion).not.toHaveBeenCalled();
  });

  it("el QR del anexo verifica y no publica el sueldo", async () => {
    const cuerpo = await (await get("a1", "?t=anexo&c=cccc3333dddd4444")).json();
    expect(cuerpo).toMatchObject({ valido: true, integro: null });
    expect(cuerpo.documento.tipo).toBe("anexo");
    expect(JSON.stringify(cuerpo)).not.toContain("1200000");
  });

  it("no muestra el RUT de un trabajador de otra organización", async () => {
    estado.db = crearDbFalsa({
      cartas_aviso_162: [CARTA],
      trabajadores: [{ id: "t1", data: { ...TRABAJADOR.data, organizationId: "orgB" } }],
    }).db;
    const cuerpo = await (await get("k1", "?t=carta162&c=AAAA-1111-BBBB-2222")).json();
    expect(cuerpo.documento.rutTrabajador).toBe("•••");
  });

  it("código equivocado o documento inexistente no entregan datos", async () => {
    const malo = await (await get("k1", "?t=carta162&c=0000-0000-0000-0000")).json();
    expect(malo).toMatchObject({ valido: false });
    expect(malo.documento).toBeUndefined();
    expect((await get("nada", "?t=anexo&c=CCCC-3333-DDDD-4444")).status).toBe(404);
  });
});
