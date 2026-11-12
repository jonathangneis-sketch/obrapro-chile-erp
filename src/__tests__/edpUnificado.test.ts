import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ────────────────────────────────────────────────────────────────────
// Cubre exactamente el bug encontrado en la auditoría 4-ago-2026: dos tipos
// de dominio (`EstadoPago`.numeroEDP vs `EstadoDePago`.numeroEdp) competían
// por la misma colección `proyectos/{id}/estados_de_pago` con `orderBy`
// distintos, así que un EDP creado por un flujo podía "desaparecer" de la
// lista que muestra el otro. Estos tests fijan el comportamiento correcto:
// un solo campo (`numeroEdp`) en todo el ciclo de vida del EDP.

vi.mock("@/lib/firebase", () => ({ db: {} }));

const batchSet = vi.fn();
const batchCommit = vi.fn().mockResolvedValue(undefined);

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => ({ __kind: "collection" })),
  doc: vi.fn(() => ({ id: "nuevo-edp-id" })),
  getDocs: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ __kind: "query", args })),
  where: vi.fn(),
  orderBy: vi.fn((field: string, dir: string) => ({ field, dir })),
  limit: vi.fn((n: number) => ({ n })),
  writeBatch: vi.fn(() => ({ set: batchSet, commit: batchCommit })),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
}));

import { getDocs } from "firebase/firestore";
import {
  generarBorradorEDP,
  guardarBorradorEDP,
} from "@/lib/services/edpService";

function snapConDocs(docsData: Record<string, unknown>[]) {
  return {
    empty: docsData.length === 0,
    docs: docsData.map((data) => ({ id: "doc-id", data: () => data })),
  };
}

