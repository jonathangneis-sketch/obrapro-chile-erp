"use client";
import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class DebugErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Solo loguear en desarrollo — nunca exponer stack en producción
    if (process.env.NODE_ENV !== "production") {
      console.error("ErrorBoundary:", error, errorInfo);
    }
  }

  public render() {
    if (this.state.hasError) {
      const isDev = process.env.NODE_ENV !== "production";
      return (
        <div
          style={{
            padding: "24px",
            background: "var(--bg-surface, #0f172a)",
            color: "var(--text-primary, #e2e8f0)",
            border: "1px solid #ef4444",
            borderRadius: "8px",
            margin: "16px",
          }}
        >
          <h2 style={{ color: "#ef4444", marginBottom: "8px" }}>
            Error inesperado
          </h2>
          <p style={{ color: "var(--text-muted, #94a3b8)", fontSize: "var(--tipo-cuerpo)" }}>
            Algo salió mal. Por favor recarga la página.
          </p>
          {isDev && (
            <pre
              style={{
                marginTop: "16px",
                fontSize: "var(--tipo-caption)",
                opacity: 0.7,
                whiteSpace: "pre-wrap",
              }}
            >
              {this.state.error?.message}
            </pre>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
