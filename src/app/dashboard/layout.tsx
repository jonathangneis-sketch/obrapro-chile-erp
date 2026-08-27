// Server Component — puede exportar metadata.
// Auth guard y ToastProvider viven en DashboardShell (client).

import type { Metadata } from "next";
import Sidebar from "@/components/kernel/Sidebar";
import { DashboardShell } from "@/components/kernel/DashboardShell";
import CommandCenter from "@/components/kernel/CommandCenter";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { ToastProvider } from "@/components/ui/Toast";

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
          <div className="flex flex-col lg:flex-row h-screen w-full overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)] transition-colors duration-300">
            {/* Sidebar: se auto-gestiona (bottom nav en mobile, sidebar en desktop) */}
            <Sidebar />

            {/* Main Wrapper — pb-[72px] en mobile para no quedar detrás del bottom nav */}
            <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden relative pb-[72px] lg:pb-0">
              <CommandCenter />

              {/* El contenedor central (Dinámico: Blanco en Light Mode, Oscuro Profundo en Dark Mode) */}
              <div className="flex-1 overflow-hidden p-2 sm:p-4 pt-0">
                <div className="w-full h-full bg-white dark:bg-[#0A0A0A] rounded-[2.5rem] overflow-y-auto relative shadow-[0_8px_40px_-12px_rgba(0,0,0,0.1)] dark:shadow-[0_8px_40px_-12px_rgba(0,0,0,0.5)] border border-black/5 dark:border-white/[0.05] flex flex-col transition-colors duration-500">
                  {/* Fondo: Malla de colores sutil (Mesh Gradient) */}
                  <div
                    className="absolute inset-0 z-0 opacity-[0.4] dark:opacity-[0.15] mix-blend-multiply dark:mix-blend-screen pointer-events-none"
                    style={{
                      background:
                        "radial-gradient(circle at 40% 0%, rgba(59,130,246,0.08), transparent 50%), radial-gradient(circle at 80% 80%, rgba(139,92,246,0.08), transparent 50%)",
                    }}
                  />

                  {/* Contenido Real del Dashboard */}
                  <div className="relative z-10 flex flex-col flex-1 text-[var(--text-primary)] transition-colors duration-300">
                    <DashboardShell>{children}</DashboardShell>
                  </div>
                </div>
              </div>
            </main>
          </div>
        </ProjectProvider>
      </WorkspaceProvider>
    </ToastProvider>
  );
}
