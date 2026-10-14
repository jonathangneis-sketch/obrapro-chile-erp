"use client";

import { useParams } from "next/navigation";
import { ScrollText } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { RevisorContratosWorkspace } from "@/components/asistentes/contratos/RevisorContratosWorkspace";

/**
 * Asistente 04 · Revisor de contratos.
 * /dashboard/proyectos/[id]/asistentes/revisor-contratos
 *
 * El «Volver» al índice de asistentes lo dibuja el layout del proyecto (sube un
 * nivel en la ruta), igual que en el resto de las páginas de obra.
 */
export default function RevisorContratosPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 md:px-8 lg:pb-10">
      <EncabezadoPagina
        icono={ScrollText}
        seccion="Asistentes"
        titulo="Revisor de contratos"
        descripcion="Sube bases, TDR, contrato, adendas y respuestas a consultas. El asistente señala riesgos con la cláusula y la página, calcula el impacto de las multas, detecta conflictos entre documentos y dice lo que no está. Cada cita se comprueba contra el texto original."
      />
      {id ? <RevisorContratosWorkspace proyectoId={id} /> : null}
    </div>
  );
}
