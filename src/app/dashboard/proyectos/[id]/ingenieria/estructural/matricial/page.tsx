"use client";

import { useParams } from "next/navigation";
import { Grid3x3 } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

export default function MatricialPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 @md:p-6">
      <B2BPanel relleno="normal" marcas>
        <p
          className="text-[12px] leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          La pantalla no genera un proyecto estructural. El análisis ejecutivo y
          las fundaciones requieren revisión y firma del profesional competente;
          cualquier cálculo de esta sección es de referencia.
        </p>
      </B2BPanel>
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
    </div>
  );
}
