"use client";

import React from "react";
import { Proximamente } from "@/components/ui/Proximamente";

export default function AsistenteIAPage() {
  return (
    <div className="flex flex-col min-h-full">
      <div className="flex flex-col mb-8 px-6 pt-6">
        <h1 className="text-3xl font-black text-zinc-900 dark:text-white font-sora">
          Asistente IA ObrasPro
        </h1>
        <p className="text-zinc-500 mt-2 font-medium max-w-2xl">
          Inteligencia artificial especializada en normativa de construcción chilena.
        </p>
      </div>
      
      <Proximamente 
        title="Copiloto de Obras" 
        description="Estamos entrenando nuestros modelos con la normativa chilena (OGUC, NCh, RIC, RIDAA) para brindarte respuestas precisas y confiables en terreno y en oficina técnica."
        type="ia"
        backUrl="/dashboard"
      />
    </div>
  );
}
