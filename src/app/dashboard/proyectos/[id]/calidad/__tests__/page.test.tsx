import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "p1" }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { uid: "u1" }, sesion: { organizationId: "org1" } }),
}));
vi.mock("@/lib/services/noConformidadesService", () => ({
  noConformidadesService: {
    suscribir: vi.fn(() => () => {}),
    crear: vi.fn(),
    cambiarEstado: vi.fn(),
    actualizarTratamiento: vi.fn(),
  },
}));

import CalidadPage from "../page";

describe("Calidad — No conformidades", () => {
  const html = renderToStaticMarkup(<CalidadPage />);

  it("es una pantalla real (no el aviso de módulo retirado) con su acción principal", () => {
    expect(html).toContain("No conformidades");
    expect(html).toContain("Registrar no conformidad");
    expect(html).not.toMatch(/no disponible/i);
  });

  it("muestra los indicadores y los filtros por estado, con «Sin cerrar» activo", () => {
    for (const t of ["Abiertas", "En revisión", "Vencidas", "Cerradas", "Sin cerrar", "Todas"]) expect(html).toContain(t);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });

  it("mientras carga no inventa registros", () => {
    expect(html).toContain("Cargando no conformidades");
    expect(html).not.toContain("NC-0");
  });
});
