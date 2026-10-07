// Server Component — puede exportar metadata.
// Auth guard y ToastProvider viven en DashboardShell (client).

import type { Metadata } from "next";
import Sidebar from "@/components/kernel/Sidebar";
import { DashboardShell } from "@/components/kernel/DashboardShell";
import CommandCenter from "@/components/kernel/CommandCenter";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { ToastProvider } from "@/components/ui/Toast";
import { GlobalBreadcrumbs } from "@/components/ui/GlobalBreadcrumbs";
import { TablasAdaptables } from "@/components/ui/TablasAdaptables";
import { NotificationProvider } from "@/contexts/NotificationContext";

export const metadata: Metadata = {
  title: {
    template: "%s — ObraPro Chile",
    default: "Centro Operacional",
  },
  description:
    "ERP de gestión integral de proyectos de construcción e ingeniería — Chile",
};

const BLUEPRINT_BG = {
  backgroundColor: "var(--bg-base)",
  backgroundImage:
    "linear-gradient(var(--border-subtle) 1px, transparent 1px), " +
    "linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
} as const;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <NotificationProvider>
        <WorkspaceProvider>
          <ProjectProvider>
            <div
              className="flex h-[100dvh] w-full overflow-hidden"
              style={BLUEPRINT_BG}
            >
            {/* Padding: 0 en móvil, 16px en md, 32px desde xl. Entre 1024 y 1279 px el
                marco de 32px le quitaba 32px más a un área de contenido que ya
                pierde 270px por el menú lateral. */}
            <div className="w-full h-full p-0 md:p-4 xl:p-8 flex items-center justify-center relative">
              {/* Corchetes naranjos — solo en md+ */}
              <div className="hidden md:block absolute top-4 xl:top-8 left-4 xl:left-8 w-4 h-4 border-t-2 border-l-2 border-[var(--primary)] pointer-events-none z-50" />
              <div className="hidden md:block absolute top-4 xl:top-8 right-4 xl:right-8 w-4 h-4 border-t-2 border-r-2 border-[var(--primary)] pointer-events-none z-50" />
              <div className="hidden md:block absolute bottom-4 xl:bottom-8 left-4 xl:left-8 w-4 h-4 border-b-2 border-l-2 border-[var(--primary)] pointer-events-none z-50" />
              <div className="hidden md:block absolute bottom-4 xl:bottom-8 right-4 xl:right-8 w-4 h-4 border-b-2 border-r-2 border-[var(--primary)] pointer-events-none z-50" />

              {/* Marco principal */}
              <div className="w-full h-full flex flex-col bg-[var(--bg-surface)] border-0 md:border border-[var(--text-primary)] shadow-none md:shadow-2xl overflow-hidden relative">

                {/* FILA 1: Top Bar */}
                <div className="flex h-[4.5rem] w-full border-b border-[var(--border-default)] shrink-0 bg-[var(--bg-base)] overflow-hidden">
                  {/* Logo — solo lg+ */}
                  <div className="hidden lg:flex w-[270px] shrink-0 border-r border-[var(--border-default)] items-center px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 border border-[var(--border-default)] flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.5" fill="none" className="text-[var(--text-primary)]">
                          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                          <line x1="12" y1="22.08" x2="12" y2="12" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <h1 className="text-sm font-black tracking-widest text-[var(--text-primary)]">OBRAPRO</h1>
                        <p className="text-[9px] font-mono tracking-[0.2em] text-[var(--text-muted)]">ENTERPRISE OS</p>
                      </div>
                    </div>
                  </div>

                  {/* CommandCenter */}
                  <div className="flex-1 min-w-0">
                    <CommandCenter />
                  </div>
                </div>

                {/* FILA 2: Sidebar + Contenido */}
                <div className="flex flex-1 min-h-0 w-full overflow-hidden">
                  {/* El Sidebar mismo tiene lógica para mobile (fixed) y desktop (static, w-270px) */}
                  <Sidebar />

                  {/* Contenido principal.
                      `@container/main`: las páginas responden al ANCHO REAL del
                      contenido (variantes @md:, @3xl:…), no al de la ventana. A
                      1024 px de ventana el menú lateral deja ~690 px útiles —
                      menos que una tablet vertical— y los breakpoints de ventana
                      (lg:) armaban 4 columnas en ese espacio. container-type
                      no atrapa a los hijos position:fixed (verificado en
                      Chromium 141), así que modales y drawers no se afectan.
                      El padding inferior deja libre la barra de navegación
                      móvil más el área segura del iPhone. */}
                  <div id="contenido-principal" className="@container/main flex-1 bg-[var(--bg-base)] h-full overflow-y-auto overflow-x-hidden relative min-w-0 pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0">
                    <TablasAdaptables idContenedor="contenido-principal" />
                    <DashboardShell>
                      <GlobalBreadcrumbs />
                      {children}
                    </DashboardShell>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </ProjectProvider>
      </WorkspaceProvider>
      </NotificationProvider>
    </ToastProvider>
  );
}


