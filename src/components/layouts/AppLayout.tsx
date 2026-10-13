// components/layouts/AppLayout.tsx
// Shell de aplicación enterprise para todos los módulos internos.
// Soporta: roles/permisos, sidebar dinámico, topbar, drawer mobile.
// Construido sobre el Design System centralizado (src/lib/theme.ts).

"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDevice } from "@/hooks/useDevice";
import { NAV_MODULES, spacing, colors, type UserRole, type Permission, hasPermission } from "@/lib/theme";
import { AnimatePresence, motion } from "framer-motion";
import {
  Menu,
  X,
  Bell,
  Search,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

// ─── Logo SVG ────────────────────────────────────────────────────────────────
function ObraProLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 shrink-0" aria-label="OBRA PRO">
        <path d="M10 26 L18 18 L18 44 L10 44 Z" fill={colors.primary} />
        <path d="M21 14 L29 6 L29 44 L21 44 Z" fill={colors.primary} />
        <path d="M32 14 L40 22 L40 44 L32 44 Z" stroke={colors.primary} strokeWidth="2.5" fill="transparent" strokeLinejoin="miter" />
      </svg>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.span key="logo-text" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }} transition={{ duration: 0.2 }}
            className="font-bold text-white text-lg tracking-tight whitespace-nowrap overflow-hidden">
            OBRA <span style={{ color: colors.primary }}>PRO</span>
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Nav Item ────────────────────────────────────────────────────────────────
function NavItem({ module, collapsed, active }: {
  module: (typeof NAV_MODULES)[number];
  collapsed: boolean;
  active: boolean;
}) {
  const Icon = module.icon;
  return (
    <Link href={module.href} title={collapsed ? module.label : undefined}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative
        ${active ? "text-[var(--accent)]" : "text-[var(--text-muted)] hover:text-white hover:bg-[var(--bg-surface)]/[0.05]"}`}
      style={active ? { backgroundColor: colors.primaryMuted } : {}}
    >
      {/* Indicador lateral activo */}
      {active && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full" style={{ backgroundColor: colors.primary }} />
      )}

      <Icon size={20} strokeWidth={active ? 2 : 1.5} className="shrink-0" />

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div key="label" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }} transition={{ duration: 0.2 }}
            className="flex-1 flex items-center justify-between whitespace-nowrap overflow-hidden">
            <span className="font-medium text-[14px]">{module.label}</span>
            {module.badge && (
              <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: `${module.badgeColor ?? colors.primary}20`, color: module.badgeColor ?? colors.primary }}>
                {module.badge}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Link>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────
function Sidebar({ collapsed, onToggle, onClose, isMobileOpen, role }: {
  collapsed: boolean;
  onToggle: () => void;
  onClose: () => void;
  isMobileOpen: boolean;
  role: UserRole;
}) {
  const pathname = usePathname();
  const { signOut, user } = useAuth();
  const device = useDevice();

  // Filtrar módulos según el rol
  const visibleModules = NAV_MODULES.filter((m) => hasPermission(role, m.permission));

  const sidebarContent = (
    <aside className={`h-full flex flex-col border-r transition-all duration-300 ease-in-out ${collapsed ? "w-[68px]" : "w-[240px]"}`}
      style={{ backgroundColor: colors.background, borderColor: colors.borderSubtle }}>

      {/* Header */}
      <div className="flex items-center justify-between p-4 min-h-[64px]" style={{ borderBottom: `1px solid ${colors.borderSubtle}` }}>
        <ObraProLogo collapsed={collapsed} />
        {!device.mobile && (
          <button onClick={onToggle} className="p-1 rounded-lg transition-colors" style={{ color: colors.textFaint }}
            onMouseEnter={(e) => (e.currentTarget.style.color = colors.text)}
            onMouseLeave={(e) => (e.currentTarget.style.color = colors.textFaint)}
            aria-label={collapsed ? "Expandir sidebar" : "Colapsar sidebar"}>
            <ChevronRight size={16} className={`transition-transform duration-300 ${collapsed ? "" : "rotate-180"}`} />
          </button>
        )}
        {device.mobile && (
          <button onClick={onClose} className="p-1 transition-colors" style={{ color: colors.textFaint }} aria-label="Cerrar menú">
            <X size={20} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto">
        {(() => {
          const grouped = visibleModules.reduce((acc, m) => {
            const g = m.group || "General";
            if (!acc[g]) acc[g] = [];
            acc[g].push(m);
            return acc;
          }, {} as Record<string, typeof visibleModules>);
          
          return Object.entries(grouped).map(([groupName, mods], idx) => (
            <div key={groupName} className={idx > 0 ? "mt-4" : ""}>
              {!collapsed && (
                <div className="px-3 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: colors.textFaint }}>
                    {groupName}
                  </span>
                </div>
              )}
              {collapsed && idx > 0 && (
                <div className="mx-3 my-2 border-t" style={{ borderColor: colors.borderSubtle }} />
              )}
              <div className="flex flex-col gap-1">
                {mods.map((module) => (
                  <NavItem key={module.id} module={module} collapsed={collapsed} active={pathname === module.href || pathname.startsWith(module.href + "/")} />
                ))}
              </div>
            </div>
          ));
        })()}
      </nav>

      {/* Footer usuario */}
      <div className="p-3" style={{ borderTop: `1px solid ${colors.borderSubtle}` }}>
        <div className={`flex items-center gap-3 px-2 py-2 rounded-xl ${collapsed ? "justify-center" : ""}`}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm shrink-0"
            style={{ backgroundColor: colors.primaryMuted, border: `1px solid ${colors.primaryBorder}`, color: colors.primary }}>
            {user?.displayName?.[0]?.toUpperCase() ?? "U"}
          </div>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div key="user-info" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }} transition={{ duration: 0.2 }}
                className="flex-1 overflow-hidden">
                <p className="text-[13px] font-medium text-white truncate">{user?.displayName ?? "Usuario"}</p>
                <p className="text-[11px] truncate" style={{ color: colors.textFaint }}>{user?.email ?? ""}</p>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.button key="logout" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => signOut?.()}
                className="p-1 rounded-lg transition-colors"
                style={{ color: colors.textFaint }}
                onMouseEnter={(e) => (e.currentTarget.style.color = colors.error)}
                onMouseLeave={(e) => (e.currentTarget.style.color = colors.textFaint)}
                title="Cerrar sesión">
                <LogOut size={16} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </aside>
  );

  if (device.mobile) {
    return (
      <AnimatePresence>
        {isMobileOpen && (
          <>
            <motion.div key="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/60" onClick={onClose} />
            <motion.div key="drawer" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-50 w-[240px] shadow-2xl">
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    );
  }

  return <div className="fixed inset-y-0 left-0 z-30 h-[100dvh]">{sidebarContent}</div>;
}

// ─── Topbar ──────────────────────────────────────────────────────────────────
function Topbar({ sidebarCollapsed, onMobileMenuOpen }: { sidebarCollapsed: boolean; onMobileMenuOpen: () => void }) {
  const device = useDevice();
  const sidebarW = device.mobile ? 0 : sidebarCollapsed ? spacing.sidebarCollapsed : spacing.sidebarWidth;

  return (
    <header className="fixed top-0 right-0 z-20 flex items-center px-4 gap-4 transition-all duration-300"
      style={{ left: sidebarW, height: spacing.topbarHeight, backgroundColor: "rgba(10,10,10,0.85)", backdropFilter: "blur(16px)", borderBottom: `1px solid ${colors.borderSubtle}` }}>

      {device.mobile && (
        <button onClick={onMobileMenuOpen} className="transition-colors" style={{ color: colors.textFaint }} aria-label="Abrir menú">
          <Menu size={22} />
        </button>
      )}

      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: colors.textFaint }} />
          <input type="search" placeholder="Buscar en el proyecto..."
            className="w-full rounded-lg pl-9 pr-4 py-2 text-[13px] text-white focus:outline-none transition-all"
            style={{ backgroundColor: colors.primaryMuted.replace("0.12", "0.04"), border: `1px solid ${colors.borderSubtle}` }}
            onFocus={(e) => { e.currentTarget.style.borderColor = `${colors.primary}50`; e.currentTarget.style.boxShadow = `0 0 0 1px ${colors.primary}50`; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = colors.borderSubtle; e.currentTarget.style.boxShadow = "none"; }}
          />
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <button className="relative w-9 h-9 flex items-center justify-center rounded-lg transition-all"
          style={{ color: colors.textFaint }}
          onMouseEnter={(e) => { e.currentTarget.style.color = colors.text; e.currentTarget.style.backgroundColor = colors.borderSubtle; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = colors.textFaint; e.currentTarget.style.backgroundColor = "transparent"; }}>
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: colors.primary }} />
        </button>
      </div>
    </header>
  );
}

// ─── AppLayout Principal ──────────────────────────────────────────────────────
interface AppLayoutProps {
  children: ReactNode;
  /** Rol del usuario actual. Default: 'admin' hasta implementar auth de roles. */
  role?: UserRole;
}

export function AppLayout({ children, role = "admin" }: AppLayoutProps) {
  const device = useDevice();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarW = device.mobile ? 0 : sidebarCollapsed ? spacing.sidebarCollapsed : spacing.sidebarWidth;

  return (
    <div className="min-h-[100dvh] font-sans" style={{ backgroundColor: colors.backgroundCard, color: colors.text }}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((c) => !c)}
        onClose={() => setMobileMenuOpen(false)}
        isMobileOpen={mobileMenuOpen}
        role={role}
      />
      <Topbar sidebarCollapsed={sidebarCollapsed} onMobileMenuOpen={() => setMobileMenuOpen(true)} />
      <main className="transition-all duration-300" style={{ paddingLeft: sidebarW, paddingTop: spacing.topbarHeight }}>
        <div className="p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
