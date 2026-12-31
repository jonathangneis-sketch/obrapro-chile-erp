// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CDEDocumento } from "@/lib/services/cdeService";

const deleteDocumentMock = vi.fn();
const subscribeMock = vi.fn();
const enlaceDescargaMock = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "proy-42" }),
}));

const sesion = vi.hoisted(() => ({ rolAplicacion: "ADMIN" }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ sesion: { organizationId: "org-1", ...sesion } }),
}));
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("@/lib/services/cdeService", () => ({
  cdeService: {
    subscribeToDocuments: (...args: unknown[]) => subscribeMock(...args),
    uploadDocument: vi.fn(),
    updateDocumentStatus: vi.fn(),
    deleteDocument: (...args: unknown[]) => deleteDocumentMock(...args),
    enlaceDescarga: (...args: unknown[]) => enlaceDescargaMock(...args),
  },
}));

import DocumentacionPage from "../page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DOC_EJEMPLO: CDEDocumento = {
  id: "doc-1",
  nombre: "plano-estructura.pdf",
  folderId: "planos",
  tipo: "PDF",
  tamanio: "1.2 MB",
  fecha: "2026-11-10T12:00:00.000Z",
  estado: "Pendiente",
  storagePath: "proyectos/p1/cde/planos/d1_plano-estructura.pdf",
};

function botonPorTexto(texto: string): HTMLButtonElement {
  const encontrado = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === texto,
  );
  if (!encontrado) throw new Error(`Botón no encontrado: ${texto}`);
  return encontrado;
}

async function esperar(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error("Tiempo agotado esperando actualización DOM");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

describe("DocumentacionPage — confirmación de eliminación en DOM", () => {
  let raiz: Root | null = null;
  let confirmSpy: { mockRestore: () => void } | null = null;

  beforeEach(() => {
    deleteDocumentMock.mockReset().mockResolvedValue(undefined);
    subscribeMock.mockReset().mockImplementation(
      (_projectId: string, _carpeta: string, cb: (lista: CDEDocumento[]) => void) => {
        cb([DOC_EJEMPLO]);
        return () => {};
      },
    );
    const c = document.createElement("div");
    document.body.appendChild(c);
    raiz = createRoot(c);
  });

  afterEach(() => {
    act(() => raiz?.unmount());
    raiz = null;
    document.body.innerHTML = "";
    confirmSpy?.mockRestore();
    confirmSpy = null;
  });

  it("abre B2BConfirmModal al eliminar sin usar window.confirm; cancelar no borra y confirmar sí borra", async () => {
    const spy = vi.spyOn(window, "confirm").mockImplementation(() => true);
    confirmSpy = spy;
    await act(async () => {
      raiz!.render(<DocumentacionPage />);
    });

    await esperar(
      () => document.querySelector('[aria-label="Eliminar plano-estructura.pdf"]') !== null,
    );
    const btnEliminar = document.querySelector(
      '[aria-label="Eliminar plano-estructura.pdf"]',
    ) as HTMLButtonElement;

    await act(async () => {
      btnEliminar.click();
    });

    expect(spy).not.toHaveBeenCalled();
    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(dialogo!.textContent).toContain("Eliminar documento");
    expect(dialogo!.textContent).toContain("plano-estructura.pdf");

    await act(async () => {
      botonPorTexto("Cancelar").click();
    });
    await esperar(() => document.querySelector('[role="dialog"]') === null);
    expect(deleteDocumentMock).not.toHaveBeenCalled();

    await act(async () => {
      btnEliminar.click();
    });
    await esperar(() => document.querySelector('[role="dialog"]') !== null);

    await act(async () => {
      botonPorTexto("Eliminar").click();
    });

    await esperar(() => deleteDocumentMock.mock.calls.length === 1);
    expect(deleteDocumentMock).toHaveBeenCalledWith(
      "proy-42",
      "doc-1",
      "plano-estructura.pdf",
      "planos",
    );
    await esperar(() => document.querySelector('[role="dialog"]') === null);
    expect(spy).not.toHaveBeenCalled();
  });

  it("al tocar el nombre pide un enlace firmado y lo abre en la pestaña nueva", async () => {
    enlaceDescargaMock.mockReset().mockResolvedValue("https://storage.googleapis.com/firmada");
    const pestana = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };
    const abrirSpy = vi.spyOn(window, "open").mockImplementation(() => pestana as unknown as Window);
    try {
      await act(async () => {
        raiz!.render(<DocumentacionPage />);
      });
      await esperar(() => {
        try {
          botonPorTexto("plano-estructura.pdf");
          return true;
        } catch {
          return false;
        }
      });
      expect(document.querySelector('a[href*="example.com"], a[href*="token"]')).toBeNull();
      await act(async () => {
        botonPorTexto("plano-estructura.pdf").click();
      });
      await esperar(() => pestana.location.href !== "");
      expect(enlaceDescargaMock).toHaveBeenCalledWith("proy-42", "doc-1");
      expect(pestana.location.href).toBe("https://storage.googleapis.com/firmada");
      expect(pestana.opener).toBeNull();
    } finally {
      abrirSpy.mockRestore();
    }
  });

  it("no ofrece eliminar a quien la regla de Storage rechazaría (jefe de terreno)", async () => {
    sesion.rolAplicacion = "JEFE_TERRENO";
    await act(async () => {
      raiz!.render(<DocumentacionPage />);
    });
    expect(document.body.textContent).toContain("plano-estructura.pdf");
    expect(document.querySelector('[aria-label="Eliminar plano-estructura.pdf"]')).toBeNull();
    sesion.rolAplicacion = "ADMIN";
  });
});
