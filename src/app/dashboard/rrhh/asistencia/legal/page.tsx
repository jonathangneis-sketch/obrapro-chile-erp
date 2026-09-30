"use client";

/**
 * RRHH — Marcaje Legal (QR) vs Digitado.
 *
 * ── Por qué existe esta página ──────────────────────────────────────────
 * `TabCargaDiaria`, `TabConciliacion` y `TabReporteGlobal`
 * (src/components/rrhh/asistencia/) son un trío completo y funcional que no
 * estaba montado en ninguna ruta — nadie podía llegar a ellos navegando la
 * aplicación. Cada uno resuelve sus propios datos vía `useAuth` /
 * `useProyectoActivo`, sin props, así que "montarlos" es literalmente
 * ponerlos detrás de una URL con pestañas, nada más.
 *
 * Se monta como página NUEVA y no reemplaza ninguna existente:
 *   - `/dashboard/rrhh/asistencia` sigue siendo el registro diario de
 *     marcaje (implementación propia, en uso).
 *   - `/dashboard/rrhh/conciliacion` sigue siendo la aprobación de horas
 *     extra sobre `resumen_jornada` (en uso, con escrituras reales).
 * `TabConciliacion` resuelve algo distinto de ambas: compara el marcaje QR
 * con respaldo legal (`resumen_jornada`) contra lo que el capataz digitó
 * (`asistencia_diaria`) — la fuente que realmente paga. Fusionar esto con
 * `/conciliacion` o reemplazar `/asistencia` es una decisión de producto que
 * le corresponde a Jonathan, no a un commit silencioso; mientras tanto, la
 * funcionalidad real que ya estaba escrita y probada queda alcanzable.
 */

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BackLink } from "@/components/kernel/BackLink";
import { ShieldCheck } from "lucide-react";
import TabCargaDiaria from "@/components/rrhh/asistencia/TabCargaDiaria";
import TabConciliacion from "@/components/rrhh/asistencia/TabConciliacion";
import TabReporteGlobal from "@/components/rrhh/asistencia/TabReporteGlobal";

export default function AsistenciaLegalPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <BackLink href="/dashboard/rrhh/asistencia" label="Volver a Asistencia" />
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
            <ShieldCheck size={14} />
            Res. Ex. N°38 — Dirección del Trabajo
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-8">
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-[var(--text-primary)]">
            Marcaje Legal (QR) vs. Digitado
          </h1>
          <p className="text-[var(--text-secondary)] mt-1 text-sm max-w-3xl">
            Compara el marcaje con respaldo legal (geocerca, hash, timestamp de servidor) contra lo que se digitó para pagar la liquidación, y nombra cada diferencia. Solo informa: no bloquea la nómina ni corrige nada por su cuenta.
          </p>
        </div>

        <Tabs defaultValue="conciliacion" className="w-full">
          <TabsList className="mb-6 bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-xl shadow-sm">
            <TabsTrigger value="carga" className="rounded-lg px-6 py-2 text-sm font-semibold">Carga Diaria</TabsTrigger>
            <TabsTrigger value="conciliacion" className="rounded-lg px-6 py-2 text-sm font-semibold">Conciliación</TabsTrigger>
            <TabsTrigger value="reporte" className="rounded-lg px-6 py-2 text-sm font-semibold">Reporte Global</TabsTrigger>
          </TabsList>

          <TabsContent value="carga" className="mt-0">
            <TabCargaDiaria />
          </TabsContent>
          <TabsContent value="conciliacion" className="mt-0">
            <TabConciliacion />
          </TabsContent>
          <TabsContent value="reporte" className="mt-0">
            <TabReporteGlobal />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
