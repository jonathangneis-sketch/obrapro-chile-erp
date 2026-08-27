/**
 * src/lib/theme.ts — Design System central de OBRA PRO
 *
 * UN SOLO ARCHIVO controla los tokens de diseño de toda la aplicación.
 * Cambiar `colors.primary` aquí lo propaga a cada componente.
 *
 * Lo que de este archivo está VIVO: `colors` (295 usos), `theme` (84),
 * `spacing` (25), `glass` (13), `typography`. Eso es el design system real.
 *
 * Lo que está MUERTO (secciones 6 y 7, verificado 07-ago-2026): el sistema de
 * roles/permisos y el registro `NAV_MODULES`. Solo los consume
 * `components/layouts/AppLayout.tsx`, que no usa ningún archivo de la app.
 * Ver el detalle en la cabecera de cada sección.
 *
 * ⚠ Ojo con el import: coexisten `src/lib/theme.ts` (este archivo) y el
 * directorio `src/lib/theme/`. El specifier `@/lib/theme` resuelve a ESTE
 * archivo, no al directorio — ver la nota en `src/contexts/ThemeContext.tsx`.
 */

// ─── 1. Colores ───────────────────────────────────────────────────────────────
export const colors = {
  // Marca (Naranja Construcción)
  primary:        "#FF6B00",
  primaryHover:   "#E05E00",
  primaryMuted:   "rgba(255, 107, 0, 0.12)",
  primaryBorder:  "rgba(255, 107, 0, 0.25)",

  // Fondos
  background:     "#0A0A0A",   // Fondo base de la app (dark)
  backgroundCard: "#0D0D0D",   // Fondos de secciones
  surface:        "#18181B",   // Superficies elevadas (inputs, cards, etc.)
  surfaceHover:   "#27272A",   // Hover sobre superficies

  // Bordes
  border:         "#3F3F46",
  borderSubtle:   "rgba(255, 255, 255, 0.06)",

  // Texto
  text:           "#FFFFFF",
  textMuted:      "#A1A1AA",
  textFaint:      "#71717A",

  // Estados semánticos
  success:        "#22C55E",
  successMuted:   "rgba(34, 197, 94, 0.12)",
  error:          "#EF4444",
  errorMuted:     "rgba(239, 68, 68, 0.12)",
  warning:        "#F59E0B",
  warningMuted:   "rgba(245, 158, 11, 0.12)",
  info:           "#3B82F6",
  infoMuted:      "rgba(59, 130, 246, 0.12)",
} as const;

// ─── 2. Glassmorphism ─────────────────────────────────────────────────────────
export const glass = {
  desktop: {
    bg:     "rgba(0, 0, 0, 0.35)",
    blur:   "blur(24px)",
    border: "rgba(255, 255, 255, 0.15)",
    shadow: "0 30px 100px rgba(0, 0, 0, 0.65)",
  },
  mobile: {
    bg:     "rgba(0, 0, 0, 0.60)",
    blur:   "blur(12px)",
    border: "rgba(255, 255, 255, 0.05)",
    shadow: "none",
  },
} as const;

// ─── 3. Tipografía ────────────────────────────────────────────────────────────
export const typography = {
  fontSans:    "var(--font-inter), system-ui, sans-serif",
  fontMono:    "var(--font-jetbrains), monospace",
  fontDisplay: "var(--font-sora), system-ui, sans-serif",

  sizes: {
    xs:    "11px",
    sm:    "13px",
    base:  "15px",
    lg:    "18px",
    xl:    "22px",
    "2xl": "26px",
    "3xl": "32px",
    "4xl": "40px",
    "5xl": "48px",
  },
} as const;

// ─── 4. Espaciado / Layout ────────────────────────────────────────────────────
export const spacing = {
  sidebarWidth:     240,  // px — sidebar expandido
  sidebarCollapsed:  68,  // px — sidebar colapsado
  topbarHeight:      64,  // px
} as const;

// ─── 5. Breakpoints ───────────────────────────────────────────────────────────
export const breakpoints = {
  mobile:  768,   // < 768px  → phone
  tablet:  1280,  // 768–1279 → tablet/notebook
  desktop: 1280,  // ≥ 1280px → workstation
} as const;

