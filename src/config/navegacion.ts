/**
 * ObraPro — NAVEGACIÓN DEL PANEL: fuente única.
 *
 * La leen el menú lateral (`Sidebar`), la barra inferior móvil y el buscador
 * (`CommandCenter`). Antes cada uno tenía su propia lista escrita a mano, con
 * nombres distintos ("Portafolio de Proyectos" / "Obras") y permisos que no
 * coincidían, así que el buscador llevaba a pantallas de las que el
 * `RouteGuard` expulsaba al usuario.
 *
 * Reglas del menú (decisión de diseño, rediseño oct-2026):
 *  · Lista plana con rótulos de sección pequeños, sin acordeones.
 *  · Sin colores por sección ni etiquetas CORE/PRO: el único acento es la
 *    barra de 2 px del ítem activo, que dibuja el componente.
 *  · Lo que el ROL no puede ver se oculta (`permiso` → `canAccess`).
 *  · Lo que el PLAN no incluye se muestra con un candado discreto y lleva a
 *    `/dashboard/billing` (`moduloPlan` → `planIncluyeModulo`).
 *
 * No hay lógica de permisos ni de planes acá: solo se declara QUÉ regla
 * aplica a cada ítem. Las reglas viven en `lib/domain/rbac/permissions.ts` y
 * `lib/domain/billing/moduloAcceso.ts`.
 */

import type { ElementType } from "react";
import {
  Bot,
  Briefcase,
  Building2,
  Calculator,
  CreditCard,
  FileText,
  Gavel,
  HardHat,
  House,
  Landmark,
  ChartColumn,
  Package,
  Settings,
  ShoppingCart,
  Tractor,
  User,
  Users,
  Zap,
} from "lucide-react";
import {
  planIncluyeModulo,
  type ModuloPlan,
} from "@/lib/domain/billing/moduloAcceso";
import paquete from "../../package.json";

/** Versión publicada, tal cual está en `package.json`. */
export const VERSION_APP: string = paquete.version;

/** Destino al que lleva un ítem bloqueado por el plan. */
export const HREF_PLANES = "/dashboard/billing";

export type SeccionNav = "comercial" | "obras" | "administracion";

export interface SeccionNavegacion {
  id: SeccionNav;
  nombre: string;
}

export const SECCIONES: readonly SeccionNavegacion[] = [
  { id: "comercial", nombre: "Comercial" },
  { id: "obras", nombre: "Obras" },
  { id: "administracion", nombre: "Administración" },
];

export interface ItemNavegacion {
  id: string;
  nombre: string;
  /** Una línea para el buscador. */
  descripcion: string;
  href: string;
  icon: ElementType;
  /** `null` = ítem suelto (Inicio, Configuración), sin rótulo de sección. */
  seccion: SeccionNav | null;
  /** Clave de `PERMISSIONS`. Sin clave = abierto a cualquier miembro. */
  permiso?: string;
  /** Módulo del plan que habilita el ítem (`planIncluyeModulo`). */
  moduloPlan?: ModuloPlan;
  /**
   * Prefijos de ruta que marcan el ítem como activo (coincidencia por
   * segmento: `/dashboard/apu` no marca `/dashboard/apus`, se lista aparte).
   */
  matchPrefix: readonly string[];
  /** Solo `pathname === href` (Inicio: todo cuelga de /dashboard). */
  exacto?: boolean;
}

