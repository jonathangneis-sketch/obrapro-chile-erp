"use client";

import { use } from "react";
import { CopilotoProyecto } from "@/components/ia/CopilotoProyecto";

/**
 * /dashboard/proyectos/[id]/ia - Copiloto IA de la obra.
 *
 * La pantalla vive en `components/ia/CopilotoProyecto` para poder compartir el
 * render de mensajes y el lenguaje visual con el Asistente IA Normativo global.
 */
export default function CopilotoProyectoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <CopilotoProyecto proyectoId={id} />;
}
