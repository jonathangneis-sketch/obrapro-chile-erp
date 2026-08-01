import { redirect } from "next/navigation";

// "Reportes y BI" era una maqueta estática ("PowerBI Sync") sin llamadas a
// datos y con colores fuera del design system. El Centro de Reportes real
// —con métricas consolidadas en vivo de proyectos, RRHH y subcontratistas—
// vive en /dashboard/reportes/dashboard. El sidebar ya apunta directo ahí;
// esta redirección cubre marcadores y enlaces antiguos.
export default function Page() {
  redirect("/dashboard/reportes/dashboard");
}
