"use client";

/**
 * /dashboard/negocios — Redirección permanente a Licitaciones.
 *
 * Este hub solo contenía 2 tarjetas que apuntaban a /dashboard/licitacion y
 * /dashboard/licitacion/auditor-ia — no tenía funcionalidad propia de
 * "negocios" (prospección, oportunidades) y se solapaba conceptualmente con
 * CRM. Se retiró del menú principal (ver Sidebar.tsx: el ítem ahora apunta
 * directo a Licitaciones). Esta página se mantiene solo como redirección para
 * no romper enlaces o marcadores antiguos.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function NegociosRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/licitacion");
  }, [router]);
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