export const ITEMS_NAVEGACION: readonly ItemNavegacion[] = [
  {
    id: "inicio",
    nombre: "Inicio",
    descripcion: "Centro de operaciones",
    href: "/dashboard",
    icon: House,
    seccion: null,
    matchPrefix: ["/dashboard"],
    exacto: true,
  },
  {
    id: "crm",
    nombre: "Clientes y negocios",
    descripcion: "Clientes, embudo comercial y propuestas",
    href: "/dashboard/crm",
    icon: Briefcase,
    seccion: "comercial",
    permiso: "crm",
    matchPrefix: ["/dashboard/crm"],
  },
  {
    id: "licitaciones",
    nombre: "Licitaciones y Estudios",
    descripcion: "Licitaciones y estudios",
    href: "/dashboard/licitaciones-estudios",
    icon: Gavel,
    seccion: "comercial",
    permiso: "licitaciones",
    matchPrefix: ["/dashboard/licitaciones-estudios", "/dashboard/licitacion"],
  },
  {
    id: "proyectos",
    nombre: "Portafolio de Proyectos",
    descripcion: "Portafolio de obras y estudios",
    href: "/dashboard/proyectos",
    icon: HardHat,
    seccion: "obras",
    permiso: "proyectos",
    matchPrefix: ["/dashboard/proyectos"],
  },
  {
    id: "apu",
    nombre: "Precios unitarios (APU)",
    descripcion: "Análisis de precios unitarios y catálogo de recursos",
    href: "/dashboard/apu",
    icon: Calculator,
    seccion: "obras",
    // El RouteGuard protege /apu con el módulo "proyectos" (ALIAS_MODULO_RUTA).
    permiso: "proyectos",
    matchPrefix: ["/dashboard/apu", "/dashboard/apus", "/dashboard/catalogo"],
  },
  {
    id: "activos",
    nombre: "Activos y Maquinaria",
    descripcion: "Maquinaria, inventario y mantenciones",
    href: "/dashboard/activos",
    icon: Tractor,
    seccion: "obras",
    permiso: "activos",
    moduloPlan: "activos",
    matchPrefix: ["/dashboard/activos"],
  },
  {
    id: "compras",
    nombre: "Centro de Abastecimiento",
    descripcion: "Compras: órdenes, proveedores y bodega",
    href: "/dashboard/abastecimiento",
    icon: ShoppingCart,
    seccion: "administracion",
    permiso: "abastecimiento",
    moduloPlan: "abastecimiento",
    matchPrefix: ["/dashboard/abastecimiento"],
  },
  {
    id: "personas",
    nombre: "Capital Humano",
    descripcion: "Personas, contratos, remuneraciones y Previred",
    href: "/dashboard/rrhh",
    icon: Users,
    seccion: "administracion",
    permiso: "rrhh",
    moduloPlan: "rrhh",
    matchPrefix: ["/dashboard/rrhh"],
  },
  {
    id: "finanzas",
    nombre: "Finanzas y Tesorería",
    descripcion: "Cuentas por pagar y cobrar, flujo de caja y tesorería",
    href: "/dashboard/finanzas",
    icon: Landmark,
    seccion: "administracion",
    permiso: "finanzas",
    moduloPlan: "finanzas",
    matchPrefix: ["/dashboard/finanzas"],
  },
  {
    id: "reportes",
    nombre: "Reportes y BI",
    descripcion: "Indicadores de proyectos, personas y finanzas",
    // /dashboard/reportes solo redirige a esta pantalla: se apunta directo.
    href: "/dashboard/reportes/dashboard",
    icon: ChartColumn,
    seccion: "administracion",
    permiso: "reportes",
    moduloPlan: "bi",
    matchPrefix: ["/dashboard/reportes"],
  },
];

/** Pie del menú, junto al menú de usuario. */
export const ITEM_CONFIGURACION: ItemNavegacion = {
  id: "configuracion",
  nombre: "Configuración",
  descripcion: "Equipo, roles, parámetros e integraciones",
  href: "/dashboard/configuracion",
  icon: Settings,
  seccion: null,
  permiso: "configuracion",
  matchPrefix: [
    "/dashboard/configuracion",
    "/dashboard/perfil",
    "/dashboard/empresa",
    "/dashboard/billing",
  ],
};

/** Los 11 ítems del menú, en orden de aparición. */
export const TODOS_LOS_ITEMS: readonly ItemNavegacion[] = [
  ...ITEMS_NAVEGACION,
  ITEM_CONFIGURACION,
];

// ── Menú de usuario ─────────────────────────────────────────────────────────

export interface EnlaceUsuario {
  id: string;
  nombre: string;
  href: string;
  icon: ElementType;
  permiso?: string;
}

export const ENLACES_USUARIO: readonly EnlaceUsuario[] = [
  { id: "perfil", nombre: "Mi cuenta", href: "/dashboard/perfil", icon: User },
  {
    id: "empresa",
    nombre: "Organización",
    href: "/dashboard/empresa",
    icon: Building2,
  },
  {
    id: "plan",
    nombre: "Suscripción y Pagos",
    href: HREF_PLANES,
    icon: CreditCard,
  },
];

