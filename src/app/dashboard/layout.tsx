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
      <WorkspaceProvider>
        <ProjectProvider>
          {/* El contenedor principal exterior, fondo blanco/claro absoluto */}
          <div className="flex flex-col lg:flex-row h-[100dvh] w-full overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)] transition-colors duration-300">
            {/* Sidebar: se auto-gestiona (bottom nav en mobile, sidebar en desktop) */}
            <Sidebar />

            {/* Main Wrapper — pb-[72px] en mobile para no quedar detrás del bottom nav */}
            <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden relative pb-[72px] lg:pb-0">
              <CommandCenter />

              {/* El contenedor central (Estilo Blueprint Técnico) */}
              <div className="flex-1 overflow-hidden flex flex-col relative border-l border-t border-[var(--border-default)]">
                {/* Contenido Real del Dashboard */}
                <div className="relative z-10 flex flex-col flex-1 h-full overflow-y-auto text-[var(--text-primary)]">
                  <DashboardShell>
                    <GlobalBreadcrumbs />
                    {children}
                  </DashboardShell>
                </div>
              </div>
            </main>
          </div>
        </ProjectProvider>
      </WorkspaceProvider>
    </ToastProvider>
  );
}
