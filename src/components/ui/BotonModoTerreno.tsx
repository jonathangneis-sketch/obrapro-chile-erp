"use client";

import React from "react";
import { SunMedium } from "lucide-react";
import { useModoTerreno } from "@/hooks/useModoTerreno";
import { B2BButton } from "@/components/b2b";

interface BotonModoTerrenoProps {
  className?: string;
}

export function BotonModoTerreno({ className }: BotonModoTerrenoProps) {
  const { esModoTerreno, alternarModoTerreno } = useModoTerreno();

  return (
    <B2BButton
      type="button"
      variant={esModoTerreno ? "primary" : "outline"}
      tamano="sm"
      icon={SunMedium}
      onClick={alternarModoTerreno}
      className={className}
      aria-pressed={esModoTerreno}
      title={
        esModoTerreno
          ? "Modo Terreno activo (Alto contraste) — Clic para desactivar"
          : "Activar Modo Terreno (Alto contraste para obra)"
      }
    >
      <span>{esModoTerreno ? "Terreno: ON" : "Modo Terreno"}</span>
    </B2BButton>
  );
}
