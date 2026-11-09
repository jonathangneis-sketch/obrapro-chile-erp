"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

interface ModuleErrorBoundaryProps {
  children: React.ReactNode;
  /** Título mostrado al usuario. Por defecto "Error en el módulo". */
  title?: string;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error boundary de módulo. Aísla el fallo de una pantalla para que no tumbe
 * el dashboard completo. Usa exclusivamente tokens del sistema de diseño
 * (`--status-error`, `--bg-surface`), así que respeta todos los temas.
 *
 * Reemplaza las copias locales `LocalErrorBoundary` que vivían duplicadas en
 * cada página de Finanzas con colores Tailwind estáticos (colores del sistema anterior).
 */
export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ModuleErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="p-6 m-6 flex gap-3 items-start"
          style={{
            background:
              "color-mix(in srgb, var(--status-error) 8%, var(--bg-surface))",
            border:
              "1px solid color-mix(in srgb, var(--status-error) 35%, transparent)",
            color: "var(--text-primary)",
          }}
        >
          <AlertTriangle
            size={20}
            style={{ color: "var(--status-error)" }}
            className="shrink-0 mt-0.5"
          />
          <div>
            <h2 className="font-mono font-black text-base uppercase tracking-tight">
              {this.props.title ?? "Error en el módulo"}
            </h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              {mensajeErrorUsuario(this.state.error, "Esta sección tuvo un problema al mostrarse. Recarga la página para reintentar.")}
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
