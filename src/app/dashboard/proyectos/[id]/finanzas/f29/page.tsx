import { BarChart3 } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { F29ConsolidadoView } from "@/components/finanzas/F29ConsolidadoView";

export default async function F29Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 @md:px-6 @md:pt-6">
      <EncabezadoPagina
        seccion="Finanzas · Tributario"
        icono={BarChart3}
        titulo="Consolidado F29"
        descripcion="Cálculo proyectado del Formulario 29 cruzando IVA Débito (Ventas) e IVA Crédito (Compras)."
      />
      <F29ConsolidadoView projectId={resolvedParams.id} />
    </div>
  );
}
