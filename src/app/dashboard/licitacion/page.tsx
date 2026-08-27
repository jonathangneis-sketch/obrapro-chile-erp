import { redirect } from "next/navigation";

export default function LicitacionLegacyRedirect() {
  // Redirigir a la nueva ruta reestructurada E2E
  redirect("/dashboard/licitaciones-estudios");
}
