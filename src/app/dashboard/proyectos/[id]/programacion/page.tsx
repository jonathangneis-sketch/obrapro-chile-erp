"use client";

import { useParams } from "next/navigation";
import GanttView from "@/components/programacion/GanttView";

// ⚠ Auditoría 4-ago-2026: esta ruta mostraba un Gantt 100% ficticio (tareas
// hardcodeadas, "Día 12", "SPI: -2 Días" fijos, botones sin onClick) pese a
// que el motor CPM real (motor-gantt.ts) y su UI completa (GanttView, ya
// cableada a useGanttSimulator + estadoHerramientaService) existían pero
// solo estaban montados dentro de PanelPresupuestoMaestro. Ahora la ruta
// dedicada del sidebar usa el componente real.
export default function ProgramacionPage() {
  const params = useParams();
  const id = params?.id as string;

  return <GanttView projectId={id} />;
}
