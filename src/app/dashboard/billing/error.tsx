"use client";

export default function BillingError({ reset }: { reset: () => void }) {
  return (
    <div
      style={{
        padding: "48px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
        color: "var(--text-secondary)",
      }}
    >
      <p style={{ fontSize: "var(--tipo-cuerpo)" }}>
        No se pudo cargar la página de suscripción.
      </p>
      <button
        onClick={reset}
        style={{
          padding: "8px 20px",
          background: "var(--primary)",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          fontSize: "var(--tipo-caption)",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Reintentar
      </button>
    </div>
  );
}
