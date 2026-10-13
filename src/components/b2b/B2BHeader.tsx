import React from "react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

interface B2BHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Alias del encabezado estándar (`EncabezadoPagina`) con la firma del kit B2B.
 * Antes dibujaba su propio título y subtítulo en mono; ahora todas las páginas
 * comparten un solo encabezado.
 */
export function B2BHeader({ title, subtitle, children, className }: B2BHeaderProps) {
  return <EncabezadoPagina titulo={title} descripcion={subtitle} acciones={children} className={className} />;
}
