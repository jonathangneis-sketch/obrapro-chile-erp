import { redirect } from "next/navigation";

/**
 * Presupuesto Itemizado — consolidado en Presupuesto General.
 * Redirección de servidor para marcadores y enlaces antiguos.
 */
export default async function ItemizadoRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/dashboard/proyectos/${id}/presupuesto/general`);
}