// ── Atajos del buscador ─────────────────────────────────────────────────────
// Destinos útiles que no son un ítem del menú. Cada href tiene página real
// (lo verifica la prueba) y la misma regla de permiso/plan que el módulo.

export interface AtajoBusqueda {
  id: string;
  nombre: string;
  descripcion: string;
  href: string;
  icon: ElementType;
  grupo: string;
  permiso?: string;
  moduloPlan?: ModuloPlan;
}

export const ATAJOS_BUSQUEDA: readonly AtajoBusqueda[] = [
  {
    id: "asistente-ia",
    nombre: "Asistente IA Normativo",
    descripcion: "Consultas de normativa chilena",
    href: "/dashboard/ia",
    icon: Bot,
    grupo: "Módulos",
    permiso: "ia",
  },
  {
    id: "nueva-oc",
    nombre: "Crear orden de compra",
    descripcion: "Compras y bodega",
    href: "/dashboard/abastecimiento/ordenes-compra",
    icon: Zap,
    grupo: "Acciones rápidas",
    permiso: "abastecimiento",
    moduloPlan: "abastecimiento",
  },
  {
    id: "cxp",
    nombre: "Subir factura de compra",
    descripcion: "Cuentas por pagar",
    href: "/dashboard/finanzas/cxp",
    icon: FileText,
    grupo: "Acciones rápidas",
    permiso: "finanzas",
    moduloPlan: "finanzas",
  },
  {
    id: "asistencia",
    nombre: "Registrar asistencia",
    descripcion: "Personas y remuneraciones",
    href: "/dashboard/rrhh/asistencia",
    icon: Users,
    grupo: "Acciones rápidas",
    permiso: "rrhh",
    moduloPlan: "rrhh",
  },
  {
    id: "trabajadores",
    nombre: "Expediente de trabajadores",
    descripcion: "Directorio, contratos y documentos",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    grupo: "Personas",
    permiso: "rrhh",
    moduloPlan: "rrhh",
  },
  {
    id: "catalogo",
    nombre: "Catálogo de recursos",
    descripcion: "Materiales, mano de obra, equipos y subcontratos",
    href: "/dashboard/catalogo",
    icon: Package,
    grupo: "Maestros",
  },
];

/** Todos los destinos declarados en este archivo (para pruebas). */
export const TODOS_LOS_DESTINOS: readonly string[] = [
  ...TODOS_LOS_ITEMS.map((i) => i.href),
  ...ENLACES_USUARIO.map((e) => e.href),
  ...ATAJOS_BUSQUEDA.map((a) => a.href),
];

// ── Reglas de presentación ──────────────────────────────────────────────────

function coincideSegmento(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

/** ¿La ruta actual cae dentro de este ítem? */
export function esItemActivo(
  item: Pick<ItemNavegacion, "href" | "matchPrefix" | "exacto">,
  pathname: string | null | undefined,
): boolean {
  if (!pathname) return false;
  if (item.exacto) return pathname === item.href;
  return item.matchPrefix.some((p) => coincideSegmento(pathname, p));
}

/** El rol decide si el ítem existe para esta persona (se oculta si no). */
export function puedeVer(
  regla: { permiso?: string },
  canAccess: (modulo: string) => boolean,
): boolean {
  return !regla.permiso || canAccess(regla.permiso);
}

/**
 * ¿El plan de la organización deja sin habilitar este módulo? Mientras el plan
 * no se haya resuelto (`plan` indefinido) no se bloquea nada: un candado
 * falso durante la carga es peor que un candado que tarda un instante.
 */
export function bloqueadoPorPlan(
  regla: { moduloPlan?: ModuloPlan },
  plan: string | undefined,
): boolean {
  if (!regla.moduloPlan || plan === undefined) return false;
  return !planIncluyeModulo(plan, regla.moduloPlan);
}

/** A dónde lleva el ítem: su pantalla, o los planes si está bloqueado. */
export function destinoDe(
  regla: { href: string },
  bloqueado: boolean,
): string {
  return bloqueado ? HREF_PLANES : regla.href;
}

/** Ítems de un rótulo de sección, en orden. */
export function itemsDeSeccion(
  items: readonly ItemNavegacion[],
  seccion: SeccionNav,
): ItemNavegacion[] {
  return items.filter((i) => i.seccion === seccion);
}
