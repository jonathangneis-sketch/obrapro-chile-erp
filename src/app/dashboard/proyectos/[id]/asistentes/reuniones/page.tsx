"use client";

import { useParams } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { ListaReuniones } from "@/components/asistentes/reuniones/ListaReuniones";

/**
 * Asistente 02 · Secretario de reuniones.
 * /dashboard/proyectos/[id]/asistentes/reuniones
 *
 * El «Volver» a Asistentes lo dibuja el layout del proyecto (sube un nivel en la ruta).
 */
export default function ReunionesAsistentePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 @md:px-8 lg:pb-10">
      <EncabezadoPagina
        icono={ClipboardList}
        seccion="Asistentes"
        titulo="Secretario de reuniones"
        descripcion="Agenda armada con los datos de la obra, acta con cada cita verificada contra la transcripción, compromisos con seguimiento y PPC semanal calculado por el sistema. Trabaja con texto (.txt, .vtt, .srt, .docx o pegado); no transcribe audio."
      />
      {id ? <ListaReuniones proyectoId={id} /> : null}
    </div>
  );
}
