import { redirect } from "next/navigation";

// Esta pantalla era un cascarón vacío. El seguimiento de prospectos y el
// embudo de ventas viven en el Pipeline Comercial.
export default function Page() {
  redirect("/dashboard/crm/pipeline");
}
