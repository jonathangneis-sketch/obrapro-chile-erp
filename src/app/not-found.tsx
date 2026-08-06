import Link from "next/link";

/**
 * 404 a nivel de toda la app — antes no existía, así que cualquier URL
 * inválida (link roto, typo, marcador viejo) mostraba la página genérica
 * de Next.js, rompiendo la identidad de marca en el primer punto de
 * contacto de un usuario que llega por un link equivocado.
 */
export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        background: "var(--bg-base)",
        color: "var(--text-primary)",
        textAlign: "center",
        gap: "1rem",
      }}
    >
      <div
        style={{
          fontSize: "13px",
          fontWeight: 800,
          letterSpacing: "0.3em",
          textTransform: "uppercase",
          color: "var(--accent)",
        }}
      >
        Error 404
      </div>
      <h1 style={{ fontSize: "28px", fontWeight: 900, margin: 0 }}>
        Esta página no existe
      </h1>
      <p
        style={{
          fontSize: "14px",
          color: "var(--text-secondary)",
          maxWidth: 420,
          lineHeight: 1.6,
        }}
      >
        Revisa el enlace o vuelve al Centro de Operaciones.
      </p>
      <Link
        href="/dashboard"
        style={{
          marginTop: "0.5rem",
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "12px 24px",
          background: "var(--primary)",
          color: "#fff",
          borderRadius: "999px",
          fontWeight: 700,
          fontSize: "13px",
          textDecoration: "none",
        }}
      >
        Volver al Dashboard
      </Link>
    </div>
  );
}
