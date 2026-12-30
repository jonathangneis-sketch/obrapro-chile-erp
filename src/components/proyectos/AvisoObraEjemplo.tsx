"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { Info } from "lucide-react";
import { B2BButton } from "@/components/b2b";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useObraEjemplo } from "@/hooks/useObraEjemplo";
import { AVISO_OBRA_EJEMPLO } from "@/lib/domain/proyectos/obraEjemploId";

const ROLES_BORRAR = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"];

/**
 * Franja fija arriba de cada pantalla de la obra de ejemplo: deja claro que
 * los datos son ficticios y permite borrarla con un clic (solo a quien puede
 * crear obras). Nunca se oculta mientras la obra exista.
 */
export function AvisoObraEjemplo() {
  const router = useRouter();
  const { sesion } = useAuth();
  const { trabajando, borrar } = useObraEjemplo(false);
  const puedeBorrar = ROLES_BORRAR.includes(sesion?.rolAplicacion ?? "");
  const [abierto, setAbierto] = useState(false);

  const quitar = async () => {
    try {
      await borrar();
      setAbierto(false);
      toast.success("Obra de ejemplo borrada.");
      router.push("/dashboard");
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo borrar la obra de ejemplo."));
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-3 md:px-8">
      <div
        role="note"
        className="flex flex-col gap-2 border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-3 @xl:flex-row @xl:items-center @xl:justify-between"
      >
        <p className="flex min-w-0 items-start gap-2 break-words text-[12.5px] text-[var(--text-primary)]">
          <Info size={15} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" aria-hidden />
          <span>{AVISO_OBRA_EJEMPLO}</span>
        </p>
        {puedeBorrar && (
          <B2BButton variant="outline" tamano="sm" onClick={() => setAbierto(true)} className="shrink-0">
            Borrar obra de ejemplo
          </B2BButton>
        )}
      </div>
      <B2BConfirmModal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        onConfirmar={quitar}
        cargando={trabajando}
        titulo="Borrar la obra de ejemplo"
        mensaje="Se borra la obra de ejemplo con su presupuesto, avance y estados de pago. No se puede deshacer, pero puedes volver a cargarla desde el inicio."
        textoConfirmar="Borrar obra de ejemplo"
      />
    </div>
  );
}
