"use client";

/**
 * Navegación del Portal del Trabajador (Sidebar en Desktop)
 */
import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, LogOut, ShieldAlert, Layers, User, 
  Calendar, Wallet, Clock, History, FileText, Building2 
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";

const NAV_GROUPS = [
  {
    title: "Operación Diaria",
    items: [
      { href: "/portal/asistencia", etiqueta: "Asistencia", icono: Clock },
      { href: "/portal/historial", etiqueta: "Historial", icono: History },
    ]
  },
  {
    title: "Gestión & Finanzas",
    items: [
      { href: "/portal/remuneraciones", etiqueta: "Remuneraciones", icono: Wallet },
      { href: "/portal/solicitudes", etiqueta: "Solicitudes", icono: Calendar },
      { href: "/portal/documentos", etiqueta: "Documentos", icono: FileText },
    ]
  },
  {
    title: "Institucional",
    items: [
      { href: "/portal/empresa", etiqueta: "Mi Empresa", icono: Building2 },
      { href: "/portal/ley-karin", etiqueta: "Ley Karin", icono: ShieldAlert },
    ]
  }
];

export function PortalHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, salir } = usePortalSession();

  const esPublica = pathname === "/portal/login" || pathname.startsWith("/portal/verificar");

  if (pathname === "/portal/login") return null;

  const handleSalir = async () => {
    await salir();
    router.replace("/portal/login");
  };

  const BrandingLogo = () => (
    <Link href={user && !esPublica ? "/portal" : "/portal/login"} className="flex items-center gap-3 min-w-0 group">
      <div className="font-bold text-[18px] md:text-[20px] tracking-tight flex items-center gap-2.5 font-sora">
        <div className="text-[var(--pt-accent)] flex items-center justify-center group-hover:scale-105 transition-transform">
          <Layers size={24} strokeWidth={2.5} />
        </div>
        <span className="text-[var(--pt-text)] uppercase tracking-wider">OBRAPRO</span>
      </div>
    </Link>
  );

  return (
    <>
      {/* =========================================================
          DESKTOP SIDEBAR - Premium Light
          ========================================================= */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-[var(--pt-surface)] border-r border-[var(--pt-border)] flex-col z-50">
        
        {/* LOGO AREA */}
        <div className="h-[80px] flex items-center px-6 border-b border-[var(--pt-border)] shrink-0">
          <BrandingLogo />
        </div>

        {/* NAVIGATION */}
        {user && !esPublica && (
          <div className="flex-1 overflow-y-auto py-6 px-4 space-y-8 scrollbar-none">
            
            {/* Inicio / Core */}
            <div>
              <Link
                href="/portal"
                className={`flex items-center gap-3 px-3 py-3 text-[13px] font-mono font-bold uppercase tracking-wider transition-all duration-200 group border-l-[3px] ${
                  pathname === "/portal"
                    ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border-[var(--pt-accent)]"
                    : "border-transparent text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] hover:bg-[var(--pt-bg)]"
                }`}
              >
                <LayoutDashboard size={18} strokeWidth={1.5} className={pathname === "/portal" ? "text-[var(--pt-accent)]" : "text-[var(--pt-text-muted)] group-hover:text-[var(--pt-text)]"} /> 
                INICIO
              </Link>
            </div>

            {/* Mapeo de Grupos Dinámicos */}
            {NAV_GROUPS.map((grupo, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[var(--pt-text-muted)] mb-3 px-2 border-b border-[var(--pt-border-subtle)] pb-2">
                  {grupo.title}
                </div>
                {grupo.items.map(({ href, etiqueta, icono: Icono }) => {
                  const activo = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-3 px-3 py-2.5 text-[12px] font-mono uppercase tracking-wider transition-all duration-200 group border-l-[3px] ${
                        activo
                          ? "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border-[var(--pt-accent)]"
                          : "border-transparent text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] hover:bg-[var(--pt-bg)]"
                      }`}
                    >
                      <Icono size={16} strokeWidth={1.5} className={activo ? "text-[var(--pt-accent)]" : "text-[var(--pt-text-muted)] group-hover:text-[var(--pt-text)]"} /> 
                      {etiqueta}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* BOTTOM USER AREA (Mt-auto anchors it to the bottom) */}
        {user && !esPublica && (
          <div className="mt-auto p-4 border-t border-[var(--pt-border)] shrink-0 bg-[var(--pt-bg)]">
            <div className="flex flex-col gap-2">
              
              {/* Tarjeta de Perfil Rápida */}
              <Link 
                href="/portal/perfil"
                className="flex items-center gap-3 p-2 bg-[var(--pt-surface)] border border-[var(--pt-border)] hover:border-[var(--pt-accent)] transition-all cursor-pointer group"
              >
                <div className="w-10 h-10 bg-[var(--pt-elevated)] flex items-center justify-center shrink-0 border border-[var(--pt-border)] group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent-soft)] transition-colors">
                  <User size={18} strokeWidth={1.5} className="text-[var(--pt-text-soft)] group-hover:text-[var(--pt-accent)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-mono font-bold uppercase text-[var(--pt-text)] truncate">
                    {user.displayName || "TRABAJADOR"}
                  </p>
                  <p className="text-[9.5px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] truncate">
                    Ver mi perfil
                  </p>
                </div>
              </Link>

              {/* Botón Salir */}
              <button
                onClick={() => void handleSalir()}
                className="w-full flex items-center justify-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-danger)] bg-[var(--pt-danger-soft)] hover:bg-[var(--pt-danger)] hover:text-[#000] transition-all duration-200 py-2.5 border border-[var(--pt-danger-border)]"
              >
                <LogOut size={16} strokeWidth={2.5} />
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
