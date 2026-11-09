"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { PantallaError } from "@/components/ui/PantallaError";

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

  // El mensaje técnico del error nunca se muestra a la persona (puede filtrar
  // nombres de colección de Firestore, rutas de API o mensajes de SDK); solo el
  // digest, para correlacionar con los registros si reporta el problema.
  return <PantallaError codigo={error.digest} onReintentar={reset} />;
}
