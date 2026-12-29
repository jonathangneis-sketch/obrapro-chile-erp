// @vitest-environment jsdom
/** El botón «Crear mi PIN» tiene que abrir el teclado: sin PIN no se puede firmar nada. */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/portal/perfil/useCargaPortal", () => ({
  useCargaPortal: () => ({
    cargandoSesion: false,
    authFetch: vi.fn(),
    cargando: false,
    error: null,
    recargar: vi.fn(),
    datos: {
      pinConfigurado: false,
      trabajador: { nombres: "Ana", apellidos: "Soto", rut: "1-9", cargasFamiliares: 0 },
      empresa: { nombre: "Empresa de prueba", rut: "1-9", organismo: null, cajaCompensacion: null },
    },
  }),
}));
vi.mock("@/components/portal/FirmaSeguraModal", () => ({
  FirmaSeguraModal: ({ isOpen, title }: { isOpen: boolean; title: string }) =>
    isOpen ? <div role="dialog">{title}</div> : null,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), usePathname: () => "/portal/perfil" }));

import PerfilPage from "../page";

describe("Mi perfil: PIN de firma", () => {
  it("«Crear mi PIN» abre el teclado", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const raiz = document.createElement("div");
    act(() => createRoot(raiz).render(<PerfilPage />));
    expect(raiz.querySelector('[role="dialog"]')).toBeNull();
    const boton = [...raiz.querySelectorAll("button")].find((b) => /crear mi pin/i.test(b.textContent ?? ""));
    act(() => boton!.click());
    expect(raiz.querySelector('[role="dialog"]')?.textContent).toContain("Crea tu PIN de firma");
  });
});
