import { redirect } from "next/navigation";

/**
 * Ruta legada y pública (fuera de /dashboard, sin middleware): era un
 * prototipo con organizationId y token falsos que escribía en una colección
 * `invoices` sin reglas. La facturación real vive en
 * `/dashboard/finanzas/facturacion` (colección `finanzas_facturacion`).
 */
export default function FacturasLegadoPage() {
  redirect("/dashboard/finanzas/facturacion");
}
