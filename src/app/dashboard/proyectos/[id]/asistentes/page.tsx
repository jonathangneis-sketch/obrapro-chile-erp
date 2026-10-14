"use client";

/**
 * /dashboard/proyectos/[id]/asistentes — índice de los asistentes de la obra.
 * El botón «Volver al Proyecto» lo dibuja el layout de [id] (el padre de esta
 * ruta es la portada de la obra), así que aquí no se repite.
 */

import { use } from "react";
import { HubAsistentes } from "@/components/asistentes/hub";

export default function AsistentesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <HubAsistentes proyectoId={id} />;
}
