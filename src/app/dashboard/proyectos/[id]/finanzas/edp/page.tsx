"use client";

/**
 * Estados de Pago (EDP) — vista real (antes era una maqueta con MOCK_EDP).
 *
 * La página renderizaba 3 filas hardcodeadas (EDP-001..003) con colores
 * estáticos. El componente EstadosPagoView (1082 líneas: lista real vía
 * FinanzasRepository.listEstadosDePago, flujo de estados borrador→pago,
 * timeline y paso a cuentas por cobrar) existía pero estaba HUÉRFANO. Ahora
 * la ruta monta la vista real escopada al proyecto.
 */

import { useParams } from "next/navigation";
import { EstadosPagoView } from "@/components/finanzas/EstadosPagoView";

export default function EDPPage() {
  const { id } = useParams<{ id: string }>();
  return <EstadosPagoView projectId={id} />;
}
