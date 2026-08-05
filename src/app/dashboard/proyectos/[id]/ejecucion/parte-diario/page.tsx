"use client";

import { useParams } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

// ⚠ Auditoría 4-ago-2026: esta ruta tenía inputs no controlados (sin
// onChange) con valores de ejemplo precargados y un botón "Guardar Parte"
// sin onClick — el usuario podía "llenar" el reporte diario creyendo que
// quedaba registrado y nada se persistía. Existe un servicio real
// (parteDiarioService.guardarParteDiario, escribe a
// proyectos/{id}/partes_diarios) pero está huérfano, y además hay 3 rutas
// de datos distintas para partes diarios sin consolidar (offlineQueueService,
// colección plana raíz, y este servicio) — cablear esta pantalla a un cuarto
// camino profundizaría el fork en vez de resolverlo. Se retira la maqueta
// hasta que el fork de datos se resuelva y se cablee de verdad.
export default function ParteDiarioPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <EstadoNoDisponible
      icon={ClipboardList}
      titulo="Parte Diario"
      descripcion="El registro de dotación, actividades y novedades del día todavía no persiste en ningún lado desde esta pantalla — antes lo parecía, pero no se guardaba nada."
      yaExiste={[
        "Servicio real de guardado (parteDiarioService) existe pero no está conectado a ninguna UI",
        "Pendiente: consolidar las 3 rutas de datos de partes diarios antes de cablear esta pantalla",
      ]}
      backHref={`/dashboard/proyectos/${id}/ejecucion`}
      backLabel="Volver a Ejecución"
    />
  );
}
