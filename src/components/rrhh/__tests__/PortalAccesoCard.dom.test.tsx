// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
const auth = vi.hoisted(() => ({ user: { getIdToken: async () => "t" } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));

import PortalAccesoCard from "../PortalAccesoCard";
import type { Trabajador } from "@/types/rrhh";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("PortalAccesoCard", () => {
  it("muestra la dirección de acceso (no localhost por omisión) y la copia", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ accesos: [] }))));
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const caja = document.createElement("div");
    document.body.appendChild(caja);
    await act(async () => {
      createRoot(caja).render(
        <PortalAccesoCard trabajador={{ id: "t1", rut: "1-9", portalUid: "p1", estado: "activo" } as Trabajador} />,
      );
    });

    const direccion = [...caja.querySelectorAll("strong")].map((e) => e.textContent ?? "").find((t) => t.endsWith("/portal/login"));
    expect(direccion).toBeTruthy();
    expect(direccion).not.toContain("localhost");
    const boton = (texto: string) => [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes(texto));
    await act(async () => boton("Copiar")!.click());
    expect(writeText).toHaveBeenCalledWith(direccion);
  });
});
