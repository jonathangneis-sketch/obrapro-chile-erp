"use client";

import React from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { Estado, Lista } from "@/components/portal/ui";
import { hora } from "@/lib/portal/fechas";
import { ETIQUETA_MARCA, type EstadoHoy, type MarcaVista } from "./marcas";

function Paso({ titulo, marca }: { titulo: string; marca: MarcaVista | null }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      {marca ? (
        <CheckCircle2 size={20} className="shrink-0 text-[var(--pt-ok)]" aria-hidden />
      ) : (
        <Circle size={20} strokeWidth={1.5} className="shrink-0 text-[var(--pt-text-muted)]" aria-hidden />
      )}
      <span className="flex-1 text-[15px] font-medium text-[var(--pt-text)]">{titulo}</span>
      {marca ? (
        <span className="font-mono text-[20px] font-bold text-[var(--pt-text)] pt-num">{hora(marca.timestamp)}</span>
      ) : (
        <span className="text-[14px] text-[var(--pt-text-muted)]">Sin marcar</span>
      )}
    </div>
  );
}

/** Lo que llevas marcado hoy: entrada, colación y salida, cada una con su hora. */
export function EstadoHoyTarjeta({ estado }: { estado: EstadoHoy }) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] text-[var(--pt-text-soft)]">
          {estado.cerrada
            ? "Tu jornada de hoy ya está cerrada."
            : estado.entrada
              ? "Estás en jornada."
              : "Todavía no marcas entrada hoy."}
        </p>
        <Estado tono={estado.cerrada ? "ok" : estado.entrada ? "neutro" : "pendiente"} sinIcono={false}>
          {estado.cerrada ? "Completa" : estado.entrada ? "En curso" : "Sin entrada"}
        </Estado>
      </div>
      <Lista>
        <Paso titulo={ETIQUETA_MARCA.entrada} marca={estado.entrada} />
        <Paso titulo={ETIQUETA_MARCA.inicio_colacion} marca={estado.inicioColacion} />
        <Paso titulo={ETIQUETA_MARCA.fin_colacion} marca={estado.finColacion} />
        <Paso titulo={ETIQUETA_MARCA.salida} marca={estado.salida} />
      </Lista>
    </div>
  );
}
