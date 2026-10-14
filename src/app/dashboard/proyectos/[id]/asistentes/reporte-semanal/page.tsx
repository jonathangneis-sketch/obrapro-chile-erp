"use client";

import { useParams } from "next/navigation";
import { FileChartLine } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { ReporteSemanalWorkspace } from "@/components/asistentes/reporte-semanal/ReporteSemanalWorkspace";

/**
 * Asistente 03 · Reporte del domingo.
 * /dashboard/proyectos/[id]/asistentes/reporte-semanal
 *
 * El «Volver» a Asistentes lo dibuja el layout del proyecto (sube un nivel en la ruta).
 */
export default function ReporteSemanalAsistentePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 @md:px-8 lg:pb-10">
      <EncabezadoPagina
        icono={FileChartLine}
        seccion="Asistentes"
        titulo="Reporte del domingo"
        descripcion="Informe semanal de la obra con curva S, SPI, PPC, partidas más atrasadas, fotos e incidencias. El sistema calcula las cifras; el asistente solo redacta el resumen sobre ellas, y tú lo revisas antes de usarlo."
      />
      {id ? <ReporteSemanalWorkspace proyectoId={id} /> : null}
    </div>
  );
}
