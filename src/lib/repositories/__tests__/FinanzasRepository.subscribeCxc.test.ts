import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Suscripción a cuentas por cobrar: si Firestore falla (permisos, red, índice)
 * el error debe llegar a la pantalla. Antes `onSnapshot` se llamaba sin
 * callback de error y CxC quedaba sin los EDP, en silencio.
 */
const h = vi.hoisted(() => ({
  onSnapshot: vi.fn(),
}));

vi.mock("../../firebase", () => ({
  db: {},
  auth: { currentUser: null },
}));
vi.mock("@/app/actions/cobroEdpActions", () => ({ registrarCobroEdpAction: vi.fn() }));
vi.mock("@/app/actions/pagoNominaActions", () => ({ pagarCuentaNominaAction: vi.fn() }));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(), getDoc: vi.fn(), updateDoc: vi.fn(),
  collection: vi.fn(), getDocs: vi.fn(), addDoc: vi.fn(), setDoc: vi.fn(), deleteDoc: vi.fn(),
  query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), serverTimestamp: vi.fn(),
  writeBatch: vi.fn(), runTransaction: vi.fn(), increment: vi.fn(), onSnapshot: h.onSnapshot,
  Timestamp: { now: vi.fn() },
}));

import { FinanzasRepository } from "../FinanzasRepository";

beforeEach(() => {
  h.onSnapshot.mockReset().mockReturnValue(() => {});
});

describe("FinanzasRepository.subscribeCuentasPorCobrar", () => {
  it("entrega los documentos al callback", () => {
    const cb = vi.fn();
    FinanzasRepository.subscribeCuentasPorCobrar("org1", cb);
    const [, onNext] = h.onSnapshot.mock.calls[0];
    onNext({ docs: ["d1"] });
    expect(cb).toHaveBeenCalledWith(["d1"]);
  });

  it("pasa un callback de error a onSnapshot y propaga la falla a onError", () => {
    const onError = vi.fn();
    FinanzasRepository.subscribeCuentasPorCobrar("org1", vi.fn(), onError);
    const [, , onErr] = h.onSnapshot.mock.calls[0];
    expect(typeof onErr).toBe("function");
    const falla = new Error("permission-denied");
    onErr(falla);
    expect(onError).toHaveBeenCalledWith(falla);
  });

  it("sin onError la falla se registra en consola en vez de perderse", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    FinanzasRepository.subscribeCuentasPorCobrar("org1", vi.fn());
    const [, , onErr] = h.onSnapshot.mock.calls[0];
    onErr(new Error("x"));
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
