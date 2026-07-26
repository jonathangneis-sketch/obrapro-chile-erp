import { redirect } from "next/navigation";

// "Reportes BI" era un stub — el Centro de Reportes real ya existe y agrega
// datos de proyectos, RRHH y subcontratistas en tiempo real.
export default function Page() {
  redirect("/dashboard/reportes/dashboard");
}