describe("edpService — unificación EstadoPago/EstadoDePago", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calcula el correlativo desde el campo numeroEdp (no numeroEDP)", async () => {
    // 1ª llamada: query del último EDP → ya existe uno con numeroEdp=5
    vi.mocked(getDocs)
      .mockResolvedValueOnce(snapConDocs([{ numeroEdp: 5 }]) as never)
      // 2ª llamada: partes cerrados; 3ª llamada: partidas del proyecto
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(snapConDocs([]) as never);

    const borrador = await generarBorradorEDP(
      "org-1",
      "proyecto-1",
      "2026-08-01",
      10,
      "user-1",
    );

    expect(borrador.numeroEdp).toBe(6);
    // No debe existir ningún rastro del campo legado en mayúscula.
    expect(borrador as unknown as Record<string, unknown>).not.toHaveProperty(
      "numeroEDP",
    );
  });

  it("no genera otro borrador si el último EDP con partidas sigue sin aprobar (evita cobrar dos veces)", async () => {
    vi.mocked(getDocs).mockResolvedValueOnce(
      snapConDocs([{ numeroEdp: 4, flujoEstado: "enviado", lineas: [{ partidaId: "p1" }] }]) as never,
    );
    await expect(
      generarBorradorEDP("org-1", "proyecto-1", "2026-08-01", 10, "user-1"),
    ).rejects.toThrow(/N° 4 todavía no está aprobado/);
  });

  it("arranca en 1 cuando no hay EDPs previos", async () => {
    vi.mocked(getDocs)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(snapConDocs([]) as never);

    const borrador = await generarBorradorEDP(
      "org-1",
      "proyecto-1",
      "2026-08-01",
      10,
      "user-1",
    );

    expect(borrador.numeroEdp).toBe(1);
  });

  it("calcula IVA 19% y monto líquido de forma consistente con el resto del sistema", async () => {
    vi.mocked(getDocs)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(
        snapConDocs([
          {
            codigo: "1.1",
            descripcion: "Excavación",
            unidad: "m3",
            precioUnitario: 1000,
            cantidad: 100,
            cantidadEjecutada: 10,
            cantidadFacturada: 0,
          },
        ]) as never,
      );

    const borrador = await generarBorradorEDP(
      "org-1",
      "proyecto-1",
      "2026-08-01",
      10, // 10% retención
      "user-1",
    );

    expect(borrador.montoTotalBruto).toBe(10000);
    expect(borrador.montoNetoCobrado).toBe(10000);
    expect(borrador.montoIvaCobrado).toBe(1900); // 19% — mismo criterio que EstadosPagoView.tsx
    expect(borrador.montoTotalCobrado).toBe(11900);
    expect(borrador.montoRetencionGarantia).toBe(1000); // 10% del bruto
    expect(borrador.montoLiquidoAPagar).toBe(10900);
    expect(borrador.lineas).toHaveLength(1);
  });

  it("cobra a precio: el avance a costo directo más su parte de GG, imprevistos y utilidad", async () => {
    const { CONFIGURACION_ECONOMICA_DEFAULT } = await import("@/lib/domain/economia");
    vi.mocked(getDocs)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(snapConDocs([]) as never)
      .mockResolvedValueOnce(
        snapConDocs([
          {
            codigo: "1.1",
            descripcion: "Excavación",
            unidad: "m3",
            precioUnitario: 1000,
            cantidad: 100,
            cantidadEjecutada: 10,
            cantidadFacturada: 0,
          },
        ]) as never,
      );

    // Config semilla: GG 12 %, imprevistos 3 %, utilidad 8 % sobre CD.
    const borrador = await generarBorradorEDP(
      "org-1",
      "proyecto-1",
      "2026-08-01",
      10,
      "user-1",
      CONFIGURACION_ECONOMICA_DEFAULT,
    );

    expect(borrador.montoTotalBruto).toBe(10000); // líneas a costo directo
    expect(borrador.valorizacion).toMatchObject({
      costoDirecto: 10000,
      gastosGenerales: 1200,
      imprevistos: 300,
      utilidad: 800,
      neto: 12300,
    });
    expect(borrador.montoNetoCobrado).toBe(12300);
    expect(borrador.montoIvaCobrado).toBe(2337);
    expect(borrador.montoTotalCobrado).toBe(14637);
    expect(borrador.montoRetencionGarantia).toBe(1230); // 10 % del neto
    expect(borrador.montoLiquidoAPagar).toBe(13407);
    expect(borrador.porcentajeAvanceAcumulado).toBe(10);
  });

  it("incluye solo RDO cerrados desde el corte anterior hasta el corte actual", async () => {
    vi.mocked(getDocs)
      .mockResolvedValueOnce(
        snapConDocs([{ numeroEdp: 2, fechaCorte: "2026-07-31" }]) as never,
      )
      .mockResolvedValueOnce(
        snapConDocs([
          { fecha: "2026-08-01", numero: 11, estado: "cerrado" },
          { fecha: "2026-08-03", numero: 12, estado: "borrador" },
          { fecha: "2026-08-04", numero: 13, estado: "cerrado" },
          { fecha: "2026-08-05", numero: 14, estado: "cerrado" },
        ]) as never,
      )
      .mockResolvedValueOnce(snapConDocs([]) as never);

    const borrador = await generarBorradorEDP(
      "org-1",
      "proyecto-1",
      "2026-08-04",
      10,
      "user-1",
    );

    expect(borrador.respaldoPartesDiarios).toEqual({
      desde: "2026-08-01",
      hasta: "2026-08-04",
      cantidad: 2,
      referencias: [
        { fecha: "2026-08-01", numero: 11 },
        { fecha: "2026-08-04", numero: 13 },
      ],
    });
  });

  it("guardarBorradorEDP persiste el documento con numeroEdp (campo único)", async () => {
    await guardarBorradorEDP({
      organizationId: "org-1",
      projectId: "proyecto-1",
      numeroEdp: 7,
      nombreCorto: "EDP N° 7",
      fechaCorte: "2026-08-01",
      fechaEmision: "2026-08-01T00:00:00.000Z",
      lineas: [],
      montoTotalBruto: 0,
      porcentajeAvanceAcumulado: 0,
      montoNetoCobrado: 0,
      montoIvaCobrado: 0,
      montoTotalCobrado: 0,
      porcentajeRetencionGarantia: 10,
      montoRetencionGarantia: 0,
      montoLiquidoAPagar: 0,
      facturado: false,
      estadoPago: "pendiente",
      flujoEstado: "borrador",
      creadoPor: "user-1",
    });

    expect(batchSet).toHaveBeenCalledTimes(1);
    const [, payload] = batchSet.mock.calls[0] as [
      unknown,
      Record<string, unknown>,
    ];
    expect(payload.numeroEdp).toBe(7);
    expect(payload).not.toHaveProperty("numeroEDP");
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });
});