// ─── 6. Roles y Permisos ──────────────────────────────────────────────────────
//
// ⚠ CÓDIGO MUERTO — NO USAR. VERIFICADO 07-ago-2026.
//
// `UserRole`, `Permission`, `ROLE_PERMISSIONS` y `hasPermission()` no tienen
// ningún consumidor en la aplicación: su único uso está en
// `components/layouts/AppLayout.tsx`, y ese layout no lo importa ningún
// archivo (el dashboard se arma con `kernel/Sidebar.tsx` sobre
// `DashboardShell`). El comentario que había aquí decía "Agregar un nuevo rol
// aquí basta; AppLayout lo gestiona automáticamente" — falso: agregar un rol
// aquí no tiene ningún efecto visible en la app.
//
// El RBAC REAL y vigente vive en `src/lib/domain/rbac/permissions.ts`
// (mapa PERMISSIONS + `usePermissions().canAccess()`), y además se aplica
// server-side en `firestore.rules` vía el claim `rolAplicacion`.
//
// Se conserva temporalmente para no romper `AppLayout.tsx` mientras se decide
// si ese componente se elimina. No agregar usos nuevos.
export type UserRole =
  | "admin"
  | "supervisor"
  | "inspector"
  | "oficina_tecnica"
  | "cliente"
  | "invitado";

export type Permission =
  | "view_dashboard"
  | "view_bim"       | "edit_bim"
  | "view_presupuestos" | "edit_presupuestos"
  | "view_especialidades" | "edit_especialidades"
  | "view_informes"  | "export_informes"
  | "view_configuracion" | "edit_configuracion"
  | "manage_users";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    "view_dashboard",
    "view_bim", "edit_bim",
    "view_presupuestos", "edit_presupuestos",
    "view_especialidades", "edit_especialidades",
    "view_informes", "export_informes",
    "view_configuracion", "edit_configuracion",
    "manage_users",
  ],
  supervisor: [
    "view_dashboard",
    "view_bim",
    "view_presupuestos", "edit_presupuestos",
    "view_especialidades", "edit_especialidades",
    "view_informes", "export_informes",
    "view_configuracion",
  ],
  inspector: [
    "view_dashboard",
    "view_bim",
    "view_presupuestos",
    "view_especialidades",
    "view_informes",
  ],
  oficina_tecnica: [
    "view_dashboard",
    "view_bim", "edit_bim",
    "view_presupuestos", "edit_presupuestos",
    "view_especialidades", "edit_especialidades",
    "view_informes", "export_informes",
  ],
  cliente: [
    "view_dashboard",
    "view_informes",
  ],
  invitado: [
    "view_dashboard",
  ],
};

/** Comprueba si un rol tiene un permiso dado */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

