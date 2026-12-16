/**
 * Regresión (QA reglas vs cliente, dic-2026, hallazgo A5): el primer cierre de
 * un período de liquidaciones fallaba. `toggleCierrePeriodo` hacía `updateDoc`
 * sobre un documento que aún no existe; Firestore responde "permiso denegado"
 * (no "not-found"), así que el respaldo con `setDoc` nunca corría. Ahora se
 * escribe con `setDoc(..., { merge: true })`, que crea o actualiza según
 * corresponda.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const setDocMock = vi.fn(async () => undefined);
const updateDocMock = vi.fn(async () => undefined);

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("../base", () => ({
  getOrganizationId: vi.fn(async () => "org-1"),
}));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  increment: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  writeBatch: vi.fn(),
  updateDoc: (...args: unknown[]) => (updateDocMock as (...a: unknown[]) => unknown)(...args),
  setDoc: (...args: unknown[]) => (setDocMock as (...a: unknown[]) => unknown)(...args),
}));

import { HRRepository } from "../HRRepository";
import type { User } from "firebase/auth";

const usuario = { uid: "u1" } as User;

describe("HRRepository.toggleCierrePeriodo", () => {
  beforeEach(() => {
    setDocMock.mockReset();
    setDocMock.mockResolvedValue(undefined);
    updateDocMock.mockReset();
  });

  it("escribe con setDoc + merge (crea el documento si el período aún no existe)", async () => {
    await new HRRepository().toggleCierrePeriodo("2026-12", true, usuario);

    expect(setDocMock).toHaveBeenCalledTimes(1);
    const [ref, data, opciones] = setDocMock.mock.calls[0] as unknown as [
      { col: string; id: string },
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(ref).toEqual({ col: "rrhh_periodos_cerrados", id: "org-1_2026-12" });
    expect(opciones).toEqual({ merge: true });
    expect(data).toMatchObject({
      organizationId: "org-1",
      periodo: "2026-12",
      cerrado: true,
      actualizadoPor: "u1",
    });
    expect(typeof data.actualizadoEn).toBe("string");
  });

  it("no depende de updateDoc (que falla con permiso denegado si no existe)", async () => {
    await new HRRepository().toggleCierrePeriodo("2026-12", false, usuario);
    expect(updateDocMock).not.toHaveBeenCalled();
    expect((setDocMock.mock.calls[0] as unknown[])[1]).toMatchObject({ cerrado: false });
  });

  it("reabrir un período ya cerrado usa la misma escritura (mismo id, cerrado=false)", async () => {
    await new HRRepository().toggleCierrePeriodo("2026-11", false, usuario);
    const [ref, data] = setDocMock.mock.calls[0] as unknown as [{ id: string }, Record<string, unknown>];
    expect(ref.id).toBe("org-1_2026-11");
    expect(data.cerrado).toBe(false);
  });

  it("si Firestore rechaza la escritura, el error llega al llamador (la pantalla lo muestra)", async () => {
    setDocMock.mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "permission-denied" }));
    await expect(new HRRepository().toggleCierrePeriodo("2026-12", true, usuario)).rejects.toThrow("denied");
  });
});
