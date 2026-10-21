"use client";

/**
 * Campo de RUT chileno con formato mientras se escribe y aviso de dígito
 * verificador incorrecto al salir del campo.
 *
 * Es la única pieza de entrada de RUT del producto (Parte A de la auditoría
 * 2026-10): antes cada pantalla formateaba a su manera y el login del portal
 * aceptaba RUT con el dígito verificador malo. La validación es la de
 * `@/lib/rut`, la misma que usa el servidor.
 *
 * Mientras se escribe NUNCA se muestra el error (sería ruido y castigo
 * prematuro); el aviso aparece al perder el foco, y sólo si hay algo escrito
 * que no termina de ser un RUT válido.
 */
import * as React from "react";
import { esRutValido, formatearRut } from "@/lib/rut";

export type VarianteInputRut = "panel" | "portal";

interface InputRutProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> {
  /** Valor del campo (texto tal como lo ve el usuario). */
  value: string;
  /** Se llama con el texto formateado. */
  onChange: (valor: string, esValido: boolean) => void;
  /** Estilo visual: el panel del ERP o el Portal del Trabajador. */
  variante?: VarianteInputRut;
  /** Fuerza el aviso de error aunque el campo no se haya tocado aún. */
  mostrarError?: boolean;
}

const ESTILO_CAMPO: Record<VarianteInputRut, string> = {
  panel:
    "min-h-11 w-full border border-[var(--text-primary)] bg-[var(--text-primary)]/[0.03] px-3 font-mono text-[13px] uppercase text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-[var(--primary)]",
  portal:
    "min-h-12 w-full border border-[var(--pt-border)] bg-[var(--pt-surface)] pl-11 text-[16px] text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] focus:border-[var(--pt-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]",
};

export function InputRut({
  value,
  onChange,
  variante = "panel",
  mostrarError = false,
  id,
  className,
  onBlur,
  ...resto
}: InputRutProps) {
  const [tocado, setTocado] = React.useState(false);

  const vacio = value.trim() === "";
  const valido = esRutValido(value);
  // El error sólo aparece al salir del campo (o si el padre lo fuerza) y con
  // algo escrito: un campo vacío no está "mal", está pendiente.
  const enError = (tocado || mostrarError) && !vacio && !valido;

  const idError = id ? `${id}-error` : undefined;

  function alCambiar(e: React.ChangeEvent<HTMLInputElement>) {
    const crudo = e.target.value;
    // Se formatea sólo si parece un RUT; si el usuario está escribiendo un
    // correo o cualquier otra cosa, no se le mete formato a la fuerza.
    const soloRut = /^[\d.\-kK\s]*$/.test(crudo);
    const valor = soloRut ? formatearRut(crudo) : crudo;
    onChange(valor, esRutValido(valor));
  }

  function alSalir(e: React.FocusEvent<HTMLInputElement>) {
    setTocado(true);
    onBlur?.(e);
  }

  return (
    <div className="w-full">
      <input
        {...resto}
        id={id}
        type="text"
        inputMode="text"
        autoComplete={resto.autoComplete ?? "username"}
        value={value}
        onChange={alCambiar}
        onBlur={alSalir}
        aria-invalid={enError || undefined}
        aria-describedby={enError ? idError : undefined}
        className={[
          ESTILO_CAMPO[variante],
          enError
            ? "border-[var(--status-error)] focus:border-[var(--status-error)]"
            : "",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
      />
      {enError && (
        <p
          id={idError}
          role="alert"
          className="mt-1.5 text-[11px] font-medium text-[var(--status-error)]"
        >
          Dígito verificador incorrecto
        </p>
      )}
    </div>
  );
}