// ─── 7. Módulos de Navegación ─────────────────────────────────────────────────
//
// ⚠ CÓDIGO MUERTO Y COMENTARIO FALSO CORREGIDO — VERIFICADO 07-ago-2026.
//
// Este bloque decía ser la "fuente de verdad única" de la navegación y
// afirmaba: "Agregar un módulo aquí lo registra en Sidebar y AppLayout
// automáticamente". Las dos afirmaciones eran FALSAS y peligrosas: quien
// agregara un módulo siguiendo esa instrucción no lo vería aparecer en ningún
// lado, y sin ningún error que se lo advirtiera.
//
// La navegación REAL se declara en `src/components/kernel/Sidebar.tsx`:
//   - `MAIN_NAV`        → menú global
//   - `PROJECT_GROUPS`  → menú dentro de un proyecto
//
// `NAV_MODULES` (47 entradas) solo lo consume `components/layouts/AppLayout.tsx`,
// que a su vez no lo usa ningún archivo de la aplicación.
//
// PARA AGREGAR UN MÓDULO AL MENÚ: editar `MAIN_NAV` o `PROJECT_GROUPS` en
// `src/components/kernel/Sidebar.tsx`. No aquí.
import {
  LayoutDashboard,
  Box,
  DollarSign,
  Wrench,
  FileText,
  Settings,
  Users,
  FileSignature,
  CalendarOff,
  Calculator,
  ShieldCheck,
  FileX,
  Clock,
  UsersRound,
  Briefcase,
  GraduationCap,
  Target,
  ShoppingCart,
  Tractor,
  Users2,
  Scale,
  Bot,
  CreditCard,
  Building2,
  PieChart,
  LineChart,
  Wallet,
  Package,
  ShieldAlert,
  MapPin,
  FileSpreadsheet,
  HeadphonesIcon,
  Gavel,
  Shield,
  Library,
  BarChart4,
  Link as LinkIcon,
  Headphones,
  // Agregados 07-ago-2026: NAV_MODULES pasó a usarlos al reemplazar los
  // `icon: Target` repetidos, pero no se habían importado — el typecheck
  // fallaba con "Cannot find name" en 6 iconos.
  FolderKanban,
  ScrollText,
  Boxes,
  Landmark,
  BarChart3,
  Sparkles
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavModule {
  id:          string;
  label:       string;
  description: string;
  href:        string;
  icon:        LucideIcon;
  permission:  Permission;
  badge?:      string;
  badgeColor?: string;
  group?:      string;
}

export const NAV_MODULES: NavModule[] = [
  // --- Centro de Operaciones ---
  {
    id: "proyectos",
    label: "Portafolio de Proyectos",
    description: "Obras en curso, presupuestos y control",
    href: "/dashboard/proyectos",
    icon: FolderKanban,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "CORE",
    badgeColor: "emerald",
  },
  {
    id: "licitacion",
    label: "Licitaciones y Estudios",
    description: "Buscador MercadoPúblico y propuestas",
    href: "/dashboard/licitaciones-estudios",
    icon: ScrollText,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "PRO",
    badgeColor: "blue",
  },
  {
    id: "apus",
    label: "Bases de Datos APU",
    description: "Compositor y análisis de precios unitarios",
    href: "/dashboard/apus",
    icon: Boxes,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "CORE",
    badgeColor: "emerald",
  },
  {
    id: "rrhh",
    label: "Capital Humano",
    description: "Personal, remuneraciones y terreno",
    href: "/dashboard/rrhh",
    icon: Users,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "CORE",
    badgeColor: "emerald",
  },
  {
    id: "finanzas",
    label: "Finanzas y Tesorería",
    description: "Facturación, flujo de caja y pagos",
    href: "/dashboard/finanzas",
    icon: Landmark,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "PRO",
    badgeColor: "blue",
  },
  {
    id: "legal",
    label: "Legal y Permisos DOM",
    description: "Contratos, ITO y permisos municipales",
    href: "/dashboard/legal",
    icon: Scale,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "PRO",
    badgeColor: "blue",
  },
  {
    id: "reportes",
    label: "Reportes y BI",
    description: "Dashboard ejecutivo y KPIs de obra",
    href: "/dashboard/reportes",
    icon: BarChart3,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "CORE",
    badgeColor: "emerald",
  },
  {
    id: "ia",
    label: "Asistente IA y Biblioteca",
    description: "Biblioteca, BI y Asistente IA",
    href: "/dashboard/ia",
    icon: Sparkles,
    permission: "view_dashboard",
    group: "Centro de Operaciones",
    badge: "CORE",
    badgeColor: "emerald",
  },
  {
    id: "configuracion",
    label: "Ajustes y Sistema",
    description: "Usuarios, parámetros y APIs",
    href: "/dashboard/configuracion",
    icon: Settings,
    permission: "view_configuracion",
    group: "Centro de Operaciones",
  },

  // --- 01 Ciclo del Colaborador ---
  {
    id: "rrhh-trabajadores",
    label: "Trabajadores",
    description: "Ficha personal, ausentismos, amonestaciones",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    permission: "view_dashboard", // Usando permisos generales temporalmente
    group: "Ciclo del Colaborador",
  },
  {
    id: "rrhh-contratos",
    label: "Contratos",
    description: "Generación automática, anexos, firmas",
    href: "/dashboard/rrhh/contratos",
    icon: FileSignature,
    permission: "view_dashboard",
    group: "Ciclo del Colaborador",
  },
  {
    id: "rrhh-vacaciones",
    label: "Vacaciones",
    description: "Solicitudes y días progresivos",
    href: "/dashboard/rrhh/vacaciones",
    icon: CalendarOff,
    permission: "view_dashboard",
    group: "Ciclo del Colaborador",
  },

  // --- 02 Remuneraciones y Cumplimiento ---
  {
    id: "rrhh-liquidaciones",
    label: "Liquidaciones",
    description: "Cálculo de haberes y descuentos",
    href: "/dashboard/rrhh/liquidaciones",
    icon: Calculator,
    permission: "view_dashboard",
    group: "Remuneraciones y Cumplimiento",
  },
  {
    id: "rrhh-previred",
    label: "Previred y Mutual",
    description: "Leyes sociales y pago de cotizaciones",
    href: "/dashboard/rrhh/previred-mutual",
    icon: ShieldCheck,
    permission: "view_dashboard",
    group: "Remuneraciones y Cumplimiento",
  },
  {
    id: "rrhh-finiquitos",
    label: "Finiquitos",
    description: "Cálculo por causal e indemnizaciones",
    href: "/dashboard/rrhh/finiquitos",
    icon: FileX,
    permission: "view_dashboard",
    group: "Remuneraciones y Cumplimiento",
  },

  // --- 03 Terreno y Obra ---
  {
    id: "rrhh-reloj",
    label: "Reloj Control",
    description: "Control QR, geocerca, marcaje masivo",
    href: "/dashboard/rrhh/reloj-control",
    icon: Clock,
    permission: "view_dashboard",
    badge: "NUEVO",
    badgeColor: colors.primary,
    group: "Terreno y Obra",
  },
  {
    id: "rrhh-subcontratos",
    label: "Subcontratistas",
    description: "Auditoría de F30-1 y Previred",
    href: "/dashboard/rrhh/subcontratistas",
    icon: UsersRound,
    permission: "view_dashboard",
    badge: "NUEVO",
    badgeColor: colors.primary,
    group: "Terreno y Obra",
  },
  {
    id: "rrhh-tratos",
    label: "Tratos y Producción",
    description: "Gestión de anexos por obra",
    href: "/dashboard/rrhh/tratos",
    icon: Briefcase,
    permission: "view_dashboard",
    badge: "NUEVO",
    badgeColor: colors.primary,
    group: "Terreno y Obra",
  },

  // --- 04 Desarrollo y Talento ---
  {
    id: "rrhh-sence",
    label: "SENCE",
    description: "Capacitaciones y franquicia tributaria",
    href: "/dashboard/rrhh/sence",
    icon: GraduationCap,
    permission: "view_dashboard",
    group: "Desarrollo y Talento",
  },
  // --- FINANZAS ---
  { id: "fin-fact", label: "Facturación", description: "Facturación electrónica", href: "/dashboard/finanzas/facturacion", icon: FileText, permission: "view_dashboard", group: "Ingresos y Cobranza" },
  { id: "fin-cxc", label: "Cuentas por Cobrar", description: "Cobranza y EEPP", href: "/dashboard/finanzas/cxc", icon: DollarSign, permission: "view_dashboard", group: "Ingresos y Cobranza" },
  { id: "fin-cxp", label: "Cuentas por Pagar", description: "Pago a proveedores", href: "/dashboard/finanzas/cxp", icon: CreditCard, permission: "view_dashboard", group: "Egresos y Obligaciones" },
  { id: "fin-trib", label: "Tributario / F29", description: "Impuestos e IVA", href: "/dashboard/finanzas/tributario", icon: Building2, permission: "view_dashboard", group: "Egresos y Obligaciones" },
  { id: "fin-pres", label: "Presupuestos", description: "Control presupuestario", href: "/dashboard/finanzas/presupuestos", icon: PieChart, permission: "view_dashboard", group: "Planificación Financiera" },
  { id: "fin-flujo", label: "Flujo de Caja", description: "Proyecciones", href: "/dashboard/finanzas/flujo-caja", icon: LineChart, permission: "view_dashboard", group: "Planificación Financiera" },
  { id: "fin-tes", label: "Tesorería", description: "Conciliación bancaria", href: "/dashboard/finanzas/tesoreria", icon: Wallet, permission: "view_dashboard", group: "Tesorería" },

  // --- ABASTECIMIENTO ---
  { id: "abast-oc", label: "Órdenes de Compra", description: "Emisión de OC", href: "/dashboard/abastecimiento/ordenes-compra", icon: ShoppingCart, permission: "view_dashboard", group: "Gestión de Compras" },
  { id: "abast-prov", label: "Proveedores", description: "Cuentas corrientes", href: "/dashboard/abastecimiento/proveedores", icon: Users, permission: "view_dashboard", group: "Red de Proveedores" },
  { id: "abast-bod", label: "Bodega y Recepción", description: "Guías y despachos", href: "/dashboard/abastecimiento/bodega-central", icon: Package, permission: "view_dashboard", group: "Control de Inventario" },

  // --- EMPRESA ---
  { id: "emp-est", label: "Estrategia y Metas", description: "OKRs y KPIs", href: "/dashboard/empresa/estrategia", icon: Target, permission: "view_dashboard", group: "Visión y Objetivos" },
  { id: "emp-dir", label: "Directorio y Actas", description: "Gestión directiva", href: "/dashboard/empresa/directorio", icon: FileSignature, permission: "view_dashboard", group: "Gobierno Corporativo" },
  { id: "emp-aud", label: "Auditoría Interna", description: "Normativas", href: "/dashboard/empresa/auditoria", icon: ShieldAlert, permission: "view_dashboard", group: "Control y Auditoría" },

  // --- ACTIVOS ---
  { id: "act-inv", label: "Inventario", description: "Maquinaria", href: "/dashboard/activos/inventario", icon: Tractor, permission: "view_dashboard", group: "Registro de Activos" },
  { id: "act-man", label: "Mantenimiento", description: "Reparaciones", href: "/dashboard/activos/mantenciones", icon: Wrench, permission: "view_dashboard", group: "Mantenciones" },
  { id: "act-tra", label: "Traslados", description: "Ubicaciones", href: "/dashboard/activos/traslados", icon: MapPin, permission: "view_dashboard", group: "Ubicación en Obra" },

  // --- CRM ---
  { id: "crm-cli", label: "Clientes", description: "Prospectos", href: "/dashboard/crm/clientes", icon: Users2, permission: "view_dashboard", group: "Gestión Comercial" },
  { id: "crm-pro", label: "Cotizaciones", description: "Propuestas", href: "/dashboard/crm/propuestas", icon: FileSpreadsheet, permission: "view_dashboard", group: "Cotizaciones" },
  { id: "crm-pos", label: "Postventa", description: "Tickets", href: "/dashboard/crm/postventa", icon: Headphones, permission: "view_dashboard", group: "Servicio al Cliente" },

  // --- LEGAL ---
  { id: "leg-con", label: "Contratos", description: "Corporativos", href: "/dashboard/legal/contratos", icon: Scale, permission: "view_dashboard", group: "Área Contractual" },
  { id: "leg-jui", label: "Juicios", description: "Causas y demandas", href: "/dashboard/legal/juicios", icon: Gavel, permission: "view_dashboard", group: "Litigios" },
  { id: "leg-gar", label: "Pólizas", description: "Garantías", href: "/dashboard/legal/garantias", icon: Shield, permission: "view_dashboard", group: "Pólizas" },

  // --- IA ---
  { id: "ia-bib", label: "Biblioteca", description: "Documentos", href: "/dashboard/biblioteca", icon: Library, permission: "view_dashboard", group: "Gestión Documental" },
  { id: "ia-bi", label: "Reportes BI", description: "Rentabilidad", href: "/dashboard/reportes/dashboard", icon: BarChart4, permission: "view_dashboard", group: "Business Intelligence" },
  { id: "ia-chat", label: "Asistente", description: "Consultas", href: "/dashboard/ia/chat", icon: Bot, permission: "view_dashboard", group: "Inteligencia Artificial" },

  // --- CONFIG ---
  { id: "conf-usu", label: "Gestión de Equipo", description: "Miembros y roles", href: "/dashboard/configuracion/equipo", icon: Users, permission: "view_dashboard", group: "Control de Accesos" },
  { id: "conf-par", label: "Parametrización", description: "Ajustes", href: "/dashboard/configuracion/parametros", icon: Settings, permission: "view_dashboard", group: "Parámetros Generales" },
  { id: "conf-int", label: "Integraciones", description: "Conexiones", href: "/dashboard/configuracion/integraciones", icon: LinkIcon, permission: "view_dashboard", group: "Servicios Externos" },
];


// ─── Export principal ─────────────────────────────────────────────────────────
export const theme = { colors, glass, typography, spacing, breakpoints } as const;
export default theme;
