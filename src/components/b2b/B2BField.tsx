import React from "react";
import { cn } from "@/lib/utils";

export interface B2BFieldProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Opcional: si no se entrega se genera uno estable con useId. */
  id?: string;
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

/** Campo canónico: etiqueta, control asociado, ayuda y error accesibles. */
export function B2BField({
  id: idProp,
  label,
  help,
  error,
  required,
  children,
  className,
  ...props
}: B2BFieldProps) {
  const idGenerado = React.useId();
  const id = idProp ?? idGenerado;
  const describedBy =
    [help ? `${id}-help` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className={cn("grid gap-2", className)} {...props}>
      <label
        htmlFor={id}
        className="text-caption font-semibold text-[var(--text-primary)]"
      >
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {React.isValidElement<{
        id?: string;
        "aria-describedby"?: string;
        "aria-invalid"?: boolean;
        "aria-required"?: boolean;
      }>(children)
        ? React.cloneElement(children, {
            id,
            "aria-describedby": describedBy,
            "aria-invalid": error ? true : undefined,
            "aria-required": required ? true : undefined,
          })
        : children}
      {help ? (
        <p id={`${id}-help`} className="text-caption text-[var(--text-muted)]">
          {help}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-caption text-[var(--status-error)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
