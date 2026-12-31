// @vitest-environment jsdom
/**
 * La liquidación en el portal: se ve antes de bajarla y ya no muestra el código
 * de verificación, que al trabajador no le dice nada.
 */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { TarjetaLiquidacion } from "../TarjetaLiquidacion";
import type { LiquidacionPortal } from "@/lib/portal/documentos/liquidaciones";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const previsional = { porcentaje: 0, monto: 0, institucion: null };
const liq: LiquidacionPortal = {
  id: "l1",
  periodo: "2026-11",
  estado: "emitida",
  alcanceLiquido: 650_000,
  totalHaberes: 800_000,
  totalDescuentos: 150_000,
  sueldoBase: 800_000,
  horasExtrasMonto: 0,
  gratificacionLegal: 0,
  asignacionMovilizacion: 0,
  asignacionColacion: 0,
  viaticos: 0,
  descuentoAFP: { ...previsional, monto: 150_000 },
  descuentoSalud: previsional,
  descuentoSeguroCesantia: 0,
  impuestoUnico: 0,
  otrosDescuentos: 0,
  emitidaEn: "2026-12-01T12:00:00.000Z",
  firmadaEn: null,
  tienePdf: true,
  contenidoHash: "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
};

function montar(onVer = vi.fn()) {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const raiz = createRoot(div);
  act(() =>
    raiz.render(
      <TarjetaLiquidacion liq={liq} abierta onAlternar={() => {}} onVer={onVer} onFirmar={() => {}} descargando={false} />,
    ),
  );
  return { div, desmontar: () => act(() => raiz.unmount()) };
}

describe("TarjetaLiquidacion", () => {
  it("no muestra el código de verificación al trabajador", () => {
    const { div, desmontar } = montar();
    expect(div.textContent).not.toMatch(/código de verificación/i);
    expect(div.textContent).not.toContain("A1B2");
    desmontar();
  });

  it("«Ver liquidación» abre la vista previa en vez de descargar", () => {
    const onVer = vi.fn();
    const { div, desmontar } = montar(onVer);
    const boton = Array.from(div.querySelectorAll("button")).find((b) => b.textContent?.includes("Ver liquidación"));
    expect(boton).toBeTruthy();
    expect(div.textContent).not.toContain("Descargar PDF");
    act(() => boton?.click());
    expect(onVer).toHaveBeenCalledTimes(1);
    desmontar();
  });
});
