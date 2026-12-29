// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
function montar(el: React.ReactElement) {
  const c = document.createElement("div");
  document.body.appendChild(c);
  raiz = createRoot(c);
  act(() => raiz!.render(el));
  return c;
}

function botonPorTexto(texto: string): HTMLButtonElement {
  const botones = Array.from(document.querySelectorAll("button"));
  const encontrado = botones.find((b) => b.textContent?.trim() === texto);
  if (!encontrado) throw new Error(`Botón no encontrado: ${texto}`);
  return encontrado;
}

afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
});

describe("B2BConfirmModal (DOM)", () => {
  it("muestra título, descripción, mensaje y botones al abrirse con las esquinas y la sombra del sistema", async () => {
    montar(
      <B2BConfirmModal
        abierto
        onCerrar={vi.fn()}
        onConfirmar={vi.fn()}
        titulo="Eliminar documento"
        descripcion="Acción irreversible"
        mensaje="El archivo se eliminará del almacenamiento."
        textoConfirmar="Eliminar ahora"
        textoCancelar="Volver"
      />,
    );
    await act(async () => {});

    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(dialogo!.textContent).toContain("Eliminar documento");
    expect(dialogo!.textContent).toContain("Acción irreversible");
    expect(dialogo!.textContent).toContain("El archivo se eliminará del almacenamiento.");
    expect(dialogo!.className).toMatch(/rounded-3xl/);
    expect(dialogo!.className).toMatch(/shadow-modal/);
    expect(botonPorTexto("Volver")).toBeTruthy();
    const btnConfirmar = botonPorTexto("Eliminar ahora");
    expect(btnConfirmar.className).toContain("var(--status-error)");
  });

  it("cancelar cierra el modal y NO ejecuta la acción destructiva", async () => {
    const onCerrar = vi.fn();
    const onConfirmar = vi.fn();

    montar(
      <B2BConfirmModal
        abierto
        onCerrar={onCerrar}
        onConfirmar={onConfirmar}
        titulo="Anular orden"
        mensaje="No se puede deshacer."
      />,
    );
    await act(async () => {});

    await act(async () => {
      botonPorTexto("Cancelar").click();
    });
    expect(onCerrar).toHaveBeenCalledTimes(1);
    expect(onConfirmar).not.toHaveBeenCalled();
  });

  it("confirmar ejecuta la acción destructiva", async () => {
    const onCerrar = vi.fn();
    const onConfirmar = vi.fn();

    montar(
      <B2BConfirmModal
        abierto
        onCerrar={onCerrar}
        onConfirmar={onConfirmar}
        titulo="Anular orden"
        mensaje="No se puede deshacer."
        textoConfirmar="Anular"
      />,
    );
    await act(async () => {});

    await act(async () => {
      botonPorTexto("Anular").click();
    });
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it("en estado cargando deshabilita confirmar/cancelar y bloquea doble clic y cierre", async () => {
    const onCerrar = vi.fn();
    const onConfirmar = vi.fn();

    montar(
      <B2BConfirmModal
        abierto
        cargando
        onCerrar={onCerrar}
        onConfirmar={onConfirmar}
        titulo="Anular orden"
        mensaje="Procesando anulación."
        textoConfirmar="Anular"
      />,
    );
    await act(async () => {});

    const btnConfirmar = botonPorTexto("Anular");
    const btnCancelar = botonPorTexto("Cancelar");
    const btnCerrar = document.querySelector('[aria-label="Cerrar"]') as HTMLButtonElement;

    expect(btnConfirmar.disabled).toBe(true);
    expect(btnConfirmar.getAttribute("aria-busy")).toBe("true");
    expect(btnCancelar.disabled).toBe(true);

    await act(async () => {
      btnConfirmar.click();
      btnConfirmar.click();
      btnCancelar.click();
      btnCerrar.click();
    });

    expect(onConfirmar).not.toHaveBeenCalled();
    expect(onCerrar).not.toHaveBeenCalled();
  });

  it("cierra con Escape cuando no está cargando y no dibuja nada cuando está cerrado", async () => {
    const onCerrar = vi.fn();

    montar(
      <B2BConfirmModal
        abierto
        onCerrar={onCerrar}
        onConfirmar={vi.fn()}
        titulo="Confirmar"
        mensaje="Detalle"
        variante="primary"
      />,
    );
    await act(async () => {});

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onCerrar).toHaveBeenCalledTimes(1);

    act(() => {
      raiz!.render(
        <B2BConfirmModal
          abierto={false}
          onCerrar={onCerrar}
          onConfirmar={vi.fn()}
          titulo="Confirmar"
          mensaje="Detalle"
        />,
      );
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
