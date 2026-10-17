"use client";

/**
 * Tarjetas de resumen del inicio: una cifra que lleva a la página que la
 * explica, y la jornada de hoy con la última marca.
 */

import React from "react";
import Link from "next/link";
import { ChevronRight, LogIn } from "lucide-react";
import {
  BotonEnlace,
  Cifra,
  Estado,
  Tarjeta,
  type TonoEstado,
} from "@/components/portal/ui";
import {
  TEXTO_ESTADO_JORNADA,
  type EstadoJornada,
  type MarcaHoy,
} from "@/lib/portal/inicio";

/** Cifra completa que se toca para ir al detalle. */
export function TarjetaCifra({
  href,
  etiqueta,
  valor,
  unidad,
  detalle,
}: {
  href: string;
  etiqueta: string;
  valor: React.ReactNode;
  unidad?: string;
  detalle?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-28 items-center justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 transition-colors hover:bg-[var(--pt-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
    >
      <Cifra
        etiqueta={etiqueta}
        valor={valor}
        unidad={unidad}
        detalle={detalle}
      />
      <ChevronRight
        size={20}
        className="shrink-0 text-[var(--pt-text-muted)]"
        aria-hidden
      />
    </Link>
  );
}

const TONO_JORNADA: Record<EstadoJornada, TonoEstado> = {
  sin_marcas: "neutro",
  en_jornada: "ok",
  en_colacion: "pendiente",
  terminada: "neutro",
};

/** Jornada de hoy: estado, última marca y el botón para marcar o revisar. */
export function JornadaHoy({
  marcas,
  estado,
  disponible,
}: {
  marcas: MarcaHoy[];
  estado: EstadoJornada;
  disponible: boolean;
}) {
  const ultima = marcas[marcas.length - 1] ?? null;
  const terminada = estado === "terminada";
  return (
    <Tarjeta className="flex min-h-28 flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <Cifra
          etiqueta="Última marca de hoy"
          valor={ultima ? ultima.hora : "—"}
          detalle={
            ultima
              ? ultima.etiqueta
              : disponible
                ? "Aún no marcas tu entrada"
                : "No pudimos revisar tus marcas"
          }
        />
        {disponible && (
          <Estado tono={TONO_JORNADA[estado]}>
            {TEXTO_ESTADO_JORNADA[estado]}
          </Estado>
        )}
      </div>
      <BotonEnlace
        href="/portal/asistencia"
        variante={terminada ? "secundario" : "primario"}
        icono={terminada ? undefined : LogIn}
        completo
      >
        {ultima
          ? terminada
            ? "Ver mi asistencia"
            : "Marcar o revisar asistencia"
          : "Marcar asistencia"}
      </BotonEnlace>
    </Tarjeta>
  );
}
