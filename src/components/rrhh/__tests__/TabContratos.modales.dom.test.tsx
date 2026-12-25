// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listContratos = vi.fn();

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ sesion: { organizationId: "org-falsa" }, user: { uid: "u1" } }),
}));
vi.mock("@/lib/services/rrhhDocumentosApplicationService", () => ({
  rrhhDocumentosApplicationService: {
    listContratos: (...a: unknown[]) => listContratos(...a),
    aprobarContratoParaFirma: vi.fn(),
  },
}));
vi.mock("@/lib/utils/authFetch", () => ({ authFetch: vi.fn(), mensajeDeError: vi.fn() }));
vi.mock("../AnexoContratoModal", () => ({
  default: (p: { trabajadorId: string; contratoId: string; trabajadorNombre: string; cargoActual?: string; sueldoActual?: number; onClose: () => void }) => (
    <div data-testid="anexo">{`${p.trabajadorId}|${p.contratoId}|${p.trabajadorNombre}|${p.cargoActual}|${p.sueldoActual}`}</div>
  ),
}));
vi.mock("../CartaAviso162Modal", () => ({
  default: (p: { trabajadorId: string; trabajadorNombre: string; sueldoBase?: number; onClose: () => void }) => (
    <div data-testid="carta">{`${p.trabajadorId}|${p.trabajadorNombre}|${p.sueldoBase}`}</div>
  ),
}));

import TabContratos from "../TabContratos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ts = (iso: string) => ({ toDate: () => new Date(iso), seconds: Date.parse(iso) / 1000, nanoseconds: 0 });
const contrato = (o: Record<string, unknown>) => ({
  id: "c1", organizationId: "org-falsa", trabajadorId: "t1", trabajadorNombre: "Persona Ficticia",
  trabajadorRut: "11.111.111-1", cargo: "Maestro", tipoContrato: "indefinido", sueldoBase: 600000,
  fechaInicio: ts("2026-01-01T12:00:00Z"), firmado: true, codigoPrevired: "", estadoContrato: "vigente", ...o,
});

let host: HTMLDivElement;
let root: Root;

async function montar() {
  await act(async () => { root.render(<TabContratos trabajadorId="t1" />); });
  for (let i = 0; i < 20 && !document.querySelector("table"); i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  }
}
const boton = (t: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(t));

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  listContratos.mockReset();
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("TabContratos: anexo y carta de aviso montados", () => {
  it("el botón Anexo abre el modal con el contrato, cargo y sueldo vigentes", async () => {
    listContratos.mockResolvedValue([contrato({})]);
    await montar();
    expect(document.querySelector('[data-testid="anexo"]')).toBeNull();
    await act(async () => { boton("Anexo")!.click(); });
    expect(document.querySelector('[data-testid="anexo"]')?.textContent).toBe("t1|c1|Persona Ficticia|Maestro|600000");
  });

  it("el botón de carta de aviso abre el modal con el sueldo del contrato vigente", async () => {
    listContratos.mockResolvedValue([contrato({})]);
    await montar();
    await act(async () => { boton("Carta de aviso")!.click(); });
    expect(document.querySelector('[data-testid="carta"]')?.textContent).toBe("t1|Persona Ficticia|600000");
  });

  it("un contrato en borrador, terminado o finiquitado no ofrece anexo ni carta", async () => {
    listContratos.mockResolvedValue([
      contrato({ id: "b", estadoContrato: "borrador" }),
      contrato({ id: "t", estadoContrato: "terminado" }),
      contrato({ id: "f", estadoContrato: "finiquitado" }),
    ]);
    await montar();
    expect(boton("Anexo")).toBeUndefined();
    expect(boton("Carta de aviso")).toBeUndefined();
  });
});
