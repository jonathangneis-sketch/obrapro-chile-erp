"use client";

/**
 * Botón "Archivar proyecto" / "Reabrir" con confirmación (sin `window.confirm`).
 *
 * Archivar saca la obra del portafolio y libera un lugar del plan; reabrir la
 * vuelve a poner en marcha y, si el plan no tiene lugar, el servidor lo avisa
 * con el mismo mensaje del límite (aquí se muestra tal cual, con "Ver planes").
 * Solo lo ven los roles que pueden hacerlo (la ruta lo vuelve a exigir).
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/utils/authFetch";

/** Mismos roles que acepta `POST /api/projects/[id]/archivar`. */
const ROLES_QUE_ARCHIVAN = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"];

interface Props {
  proyectoId: string;
  /** true = el proyecto está archivado o terminado (se ofrece Reabrir). */
  archivado: boolean;
  /** Se llama tras un cambio exitoso para refrescar la pantalla. */
  onCambio: () => void;
  tamano?: "sm" | "md";
}

export function ControlArchivarProyecto({ proyectoId, archivado, onCambio, tamano = "md" }: Props) {
  const { sesion } = useAuth();
  const router = useRouter();
  const [abierto, setAbierto] = React.useState(false);
  const [cargando, setCargando] = React.useState(false);

  if (!sesion?.rolAplicacion || !ROLES_QUE_ARCHIVAN.includes(sesion.rolAplicacion)) return null;

  const accion = archivado ? "reabrir" : "archivar";

  const confirmar = async () => {
    setCargando(true);
    try {
      const res = await authFetch(`/api/projects/${proyectoId}/archivar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion }),
      });
      const datos = (await res.json().catch(() => ({}))) as { error?: string; upgrade?: boolean };
      if (!res.ok) {
        toast.error(
          datos.error ?? (archivado ? "No se pudo reabrir el proyecto." : "No se pudo archivar el proyecto."),
          datos.upgrade
            ? { action: { label: "Ver planes", onClick: () => router.push("/dashboard/billing") } }
            : undefined,
        );
        return;
      }
      toast.success(archivado ? "Proyecto reabierto." : "Proyecto archivado. Ya no ocupa un lugar de tu plan.");
      setAbierto(false);
      onCambio();
    } catch {
      toast.error("No se pudo completar la acción. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <B2BButton
        type="button"
        variant="outline"
        tamano={tamano}
        icon={archivado ? ArchiveRestore : Archive}
        onClick={(e) => {
          e.stopPropagation();
          setAbierto(true);
        }}
      >
        {archivado ? "Reabrir" : "Archivar proyecto"}
      </B2BButton>
      <B2BConfirmModal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        onConfirmar={confirmar}
        cargando={cargando}
        variante="primary"
        icono={archivado ? ArchiveRestore : Archive}
        titulo={archivado ? "Reabrir este proyecto" : "Archivar este proyecto"}
        mensaje={
          archivado
            ? "El proyecto vuelve a tu portafolio y ocupa un lugar de tu plan. Si ya usaste todos los lugares, te avisaremos."
            : "El proyecto sale del portafolio y deja de ocupar un lugar de tu plan. No se borra nada: lo encuentras en el Archivo histórico y puedes reabrirlo cuando quieras."
        }
        textoConfirmar={archivado ? "Reabrir proyecto" : "Archivar proyecto"}
      />
    </>
  );
}
