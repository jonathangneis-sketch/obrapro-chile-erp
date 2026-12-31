// @vitest-environment jsdom
/** Con un PIN de 4 dígitos el teclado se cierra: reintentar no sirve, hay que cambiarlo. */
import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: m.error, success: vi.fn(), info: vi.fn() } }));
vi.mock("@/components/portal/FirmaSeguraModal", () => ({
  FirmaSeguraModal: ({ isOpen, onSuccess }: { isOpen: boolean; onSuccess: (pin: string) => Promise<void> }) =>
    isOpen ? <button onClick={() => void onSuccess("1234").catch(() => {})}>firmar</button> : null,
}));

import { useFirmaPortal } from "../useFirmaPortal";

const authFetch = vi.fn(async () =>
  new Response(JSON.stringify({ error: "Cambia tu PIN.", pinDebeCambiar: true }), { status: 409 }),
);

function Pantalla() {
  const { pedirFirma, modal } = useFirmaPortal(authFetch, () => {});
  useEffect(() => pedirFirma({ titulo: "Contrato", ruta: "/x/firmar" }), [pedirFirma]);
  return <>{modal}</>;
}

describe("firma con un PIN de 4 dígitos", () => {
  it("muestra el motivo y cierra el teclado", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const raiz = document.createElement("div");
    act(() => createRoot(raiz).render(<Pantalla />));
    await act(async () => raiz.querySelector("button")!.click());
    expect(m.error).toHaveBeenCalledWith("Cambia tu PIN.");
    expect(raiz.querySelector("button")).toBeNull();
  });
});
