import React from "react";
import { Calculator } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import EstudioEjecucionModule from "@/components/apus/EstudioEjecucionModule";

export const metadata = {
  title: "Presupuestos y APU - ObraPro",
};

export default function PresupuestosPage() {
  return (
    <div className="flex min-h-full flex-col bg-[var(--bg-base)]">
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-6">
        <EncabezadoPagina
          seccion="Estudio y Ejecución"
          icono={Calculator}
          titulo="Presupuestos y APU"
          descripcion="Estudio de obra, análisis de precios unitarios, presupuesto, costos, estados de pago y cierre."
          className="mb-4 pb-4"
        />
      </div>
      <EstudioEjecucionModule />
    </div>
  );
}
