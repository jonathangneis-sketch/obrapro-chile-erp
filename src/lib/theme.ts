/**
 * src/lib/theme.ts — Design System central de OBRA PRO
 *
 * UN SOLO ARCHIVO controla los tokens de diseño de toda la aplicación.
 * Cambiar `colors.primary` aquí lo propaga a cada componente.
 *
 * Compatible con:
 *   - Nuevo sistema de layouts (AuthLayout, AppLayout, GlassCard, PageBackground)
 *   - Sistema existente (DashboardShell, Sidebar legacy en /components/kernel/)
 *   - Todos los módulos futuros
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
// Agregar un nuevo rol aquí basta; AppLayout lo gestiona automáticamente.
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

// ─── 7. Módulos de Navegación (fuente de verdad única) ────────────────────────
// Agregar un módulo aquí lo registra en Sidebar y AppLayout automáticamente.
import {
  LayoutDashboard,
  Box,
  DollarSign,
  Wrench,
  FileText,
  Settings,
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
}

export const NAV_MODULES: NavModule[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Resumen y métricas del proyecto",
    href: "/dashboard",
    icon: LayoutDashboard,
    permission: "view_dashboard",
  },
  {
    id: "bim",
    label: "BIM Viewer",
    description: "Visualizador 3D de maqueta",
    href: "/dashboard/bim",
    icon: Box,
    permission: "view_bim",
    badge: "3D",
    badgeColor: colors.info,
  },
  {
    id: "presupuestos",
    label: "Presupuestos",
    description: "Itemizados y cotizaciones",
    href: "/dashboard/herramientas/itemizado",
    icon: DollarSign,
    permission: "view_presupuestos",
  },
  {
    id: "especialidades",
    label: "Especialidades",
    description: "Eléctrico, sanitario, HVAC",
    href: "/dashboard/herramientas",
    icon: Wrench,
    permission: "view_especialidades",
  },
  {
    id: "informes",
    label: "Informes",
    description: "Reportes y exportación PDF",
    href: "/dashboard/informes",
    icon: FileText,
    permission: "view_informes",
  },
  {
    id: "configuracion",
    label: "Configuración",
    description: "Empresa y permisos",
    href: "/dashboard/perfil",
    icon: Settings,
    permission: "view_configuracion",
  },
];

// ─── Export principal ─────────────────────────────────────────────────────────
export const theme = { colors, glass, typography, spacing, breakpoints } as const;
export default theme;
