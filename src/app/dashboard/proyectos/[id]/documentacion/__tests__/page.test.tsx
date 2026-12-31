import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "p1" }) }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ sesion: { organizationId: "org-1", rolAplicacion: "ADMIN" } }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/services/cdeService", () => ({
  cdeService: {
    subscribeToDocuments: vi.fn(() => () => {}),
    uploadDocument: vi.fn(),
    updateDocumentStatus: vi.fn(),
    deleteDocument: vi.fn(),
  },
}));

import DocumentacionPage from "../page";
import { CARPETAS_CDE } from "@/lib/domain/documentos/carpetasCDE";

describe("Documentación del proyecto", () => {
  const html = renderToStaticMarkup(<DocumentacionPage />);

  it("muestra el título y ya no es la pantalla de «aún no disponible»", () => {
    expect(html).toContain("Documentación del proyecto");
    expect(html).not.toContain("Aún no disponible");
  });

  it("ofrece todas las carpetas como pestañas, con la primera activa", () => {
    for (const c of CARPETAS_CDE) expect(html).toContain(c.nombre);
    expect(html).toContain('role="tablist"');
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });

  it("el botón de subir nombra la carpeta activa y hay un selector de archivos accesible", () => {
    expect(html).toContain("Subir a «Planos»");
    expect(html).toContain('aria-label="Elegir archivos para subir"');
  });

  it("antes de llegar los datos muestra el estado de carga, no una lista inventada", () => {
    expect(html).toContain("Cargando documentos");
    expect(html).not.toContain("Carpeta vacía");
  });
});
