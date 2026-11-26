/**
 * RouteGuard — la página no autorizada no debe montarse NUNCA, ni siquiera un
 * render antes de la redirección. Antes la decisión vivía en un estado que se
 * resolvía en un useEffect: la página alcanzaba a montar y disparar sus
 * consultas (permission-denied, y una excepción en Cumpleaños) antes de ser
 * expulsada. Auditoría de pantallas, 26-nov-2026.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const estado = {
  pathname: "/dashboard/rrhh/liquidaciones",
  loading: false,
  user: { uid: "u1" } as unknown,
  rol: "JEFE_TERRENO",
};

vi.mock("next/navigation", () => ({
  usePathname: () => estado.pathname,
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ loading: estado.loading, user: estado.user }),
}));
vi.mock("@/hooks/usePermissions", async () => {
  const { PERMISSIONS } = await vi.importActual<typeof import("@/lib/domain/rbac/permissions")>(
    "@/lib/domain/rbac/permissions",
  );
  return {
    usePermissions: () => ({
      canAccess: (m: string) => (PERMISSIONS[m] ?? []).includes(estado.rol as never),
    }),
  };
});

import { RouteGuard } from "@/components/kernel/RouteGuard";

const html = () =>
  renderToStaticMarkup(
    <RouteGuard>
      <p>contenido-protegido</p>
    </RouteGuard>,
  );

describe("RouteGuard", () => {
  beforeEach(() => {
    estado.pathname = "/dashboard/rrhh/liquidaciones";
    estado.loading = false;
    estado.user = { uid: "u1" };
    estado.rol = "JEFE_TERRENO";
  });

  it("no monta la página de un módulo vedado (ni en el primer render)", () => {
    expect(html()).not.toContain("contenido-protegido");
  });

  it("monta la página cuando el rol tiene el módulo", () => {
    estado.rol = "RRHH";
    expect(html()).toContain("contenido-protegido");
  });

  it("las rutas públicas y el inicio pasan para cualquier rol", () => {
    estado.pathname = "/dashboard";
    expect(html()).toContain("contenido-protegido");
    estado.pathname = "/dashboard/perfil";
    expect(html()).toContain("contenido-protegido");
  });

  it("gobierno corporativo de Empresa queda vedado al jefe de terreno", () => {
    estado.pathname = "/dashboard/empresa/directorio";
    expect(html()).not.toContain("contenido-protegido");
    estado.pathname = "/dashboard/empresa/perfil";
    expect(html()).toContain("contenido-protegido");
  });

  it("sin usuario resuelto deja decidir a DashboardShell (demo/login)", () => {
    estado.user = null;
    expect(html()).toContain("contenido-protegido");
    estado.user = { uid: "u1" };
    estado.loading = true;
    expect(html()).toContain("contenido-protegido");
  });
});
