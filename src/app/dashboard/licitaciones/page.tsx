import { redirect } from "next/navigation";

/**
 * Redirección al Hub Unificado de Licitaciones y Estudios.
 * Eliminamos la duplicidad de rutas (/licitaciones vs /licitacion)
 * manteniendo el buscador de MercadoPúblico disponible en una pestaña dedicada.
 */
export default function LicitacionesRedirectPage() {
  redirect("/dashboard/licitacion?tab=mercadopublico");
}
