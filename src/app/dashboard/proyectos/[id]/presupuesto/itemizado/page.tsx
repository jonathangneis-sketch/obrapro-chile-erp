"use client";

/**
 * Presupuesto Itemizado — consolidado en Presupuesto General (elimina redundancia).
 *
 * Esta ruta mostraba MOCK_ITEMIZADO: un árbol de capítulos/partidas HARDCODEADO
 * (Obra Gruesa, Terminaciones...) que no leía datos reales. Además duplicaba el
 * Presupuesto General (NCh 1156), que sí es real (PanelPresupuestoMaestro lee
 * presupuesto_partidas vía presupuestoMaestroService). Dos vistas del mismo
 * itemizado, una falsa. Se consolida en la real; esta redirección cubre
 * marcadores y enlaces antiguos.
 */

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ItemizadoRedirectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace(`/dashboard/proyectos/${id}/presupuesto/general`);
  }, [id, router]);
  return null;
}
