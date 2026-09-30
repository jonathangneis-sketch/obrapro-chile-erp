import { redirect } from "next/navigation";

// El módulo "IA" no tiene pantallas propias: lo que existía eran maquetas.
// Los indicadores reales viven en el Centro de Reportes; esta redirección
// cubre marcadores y enlaces antiguos.
export default function Page() {
  redirect("/dashboard/reportes/dashboard");
}
