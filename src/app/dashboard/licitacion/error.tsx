"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem 1rem",
        background: "#F4F6F9",
      }}
    >
      <div
        style={{
          background: "rgba(255,255,255,0.92)",
          border: "1px solid rgba(220,38,38,0.2)",
          borderRadius: 16,
          padding: "2.5rem clamp(1.25rem, 6vw, 3rem)",
          textAlign: "center",
          maxWidth: 420,
          boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            background: "rgba(220,38,38,0.08)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 1.25rem",
          }}
        >
          <AlertTriangle size={22} color="#DC2626" />
        </div>
        <h2
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: "#1E3A5F",
            marginBottom: 8,
            letterSpacing: "-0.02em",
          }}
        >
          Error inesperado
        </h2>
        <p
          style={{
            fontSize: 12,
            color: "#64748B",
            marginBottom: "1.75rem",
            lineHeight: 1.6,
          }}
        >
          {error.message || "Ocurrió un error al cargar esta sección."}
        </p>
        <button
          onClick={reset}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 20px",
            background: "#2D6BE4",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.05em",
            cursor: "pointer",
            textTransform: "uppercase" as const,
          }}
        >
          <RotateCcw size={14} /> Reintentar
        </button>
      </div>
    </div>
  );
}
