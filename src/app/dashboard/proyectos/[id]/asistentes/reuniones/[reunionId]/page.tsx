"use client";

import { useParams } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { ReunionDetalle } from "@/components/asistentes/reuniones/ReunionDetalle";

/**
 * Detalle de una reunión: Agenda · Transcripción · Acta · Compromisos · PPC.
 * /dashboard/proyectos/[id]/asistentes/reuniones/[reunionId]
 */
export default function ReunionDetallePage() {
  const params = useParams<{ id: string; reunionId: string }>();
  const id = params?.id;
  const reunionId = params?.reunionId;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 @md:px-8 lg:pb-10">
      <EncabezadoPagina icono={ClipboardList} seccion="Asistentes" titulo="Reunión" descripcion="Prepara la agenda, carga la transcripción, revisa el acta y confirma el PPC. Nada se emite ni se envía sin tu confirmación." />
      {id && reunionId ? <ReunionDetalle proyectoId={id} reunionId={reunionId} /> : null}
    </div>
  );
}
