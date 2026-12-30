import React from "react";
import { BackLink } from "@/components/kernel/BackLink";
import { Target } from "lucide-react";
import { PropuestaForm } from "@/components/crm/PropuestaForm";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

export default function NuevaPropuestaPage() {
  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-inter">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <BackLink href="/dashboard/crm" label="Volver a Clientes y negocios" />
        <EncabezadoPagina
          seccion="CRM"
          icono={Target}
          titulo="Nueva propuesta comercial"
          descripcion="Ingresa los datos del cliente privado y describe el requerimiento. La Inteligencia Artificial cruzará la información con la base de precios unitarios para generar un presupuesto instantáneo."
        />

        {/* Carga del componente Client-Side */}
        <PropuestaForm />
      </div>
    </div>
  );
}
