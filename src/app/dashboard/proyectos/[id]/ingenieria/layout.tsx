"use client";

import React from "react";
import { ProjectGuard } from "@/components/kernel/ProjectGuard";
import { usePathname, useParams } from "next/navigation";
import { BackLink } from "@/components/kernel/BackLink";

export default function EspecialidadesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const params = useParams();
  const id = params?.id as string;

  // Mostrar el botón de volver si NO estamos en el hub principal
  // Y NO estamos en electrico (electrico gestiona su propio boton en el grid)
  const isSubPage = pathname && !pathname.endsWith("/ingenieria");
  const isElectrico = pathname && pathname.includes("/electrico");

  const showBackButton = isSubPage && !isElectrico;

  return (
    <ProjectGuard>
      <div className="flex flex-col min-h-full">
        {showBackButton && (
          <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-6 pb-1">
            <BackLink href={`/dashboard/proyectos/${id}/ingenieria`} label="Volver a Ingeniería" />
          </div>
        )}
        <div className="flex-1">{children}</div>
      </div>
    </ProjectGuard>
  );
}
