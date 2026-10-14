// Server Component — puede exportar metadata.
// Auth guard y ToastProvider viven en DashboardShell (client).

import type { Metadata } from "next";
import Sidebar from "@/components/kernel/Sidebar";
import { DashboardShell } from "@/components/kernel/DashboardShell";
import CommandCenter from "@/components/kernel/CommandCenter";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { ToastProvider } from "@/components/ui/Toast";
import { GlobalBreadcrumbs } from "@/components/ui/GlobalBreadcrumbs";
import { TablasAdaptables } from "@/components/ui/TablasAdaptables";
import { NotificationProvider } from "@/contexts/NotificationContext";
import "@/components/kernel/shell.css";

export const metadata: Metadata = {
  title: {
    template: "%s — ObraPro Chile",
    default: "Centro Operacional",
  },
  description:
    "ERP de gestión integral de proyectos de construcción e ingeniería — Chile",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <NotificationProvider>
        <WorkspaceProvider>
          <SubscriptionProvider>
            <ProjectProvider>
              {/* App a ventana completa: sin marco, esquinas, grilla ni sombra. */}
              <div className="flex h-[100dvh] w-full overflow-hidden bg-[var(--bg-base)]">
                {/* COLUMNA 1: menú lateral (cajón bajo lg) + barra inferior móvil */}
                <Sidebar />

                {/* COLUMNA 2: barra superior + contenido */}
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  {/* Misma altura que la cabecera del menú (--shell-header-h):
                      sus bordes inferiores forman una sola línea. */}
                  <div className="flex h-[var(--shell-header-h)] w-full shrink-0 overflow-hidden border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
                    <CommandCenter />
                  </div>

                  <div className="flex min-h-0 w-full flex-1 overflow-hidden">
                    {/* Contenido principal.
                      `@container/main`: las páginas responden al ANCHO REAL del
                      contenido (variantes @md:, @3xl:…), no al de la ventana.
                      A 1024 px de ventana el menú lateral deja 754 px útiles
                      (270 px de menú), menos que una tablet vertical, y los
                      breakpoints de ventana (lg:) armaban 4 columnas en ese
                      espacio. container-type no atrapa a los hijos
                      position:fixed (verificado en Chromium 141), así que
                      modales y drawers no se afectan.
                      El padding inferior deja libre la barra de navegación
                      móvil (76 px) más el área segura del iPhone. */}
                    <div
                      id="contenido-principal"
                      className="@container/main relative h-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[var(--bg-base)] pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] lg:pb-0"
                    >
                      <TablasAdaptables idContenedor="contenido-principal" />
                      <DashboardShell>
                        <GlobalBreadcrumbs />
                        {children}
                      </DashboardShell>
                    </div>
                  </div>
                </div>
              </div>
            </ProjectProvider>
          </SubscriptionProvider>
        </WorkspaceProvider>
      </NotificationProvider>
    </ToastProvider>
  );
}
