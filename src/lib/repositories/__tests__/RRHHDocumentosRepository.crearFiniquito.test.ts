/**
 * Regresión (auditoría RR.HH. dic-2026, H1): crear un finiquito dejaba al
 * trabajador "inactivo" pero sin `fechaTermino` y con el contrato en "vigente",
 * por lo que los paneles de vencimientos y la prorrata del último mes seguían
 * como si la relación laboral continuara. Ahora el mismo batch lo cierra.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Ref = { col: string; id: string };

const batchSet = vi.fn();
const batchUpdate = vi.fn();
const batchCommit = vi.fn(async () => undefined);
const updateDocMock = vi.fn<(...a: unknown[]) => Promise<undefined>>(async () => undefined);
const getDocMock = vi.fn();
const getDocsMock = vi.fn();

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn((_db: unknown, col: string) => ({ col, id: "auto-id" })),
  doc: vi.fn((a: unknown, col?: string, id?: string) =>
    typeof a === "object" && a && "col" in a ? a : { col, id },
  ),
  getDoc: (...a: unknown[]) => getDocMock(...a),
  getDocs: (...a: unknown[]) => getDocsMock(...a),
  query: vi.fn((c: unknown) => c),
  where: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  updateDoc: (...a: unknown[]) => updateDocMock(...a),
  writeBatch: vi.fn(() => ({ set: batchSet, update: batchUpdate, commit: batchCommit })),
}));

import { RRHHDocumentosRepository } from "../RRHHDocumentosRepository";

const ts = (iso: string) => {
  const d = new Date(iso);
  return { toDate: () => d, toMillis: () => d.getTime() };
};
const termino = ts("2026-12-15T12:00:00");

const contrato = (id: string, data: Record<string, unknown>) => ({
  id,
  ref: { col: "contratos_trabajo", id } as Ref,
  data: () => data,
});

beforeEach(() => {
  vi.clearAllMocks();
  getDocMock.mockResolvedValue({ exists: () => false });
  getDocsMock.mockResolvedValue({ docs: [] });
});

describe("RRHHDocumentosRepository.crearFiniquito", () => {
  it("el batch marca al trabajador inactivo con fechaTermino y cierra el contrato vigente", async () => {
    getDocsMock.mockResolvedValue({
      docs: [
        contrato("c1", { estadoContrato: "vigente" }),
        contrato("c0", { estadoContrato: "borrador" }),
        contrato("cOld", { estadoContrato: "terminado" }),
      ],
    });

    const id = await RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", {
      fechaTermino: termino,
    });

    expect(id).toBe("t-1_2026-12-15");
    expect(batchSet).toHaveBeenCalledTimes(1);
    const updates = batchUpdate.mock.calls as unknown as [Ref, Record<string, unknown>][];
    const trab = updates.find(([r]) => r.col === "trabajadores");
    expect(trab?.[0].id).toBe("t-1");
    expect(trab?.[1]).toEqual({ estado: "inactivo", fechaTermino: termino });
    const cierres = updates.filter(([r]) => r.col === "contratos_trabajo");
    expect(cierres).toHaveLength(1);
    expect(cierres[0][0].id).toBe("c1");
    expect(cierres[0][1]).toEqual({ estadoContrato: "terminado", fechaTermino: termino });
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it("sin contrato vigente no falla y solo actualiza al trabajador", async () => {
    getDocsMock.mockResolvedValue({ docs: [] });
    await expect(
      RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", { fechaTermino: termino }),
    ).resolves.toBe("t-1_2026-12-15");
    const updates = batchUpdate.mock.calls as unknown as [Ref][];
    expect(updates.map(([r]) => r.col)).toEqual(["trabajadores"]);
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it("reintentar con el mismo finiquito no duplica ni toca nada", async () => {
    getDocMock.mockResolvedValue({ exists: () => true });
    await expect(
      RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", { fechaTermino: termino }),
    ).rejects.toThrow(/Ya existe un finiquito/);
    expect(batchSet).not.toHaveBeenCalled();
    expect(batchUpdate).not.toHaveBeenCalled();
    expect(batchCommit).not.toHaveBeenCalled();
  });

  it("conserva la fecha de término anterior de un contrato que ya había vencido", async () => {
    getDocsMock.mockResolvedValue({
      docs: [contrato("c1", { estadoContrato: "vigente", fechaTermino: ts("2026-11-30T12:00:00") })],
    });
    await RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", { fechaTermino: termino });
    const cierre = (batchUpdate.mock.calls as unknown as [Ref, Record<string, unknown>][]).find(
      ([r]) => r.col === "contratos_trabajo",
    );
    expect(cierre?.[1]).toEqual({ estadoContrato: "terminado" });
  });

  it("un contrato ya firmado (documento cerrado en las reglas) queda fuera del batch para no rechazar el finiquito", async () => {
    getDocsMock.mockResolvedValue({
      docs: [contrato("cFirmado", { estadoContrato: "vigente", firmadaEn: "2026-01-05" })],
    });
    await RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", { fechaTermino: termino });
    const enBatch = (batchUpdate.mock.calls as unknown as [Ref][]).map(([r]) => r.col);
    expect(enBatch).toEqual(["trabajadores"]);
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    expect(updateDocMock.mock.calls[0]).toEqual([
      { col: "contratos_trabajo", id: "cFirmado" },
      { estadoContrato: "terminado", fechaTermino: termino },
    ]);
  });

  it("si las reglas deniegan el cierre del contrato firmado, el finiquito igual queda emitido", async () => {
    getDocsMock.mockResolvedValue({
      docs: [contrato("cFirmado", { estadoContrato: "vigente", firmadaEn: "2026-01-05" })],
    });
    updateDocMock.mockRejectedValueOnce(new Error("permission-denied"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(
      RRHHDocumentosRepository.crearFiniquito("org-1", "t-1", { fechaTermino: termino }),
    ).resolves.toBe("t-1_2026-12-15");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
