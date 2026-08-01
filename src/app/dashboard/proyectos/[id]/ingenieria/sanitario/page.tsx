"use client";

/**
 * Ingeniería Sanitaria — herramienta real (antes era una maqueta estática).
 *
 * La página mostraba una tabla UEH hardcodeada sin usar el motor sanitario
 * (calcularQMP, RIDAA / NCh 2485). El componente MemoriaSanitaria (963 líneas:
 * redes de agua fría/caliente y alcantarillado, equivalencia hidráulica,
 * presiones y exportación) existía pero estaba huérfano. Ahora la ruta monta la
 * herramienta real, escopada al proyecto activo.
 */

import { useParams } from "next/navigation";
import MemoriaSanitaria from "@/components/engineering/sanitario/MemoriaSanitaria";

export default function SanitarioPage() {
  const { id } = useParams<{ id: string }>();
  return <MemoriaSanitaria projectId={id} />;
}
