// @vitest-environment jsdom
/** Quien el servidor rechaza no ve activos los botones de crear, editar ni archivar. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rol: "ADMIN", tenancy: "editor" }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    sesion: { uid: "u1", organizationId: "org1", rolAplicacion: m.rol, rolTenancy: m.tenancy },
    loading: false,
  }),
}));
const token = async () => "tok";
vi.mock("@/hooks/useAuthToken", () => ({ useAuthToken: () => token }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/catalogo", useRouter: () => ({}) }));

import CatalogoRecursosPage from "../page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let raiz: Root;

async function montar(rol: string, tenancy = "editor") {
  m.rol = rol;
  m.tenancy = tenancy;
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    json: async () => [
      { id: "r1", codigo: "MAT-001", descripcion: "Cemento", categoria: "MATERIAL", unidad: "saco", precioBase: 1, moneda: "CLP", activo: true },
    ],
  })));
  raiz = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { raiz.render(<CatalogoRecursosPage />); });
  const botones = [...document.querySelectorAll("button")];
  return [
    botones.find((b) => b.textContent?.includes("Nuevo recurso"))!,
    document.querySelector<HTMLButtonElement>('button[title="Editar Recurso"]')!,
    document.querySelector<HTMLButtonElement>('button[title="Archivar (Soft Delete)"]')!,
  ];
}

afterEach(() => { act(() => raiz.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); });

describe("catálogo de recursos según rol", () => {
  it.each(["ADMIN", "BODEGUERO", "PRESUPUESTADOR", "JEFE_TERRENO"])("%s puede crear, editar y archivar", async (rol) => {
    for (const boton of await montar(rol)) expect(boton.disabled).toBe(false);
  });

  it.each<[string, string?]>([["CONTADOR"], ["RRHH"], ["ITO"], ["ADMIN", "lector"]])("%s solo consulta", async (rol, tenancy) => {
    for (const boton of await montar(rol, tenancy)) expect(boton.disabled).toBe(true);
  });
});
