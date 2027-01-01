// Server Component — puede exportar metadata.
// Auth guard y ToastProvider viven en DashboardShell (client).

import type { Metadata } from "next";
import Sidebar from "@/components/kernel/Sidebar";
import { DashboardShell } from "@/components/kernel/DashboardShell";
import { PuertaBloqueo } from "@/components/kernel/PuertaBloqueo";
import CommandCenter from "@/components/kernel/CommandCenter";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { ToastProvider } from "@/components/ui/Toast";
import { GlobalBreadcrumbs } from "@/components/ui/GlobalBreadcrumbs";
import { TablasAdaptables } from "@/components/ui/TablasAdaptables";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { EscenaObra } from "@/components/kernel/EscenaObra";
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
      <PuertaBloqueo>
      <NotificationProvider>
        <WorkspaceProvider>
          <SubscriptionProvider>
            <ProjectProvider>
              {/* App a ventana completa. La escena de obra va detrás de todo
                  (`isolate` + z-index negativo) y el resto flota en vidrio. */}
              <div data-escena-raiz className="isolate flex h-[100dvh] w-full overflow-hidden bg-[var(--bg-base)]">
                <EscenaObra />
                {/* COLUMNA 1: menú lateral (cajón bajo lg) + barra inferior móvil */}
                <Sidebar />

                {/* COLUMNA 2: barra superior + contenido */}
                <div className="relative min-w-0 flex-1 overflow-hidden">
                  {/* Misma altura que la cabecera del menú (--shell-header-h): sus
                      bordes inferiores forman una sola línea. Flota sobre el
                      contenido, que pasa por detrás del vidrio. El vidrio va en
                      el <header> y no aquí: un `backdrop-filter` en este nivel
                      atraparía al buscador y al panel de avisos (position:fixed). */}
                  <div className="absolute inset-x-0 top-0 h-[var(--shell-header-h)]">
                    <CommandCenter />
                  </div>

                  <div className="flex h-full w-full overflow-hidden">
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
                      className="@container/main relative h-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-[var(--bg-base)] pt-[var(--shell-header-h)] scroll-pt-[var(--shell-header-h)] pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] lg:pb-0"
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
      </PuertaBloqueo>
    </ToastProvider>
  );
}
