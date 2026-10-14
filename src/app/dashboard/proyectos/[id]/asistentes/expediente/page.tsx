"use client";

import { useParams } from "next/navigation";
import { BookOpenText } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { ExpedienteWorkspace } from "@/components/asistentes/expediente/ExpedienteWorkspace";

/**
 * Asistente 05 · Cerebro del expediente.
 * /dashboard/proyectos/[id]/asistentes/expediente
 *
 * El «Volver» al índice de asistentes lo dibuja el layout del proyecto (sube un
 * nivel en la ruta), igual que en el resto de las páginas de obra.
 */
export default function ExpedienteAsistentePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 md:px-8 lg:pb-10">
      <EncabezadoPagina
        icono={BookOpenText}
        seccion="Asistentes"
        titulo="Cerebro del expediente"
        descripcion="Pregunta sobre las especificaciones, planos, memorias, consultas y normas de esta obra. Cada respuesta cita el documento y la página, y el servidor comprueba que la cita exista."
      />
      {id ? <ExpedienteWorkspace proyectoId={id} /> : null}
    </div>
  );
}
