"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * Último recurso: se dibuja fuera del layout raíz, así que no cuenta con las
 * variables del sistema ni con el kit; por eso lleva sus propios valores.
 * Mensaje en palabras de persona y una sola acción.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="es">
      <body style={{ margin: 0 }}>
        <div
          style={{
            minHeight: "100dvh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            fontFamily: "system-ui, sans-serif",
            color: "#050505",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 460,
              border: "1px solid #050505",
              padding: "1.5rem",
              textAlign: "center",
            }}
          >
            <h1 style={{ fontSize: 22, margin: "0 0 0.75rem" }}>
              No pudimos abrir la aplicación
            </h1>
            <p style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 1.5rem" }}>
              Tus datos están a salvo y ya avisamos a soporte. Recarga para
              intentar de nuevo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 48,
                padding: "0 1.5rem",
                background: "#050505",
                color: "#fff",
                border: "none",
                cursor: "pointer",
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              Recargar
            </button>
            {error.digest && (
              <p style={{ fontSize: 11, marginTop: "1.25rem", opacity: 0.7 }}>
                Código de soporte: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
