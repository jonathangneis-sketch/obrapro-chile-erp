"use client";

import { useParams } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { LookaheadWorkspace } from "@/components/asistentes/lookahead/LookaheadWorkspace";

/**
 * Asistente 01 · Lookahead de 4 semanas.
 * /dashboard/proyectos/[id]/asistentes/lookahead
 *
 * El cálculo es determinista y funciona con cualquier plan; solo el resumen
 * redactado con IA exige un plan que la incluya. El «Volver» a Asistentes lo
 * dibuja el layout del proyecto (sube un nivel en la ruta).
 */
export default function LookaheadAsistentePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 pt-4 @md:px-8 lg:pb-10">
      <EncabezadoPagina
        icono={CalendarRange}
        seccion="Asistentes"
        titulo="Lookahead de 4 semanas"
        descripcion="Qué actividades de las próximas semanas están listas, cuáles tienen restricciones y quién las libera. El código cruza el cronograma con compras, consultas de diseño, cuadrillas y permisos; no inventa lo que falta."
      />
      {id ? <LookaheadWorkspace proyectoId={id} /> : null}
    </div>
  );
}
