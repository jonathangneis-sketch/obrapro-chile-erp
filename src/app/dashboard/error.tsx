"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[DashboardError]", error);
    Sentry.captureException(error);
  }, [error]);

  // No exponer el mensaje crudo del error a un usuario final en producción
  // (puede filtrar detalles internos: nombres de colección de Firestore,
  // rutas de API, mensajes de SDK) — mismo criterio ya aplicado en
  // DebugErrorBoundary.tsx. El digest queda visible para poder correlacionar
  // con los logs del servidor si el usuario reporta el problema.
  const mensaje =
    process.env.NODE_ENV !== "production"
      ? error.message || "Error inesperado al cargar el módulo."
      : "Ocurrió un problema al cargar este módulo. Intenta recargar la página; si persiste, contacta a soporte" +
        (error.digest ? ` (código ${error.digest})` : "") +
        ".";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
        flexDirection: "column",
        gap: "1.5rem",
        padding: "2rem",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.92)",
          border: "1px solid rgba(220,38,38,0.3)",
          borderRadius: 12,
          padding: "2.5rem",
          maxWidth: 480,
          textAlign: "center",
          boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "rgba(220,38,38,0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 1.25rem",
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#DC2626"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <p
          style={{
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: "0.35em",
            color: "#DC2626",
            textTransform: "uppercase",
            marginBottom: "0.5rem",
          }}
        >
          Error de Módulo
        </p>

        <h2
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: "#1E3A5F",
            marginBottom: "0.75rem",
          }}
        >
          Algo salió mal
        </h2>

        <p
          style={{
            fontSize: 13,
            color: "#64748B",
            marginBottom: "1.5rem",
            lineHeight: 1.6,
          }}
        >
          {mensaje}
        </p>

        <button
          onClick={reset}
          style={{
            background: "#2D6BE4",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            padding: "0.625rem 1.5rem",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
            letterSpacing: "0.05em",
          }}
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
