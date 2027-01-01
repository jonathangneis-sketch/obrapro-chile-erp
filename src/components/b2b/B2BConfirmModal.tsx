"use client";

/**
 * Diálogo de confirmación canónico sobre B2BModal + B2BButton.
 * Reemplaza a `window.confirm` en acciones destructivas o irreversibles
 * sin bloquear el hilo principal y conservando foco, Escape y tokens ObraPro.
 */

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BModal } from "@/components/b2b/B2BModal";

export interface B2BConfirmModalProps {
  abierto: boolean;
  onCerrar: () => void;
  onConfirmar: () => void | Promise<void>;
  titulo: React.ReactNode;
  mensaje: React.ReactNode;
  descripcion?: React.ReactNode;
  textoConfirmar?: string;
  textoCancelar?: string;
  variante?: "peligro" | "primary";
  icono?: React.ElementType;
  cargando?: boolean;
}

export function B2BConfirmModal({
  abierto,
  onCerrar,
  onConfirmar,
  titulo,
  mensaje,
  descripcion,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  variante = "peligro",
  icono = AlertTriangle,
  cargando = false,
}: B2BConfirmModalProps) {
  const cerrarSeguro = () => {
    if (cargando) return;
    onCerrar();
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={cerrarSeguro}
      titulo={titulo}
      descripcion={descripcion}
      icono={icono}
      tamano="sm"
      cerrarAlClicFuera={!cargando}
      pie={
        <>
          <B2BButton
            type="button"
            variant="outline"
            onClick={cerrarSeguro}
            disabled={cargando}
          >
            {textoCancelar}
          </B2BButton>
          <B2BButton
            type="button"
            variant={variante}
            cargando={cargando}
            disabled={cargando}
            onClick={() => void onConfirmar()}
          >
            {textoConfirmar}
          </B2BButton>
        </>
      }
    >
      <p className="text-cuerpo leading-relaxed text-[var(--text-secondary)]">
        {mensaje}
      </p>
    </B2BModal>
  );
}
