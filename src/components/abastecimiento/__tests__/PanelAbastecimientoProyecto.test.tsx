import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ sesion: { organizationId: "org1" } }) }));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ puedeIrA: () => true }) }));
vi.mock("@/lib/repositories/abastecimientoRepository", () => ({ getOrdenesCompra: vi.fn() }));
vi.mock("@/lib/repositories/solicitudesRepository", () => ({ getSolicitudes: vi.fn() }));
vi.mock("@/lib/repositories/cubicacionRepo", () => ({ obtenerCubicacionesProyecto: vi.fn() }));

import PanelAbastecimientoProyecto from "../PanelAbastecimientoProyecto";

describe("Compras de la obra", () => {
  it("muestra el estado de las compras y no un panel de insumos que nadie calcula", () => {
    const html = renderToStaticMarkup(<PanelAbastecimientoProyecto proyectoId="p1" />);
    expect(html).toContain("Estado de Compras");
    expect(html).not.toContain("Requerimientos cubicados");
  });
});
