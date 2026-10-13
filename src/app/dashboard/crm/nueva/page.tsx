import React from "react";
import Link from "next/link";
import { ChevronLeft, Target } from "lucide-react";
import { PropuestaForm } from "@/components/crm/PropuestaForm";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

export default function NuevaPropuestaPage() {
  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-inter">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <Link
          href="/dashboard/crm"
          aria-label="Volver al cotizador"
          className="mb-3 inline-flex w-9 h-9 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors border border-transparent hover:border-[var(--border-default)]"
        >
          <ChevronLeft size={18} strokeWidth={2.5} aria-hidden />
        </Link>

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
