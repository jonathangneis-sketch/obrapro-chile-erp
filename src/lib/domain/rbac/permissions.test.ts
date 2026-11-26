import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALIAS_MODULO_RUTA,
  PERMISSIONS,
  moduloDeRuta,
} from "./permissions";

const DIR_DASHBOARD = join(process.cwd(), "src", "app", "dashboard");

/** Carpetas de primer nivel del panel que son rutas (no `(grupos)` ni `_privadas`). */
function modulosDelPanel(): string[] {
  return readdirSync(DIR_DASHBOARD).filter((nombre) => {
    if (nombre.startsWith("(") || nombre.startsWith("_") || nombre.startsWith("[")) return false;
    return statSync(join(DIR_DASHBOARD, nombre)).isDirectory();
  });
}

describe("moduloDeRuta", () => {
  it("no es ruta de módulo fuera de /dashboard/<algo>", () => {
    expect(moduloDeRuta("/dashboard")).toBeNull();
    expect(moduloDeRuta("/login")).toBeNull();
  });

  it("toma el segundo segmento como módulo", () => {
    expect(moduloDeRuta("/dashboard/rrhh/liquidaciones")).toBe("rrhh");
    expect(moduloDeRuta("/dashboard/finanzas")).toBe("finanzas");
  });

  it("traduce las carpetas cuyo nombre no es una clave de PERMISSIONS", () => {
    expect(moduloDeRuta("/dashboard/licitaciones-estudios")).toBe("licitaciones");
    expect(moduloDeRuta("/dashboard/apus/abc")).toBe("proyectos");
    expect(moduloDeRuta("/dashboard/reportes/dashboard")).toBe("reportes");
  });

  it("marca como públicos los módulos de la cuenta propia", () => {
    expect(moduloDeRuta("/dashboard/perfil")).toBe("publico");
  });

  it("reserva el gobierno corporativo de Empresa al módulo empresa", () => {
    expect(moduloDeRuta("/dashboard/empresa")).toBe("publico");
    expect(moduloDeRuta("/dashboard/empresa/perfil")).toBe("publico");
    expect(moduloDeRuta("/dashboard/empresa/auditoria")).toBe("empresa");
    expect(moduloDeRuta("/dashboard/empresa/directorio")).toBe("empresa");
    expect(moduloDeRuta("/dashboard/empresa/estrategia")).toBe("empresa");
    expect(PERMISSIONS.empresa).not.toContain("JEFE_TERRENO");
  });

  it("todo alias apunta a una clave existente de PERMISSIONS", () => {
    for (const destino of Object.values(ALIAS_MODULO_RUTA)) {
      expect(PERMISSIONS[destino], destino).toBeDefined();
    }
  });

  // Regresión: siete módulos del panel (Licitaciones y Estudios, Reportes,
  // APU, Presupuestos…) no tenían clave en PERMISSIONS y el RouteGuard
  // expulsaba a todo el mundo, SUPER_ADMIN incluido. Una carpeta nueva bajo
  // src/app/dashboard sin permiso asignado hace fallar este test.
  it("cada carpeta del panel resuelve a un módulo con permisos o pública", () => {
    const huerfanos = modulosDelPanel().filter((carpeta) => {
      const modulo = moduloDeRuta(`/dashboard/${carpeta}`);
      return modulo !== "publico" && (modulo === null || !PERMISSIONS[modulo]);
    });
    expect(huerfanos).toEqual([]);
  });

  it("SUPER_ADMIN y ADMIN entran a todos los módulos del panel", () => {
    for (const carpeta of modulosDelPanel()) {
      const modulo = moduloDeRuta(`/dashboard/${carpeta}`);
      if (modulo === null || modulo === "publico") continue;
      expect(PERMISSIONS[modulo], carpeta).toContain("SUPER_ADMIN");
      expect(PERMISSIONS[modulo], carpeta).toContain("ADMIN");
    }
  });
});
