import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const nav = vi.hoisted(() => ({ params: {} as Record<string, string>, pathname: "/" }));
vi.mock("next/navigation", () => ({
  useParams: () => nav.params,
  usePathname: () => nav.pathname,
}));

import { ProjectContext } from "@/contexts/ProjectContext";
import { useProyectoActivo, type ProyectoActivo } from "../useProyectoActivo";

type Resultado = ReturnType<typeof useProyectoActivo>;

/** Renderiza el hook dentro del contexto y devuelve lo que entregó. */
function usar(activo: ProyectoActivo | null): Resultado {
  const valor = { activeProject: activo, syncProjectCache: vi.fn(), switchGlobalProject: vi.fn() };
  let salida: Resultado | undefined;
  function Sonda() {
    salida = useProyectoActivo();
    return null;
  }
  renderToStaticMarkup(
    <ProjectContext.Provider value={valor}>
      <Sonda />
    </ProjectContext.Provider>,
  );
  return salida as Resultado;
}

describe("useProyectoActivo — la URL manda en /proyectos/[id]", () => {
  beforeEach(() => {
    nav.params = {};
    nav.pathname = "/";
  });

  it("si el contexto apunta a OTRA obra, proyectoId es el de la URL y proyecto es null (cargando)", () => {
    nav.params = { id: "B" };
    nav.pathname = "/dashboard/proyectos/B/presupuesto";
    const r = usar({ id: "A", nombre: "Obra A" } as ProyectoActivo);
    expect(r.proyectoId).toBe("B");
    expect(r.proyecto).toBeNull();
  });

  it("si coinciden, entrega el proyecto del contexto", () => {
    nav.params = { id: "A" };
    nav.pathname = "/dashboard/proyectos/A/permisos";
    const r = usar({ id: "A", nombre: "Obra A" } as ProyectoActivo);
    expect(r.proyectoId).toBe("A");
    expect(r.proyecto?.nombre).toBe("Obra A");
  });

  it("en rutas que no son de proyecto, un [id] ajeno NO pisa al proyecto activo", () => {
    nav.params = { id: "trabajador-123" };
    nav.pathname = "/dashboard/rrhh/trabajadores/trabajador-123";
    const r = usar({ id: "A", nombre: "Obra A" } as ProyectoActivo);
    expect(r.proyectoId).toBe("A");
  });
});
