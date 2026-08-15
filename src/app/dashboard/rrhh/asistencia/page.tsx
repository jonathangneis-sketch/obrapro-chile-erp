"use client";

import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import TabCargaDiaria from "@/components/rrhh/asistencia/TabCargaDiaria";
import TabReporteGlobal from "@/components/rrhh/asistencia/TabReporteGlobal";
import TabConciliacion from "@/components/rrhh/asistencia/TabConciliacion";

export default function AsistenciaUnifiedPage() {
  const { getRole } = usePermissions();
  const rol = getRole();

  // "SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "JEFE_TERRENO", "PRESUPUESTADOR", "ITO", "RRHH", "CONTADOR", "BODEGUERO", "CLIENTE"
  const canViewCargaDiaria = ["SUPER_ADMIN", "ADMIN", "JEFE_TERRENO", "RRHH", "GERENTE_PROYECTO"].includes(rol);
  const canViewReporteGlobal = ["SUPER_ADMIN", "ADMIN", "RRHH", "GERENTE_PROYECTO", "CONTADOR"].includes(rol);
  const canViewConciliacion = ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR", "GERENTE_PROYECTO"].includes(rol);

  // Determinamos el tab por defecto según lo que puede ver
  let defaultTab = "carga-diaria";
  if (!canViewCargaDiaria && canViewReporteGlobal) defaultTab = "reporte-global";
  if (!canViewCargaDiaria && !canViewReporteGlobal && canViewConciliacion) defaultTab = "conciliacion";

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Asistencia Unificada</span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8 pb-24">
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList className="mb-6 bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-xl shadow-sm">
            {canViewCargaDiaria && (
              <TabsTrigger value="carga-diaria" className="rounded-lg px-6 py-2 text-sm font-semibold">Carga Diaria (Terreno)</TabsTrigger>
            )}
            {canViewReporteGlobal && (
              <TabsTrigger value="reporte-global" className="rounded-lg px-6 py-2 text-sm font-semibold">Reporte Global</TabsTrigger>
            )}
            {canViewConciliacion && (
              <TabsTrigger value="conciliacion" className="rounded-lg px-6 py-2 text-sm font-semibold">Conciliación Financiera</TabsTrigger>
            )}
          </TabsList>

          {canViewCargaDiaria && (
            <TabsContent value="carga-diaria" className="mt-0">
              <TabCargaDiaria />
            </TabsContent>
          )}

          {canViewReporteGlobal && (
            <TabsContent value="reporte-global" className="mt-0">
              <TabReporteGlobal />
            </TabsContent>
          )}

          {canViewConciliacion && (
            <TabsContent value="conciliacion" className="mt-0">
              <TabConciliacion />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
