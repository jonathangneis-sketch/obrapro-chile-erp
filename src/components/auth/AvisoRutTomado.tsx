"use client";

/**
 * Aviso que aparece cuando el RUT de la empresa ya está registrado por otra
 * organización (409 `RUT_DUPLICADO` de `/api/org/crear`).
 *
 * Antes la persona veía un error y quedaba bloqueada para siempre. Ahora puede
 * revisar el RUT (si se equivocó) o crear su cuenta igual y reclamarlo: el
 * equipo de OBRA PRO le pide un documento del SII y, si corresponde, le asigna
 * el RUT. Ver `src/lib/services/reclamoRut.ts`.
 */
import React from "react";

interface Props {
  rut: string;
  cargando: boolean;
  onReclamar: () => void;
  onRevisar: () => void;
  /** Clases de los botones: la pantalla de acceso usa las de la landing (`lp-btn`). */
  clasePrimaria?: string;
  claseSecundaria?: string;
}

export function AvisoRutTomado({
  rut,
  cargando,
  onReclamar,
  onRevisar,
  clasePrimaria = "lp-btn lp-btn--primary",
  claseSecundaria = "lp-btn",
}: Props) {
  return (
    <div
      role="alert"
      className="rounded-lg border p-4 text-[0.875rem] leading-snug"
      style={{
        borderColor: "var(--status-warning)",
        background: "var(--bg-surface)",
        color: "var(--text-primary)",
      }}
    >
      <p className="font-semibold">El RUT {rut} ya está registrado en OBRA PRO.</p>
      <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
        Si te equivocaste al escribirlo, corrígelo. Si es el RUT de tu empresa, crea tu cuenta igual y
        lo revisamos: te escribiremos a tu correo para pedirte el e-RUT o la carpeta tributaria del SII.
        Mientras tanto puedes usar ObraPro con normalidad.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={cargando}
          onClick={onReclamar}
          className={clasePrimaria}
        >
          Crear cuenta y reclamar el RUT
        </button>
        <button type="button" disabled={cargando} onClick={onRevisar} className={claseSecundaria}>
          Corregir el RUT
        </button>
      </div>
    </div>
  );
}
