import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  ATAJOS_BUSQUEDA,
  ENLACES_USUARIO,
  HREF_PLANES,
  ITEM_CONFIGURACION,
  ITEMS_NAVEGACION,
  SECCIONES,
  TODOS_LOS_DESTINOS,
  TODOS_LOS_ITEMS,
  bloqueadoPorPlan,
  destinoDe,
  esItemActivo,
  puedeVer,
} from "@/config/navegacion";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { CARPETAS_FIJAS_PROYECTOS } from "@/lib/navegacion/volver";

const RAIZ_DASHBOARD = join(process.cwd(), "src", "app", "dashboard");

/** `/dashboard/a/b` → `<repo>/src/app/dashboard/a/b` */
function carpetaDe(ruta: string): string {
  return join(RAIZ_DASHBOARD, ...ruta.replace(/^\/dashboard\/?/, "").split("/").filter(Boolean));
}

describe("navegacion.ts — fuente única del menú", () => {
  it("son 11 ítems: Inicio, 9 módulos y Configuración", () => {
    expect(TODOS_LOS_ITEMS).toHaveLength(11);
    expect(ITEMS_NAVEGACION[0].id).toBe("inicio");
    expect(TODOS_LOS_ITEMS.at(-1)).toBe(ITEM_CONFIGURACION);
  });

  it("no repite hrefs ni ids", () => {
    expect(new Set(TODOS_LOS_DESTINOS).size).toBe(TODOS_LOS_DESTINOS.length);
    const ids = TODOS_LOS_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada href tiene una página real bajo src/app/dashboard", () => {
    for (const href of TODOS_LOS_DESTINOS) {
      expect(href.startsWith("/dashboard"), href).toBe(true);
      expect(existsSync(join(carpetaDe(href), "page.tsx")), `${href} sin page.tsx`).toBe(true);
    }
  });

  it("cada prefijo de coincidencia apunta a una carpeta que existe", () => {
    for (const item of TODOS_LOS_ITEMS) {
      for (const prefijo of item.matchPrefix) {
        expect(existsSync(carpetaDe(prefijo)), `${item.id}: ${prefijo}`).toBe(true);
      }
    }
  });

  it("los permisos declarados existen en PERMISSIONS", () => {
    const reglas = [...TODOS_LOS_ITEMS, ...ENLACES_USUARIO, ...ATAJOS_BUSQUEDA];
    for (const r of reglas) {
      if (r.permiso) expect(PERMISSIONS[r.permiso], r.permiso).toBeDefined();
    }
  });

  it("los ítems solo tienen secciones declaradas", () => {
    const secciones = new Set<string>(SECCIONES.map((s) => s.id));
    for (const item of TODOS_LOS_ITEMS) {
      if (item.seccion !== null) expect(secciones.has(item.seccion), item.id).toBe(true);
    }
  });

  it("ningún ítem lleva badge, acento ni color", () => {
    const permitidas = new Set([
      "id", "nombre", "descripcion", "href", "icon", "seccion",
      "permiso", "moduloPlan", "matchPrefix", "exacto",
    ]);
    for (const item of TODOS_LOS_ITEMS) {
      for (const clave of Object.keys(item)) {
        expect(permitidas.has(clave), `${item.id}.${clave}`).toBe(true);
      }
      expect(JSON.stringify({ ...item, icon: undefined })).not.toMatch(
        /badge|accent|acento|color|core|pro"|beta|nuevo/i,
      );
    }
  });
});

describe("navegacion.ts — reglas de presentación", () => {
  const por = (id: string) => TODOS_LOS_ITEMS.find((i) => i.id === id)!;

  it("Inicio solo está activo en /dashboard exacto", () => {
    expect(esItemActivo(por("inicio"), "/dashboard")).toBe(true);
    expect(esItemActivo(por("inicio"), "/dashboard/crm")).toBe(false);
  });

  it("marca activo el módulo en cualquier subruta (reportes, proyectos, apu)", () => {
    expect(esItemActivo(por("reportes"), "/dashboard/reportes/dashboard")).toBe(true);
    expect(esItemActivo(por("reportes"), "/dashboard/reportes/otro/anidado")).toBe(true);
    expect(esItemActivo(por("proyectos"), "/dashboard/proyectos/abc123/resumen")).toBe(true);
    expect(esItemActivo(por("apu"), "/dashboard/apus/xyz")).toBe(true);
    expect(esItemActivo(por("apu"), "/dashboard/catalogo")).toBe(true);
  });

  it("coincide por segmento: un prefijo no marca una carpeta que solo empieza igual", () => {
    expect(esItemActivo(por("proyectos"), "/dashboard/proyectos-falsos")).toBe(false);
    expect(esItemActivo(por("licitaciones"), "/dashboard/licitaciones-estudios")).toBe(true);
    expect(esItemActivo(por("crm"), "/dashboard/crmx")).toBe(false);
  });

  it("las carpetas fijas de proyectos siguen colgando de Proyectos", () => {
    for (const carpeta of CARPETAS_FIJAS_PROYECTOS) {
      expect(esItemActivo(por("proyectos"), `/dashboard/proyectos/${carpeta}`)).toBe(true);
    }
  });

  it("el rol oculta: sin permiso no se ve; sin regla siempre se ve", () => {
    const soloRrhh = (m: string) => PERMISSIONS[m]?.includes("RRHH") ?? false;
    expect(puedeVer(por("personas"), soloRrhh)).toBe(true);
    expect(puedeVer(por("finanzas"), soloRrhh)).toBe(false);
    expect(puedeVer(por("inicio"), () => false)).toBe(true);
  });

  it("el plan bloquea con candado y lleva a billing; Pro lo desbloquea", () => {
    const finanzas = por("finanzas");
    expect(bloqueadoPorPlan(finanzas, "free")).toBe(true);
    expect(bloqueadoPorPlan(finanzas, "estudio")).toBe(true);
    expect(bloqueadoPorPlan(finanzas, "pro")).toBe(false);
    expect(destinoDe(finanzas, true)).toBe(HREF_PLANES);
    expect(destinoDe(finanzas, false)).toBe(finanzas.href);
  });

  it("sin plan resuelto no se dibuja ningún candado", () => {
    expect(bloqueadoPorPlan(por("finanzas"), undefined)).toBe(false);
  });

  it("los módulos sin moduloPlan nunca se bloquean por plan", () => {
    for (const id of ["inicio", "crm", "licitaciones", "proyectos", "apu", "configuracion"]) {
      expect(bloqueadoPorPlan(por(id), "free"), id).toBe(false);
    }
  });
});
