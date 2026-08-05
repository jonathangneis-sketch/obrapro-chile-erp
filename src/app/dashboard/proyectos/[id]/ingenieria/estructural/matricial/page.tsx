"use client";

import { useParams } from "next/navigation";
import { Grid3x3 } from "lucide-react";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

export default function MatricialPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <EstadoNoDisponible
      icon={Grid3x3}
      titulo="Análisis Matricial de Estructuras"
      descripcion="El editor de geometría (nodos, elementos y cargas) todavía no está construido. Sin un modelo real que analizar, esta pantalla no muestra desplazamientos ni esfuerzos."
      yaExiste={[
        "Solver de rigidez directa 2D (reticulado y pórtico), validado contra 4 soluciones cerradas",
        "Visualización de forma deformada, momento y axial, lista para conectar",
        "Falta: editor visual de nodos/elementos/cargas que alimente al solver",
      ]}
      backHref={`/dashboard/proyectos/${id}/ingenieria/estructural`}
      backLabel="Volver a Ingeniería Estructural"
    />
  );
}
