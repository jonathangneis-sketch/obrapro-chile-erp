"use client";

import React from "react";
import { ProjectGuard } from "@/components/kernel/ProjectGuard";
import { usePathname, useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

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
      <div className="flex flex-col min-h-screen">
        {showBackButton && (
          <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-8 pb-2">
            <Link
              href={`/dashboard/proyectos/${id}/ingenieria`}
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              style={{
                fontSize: "11px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
              }}
            >
              <ChevronLeft size={14} strokeWidth={2.5} />
              Volver a Ingeniería
            </Link>
          </div>
        )}
        <div className="flex-1">{children}</div>
      </div>
    </ProjectGuard>
  );
}
