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
  description: "ERP de gestión integral de proyectos de construcción e ingeniería — Chile",
};

const BLUEPRINT_BG = {
  backgroundColor: "var(--bg-base)",
  backgroundImage:
    "linear-gradient(var(--border-subtle) 1px, transparent 1px), " +
    "linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
} as const;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>
        <ProjectProvider>
          {/* El contenedor principal exterior, fondo blanco/claro absoluto */}
          <div className="flex h-screen w-full overflow-hidden bg-[#FAFAFA] dark:bg-black transition-colors duration-300">
            
            {/* Sidebar flotante a la izquierda (blanco) */}
            <div className="flex-shrink-0 h-screen overflow-y-auto" style={{ scrollbarWidth: "none" }}>
              <Sidebar />
            </div>

            {/* Main Wrapper */}
            <main className="flex-1 min-w-0 h-screen flex flex-col overflow-hidden relative">
              <CommandCenter />
              
              {/* El contenedor central (Dinámico: Blanco en Light Mode, Oscuro Profundo en Dark Mode) */}
              <div className="flex-1 overflow-hidden p-2 sm:p-4 pt-0">
                <div className="w-full h-full bg-white dark:bg-[#050505] rounded-[2.5rem] overflow-y-auto relative shadow-[0_12px_48px_rgba(0,0,0,0.05)] dark:shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col transition-colors duration-300">
                   
                   {/* Fondo: Malla de colores sutil (Mesh Gradient) */}
                   <div className="absolute inset-0 z-0 opacity-10 dark:opacity-40 mix-blend-multiply dark:mix-blend-screen pointer-events-none" 
                        style={{ background: 'radial-gradient(circle at 40% 0%, rgba(255,107,0,0.12), transparent 50%), radial-gradient(circle at 80% 80%, rgba(139,92,246,0.1), transparent 50%)' }} />
                   
                   {/* Fondo: Textura de ruido (Grain/Noise) */}
                   <div className="absolute inset-0 z-0 opacity-[0.02] dark:opacity-[0.04] pointer-events-none" 
                        style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }} />
                   
                   {/* Contenido Real del Dashboard */}
                   <div className="relative z-10 flex-1 w-full h-full text-black dark:text-white transition-colors duration-300">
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
