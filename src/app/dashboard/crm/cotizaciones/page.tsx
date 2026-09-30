import { redirect } from "next/navigation";

// Esta pantalla era un cascarón vacío. Las cotizaciones se gestionan en
// Propuestas Comerciales.
export default function Page() {
  redirect("/dashboard/crm/propuestas");
}
