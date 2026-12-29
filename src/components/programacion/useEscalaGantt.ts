"use client";

import { useState } from "react";
import { escalaInicial, type EscalaGantt } from "./escalaGantt";

/**
 * Escala del calendario. Se decide una vez, al cargar la obra, y después solo la
 * cambia la persona: editar una fecha no debe mover la vista.
 */
export function useEscalaGantt(cargando: boolean, inicioISO: string | null, terminoISO: string | null) {
  const [escala, setEscala] = useState<EscalaGantt | null>(null);
  if (escala === null && !cargando && inicioISO) setEscala(escalaInicial(inicioISO, terminoISO));
  return [escala ?? "dia", setEscala] as const;
}
