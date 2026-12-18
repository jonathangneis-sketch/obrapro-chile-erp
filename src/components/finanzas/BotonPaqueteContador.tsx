"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { B2BButton } from "@/components/b2b/B2BButton";
import { descargarPaqueteContador } from "@/lib/services/paqueteContadorClient";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import type { LibroResumen } from "@/types/finanzas";

/**
 * Descarga UN .zip con los libros del mes ya calculados en la pantalla (no
 * vuelve a consultar nada), el libro de remuneraciones si se puede y un LEEME.
 * Queda desactivado mientras los libros no correspondan al mes elegido.
 */
export function BotonPaqueteContador({
  periodo,
  libroCompras,
  libroVentas,
  cargando,
}: {
  periodo: string;
  libroCompras: LibroResumen | null;
  libroVentas: LibroResumen | null;
  /** Los libros se están recalculando. */
  cargando: boolean;
}) {
  const [generando, setGenerando] = useState(false);
  const listos =
    !cargando &&
    !!libroCompras &&
    !!libroVentas &&
    libroCompras.periodo === periodo &&
    libroVentas.periodo === periodo;

  const descargar = async () => {
    if (!listos || !libroCompras || !libroVentas || generando) return;
    setGenerando(true);
    try {
      const r = await descargarPaqueteContador({ periodo, libroCompras, libroVentas });
      if (!r.descargado) {
        toast.info("No hay documentos ni remuneraciones en ese mes, así que no se generó el paquete.");
      } else if (r.incluyeLre) {
        toast.success("Paquete descargado: libros de compras y ventas, remuneraciones e indicaciones.");
      } else {
        toast.success(
          "Paquete descargado con los libros de compras y ventas. No incluye remuneraciones; el archivo LEEME.txt explica el motivo.",
        );
      }
    } catch (err) {
      console.error("Error generando el paquete para el contador:", err);
      toast.error(mensajeErrorUsuario(err, "No se pudo generar el paquete para el contador."));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <B2BButton
      onClick={() => void descargar()}
      disabled={!listos}
      cargando={generando}
      variant="primary"
      icon={Download}
      className="flex"
    >
      Descargar paquete para el contador
    </B2BButton>
  );
}
