"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";

/**
 * Error de pantalla en el Portal del Trabajador (EST-20). Sin esto, un fallo
 * caía en `global-error.tsx` y reemplazaba TODO el documento. Aquí solo falla
 * la pantalla: el marco del portal sigue en pie y la persona puede reintentar.
 * Nunca se muestra el mensaje técnico; solo el código de soporte (digest).
 */
export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[PortalError]", error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] items-center justify-center p-4">
      <B2BPanel relleno="amplio" role="alert" className="w-full max-w-[420px] text-center">
        <h1 className="mb-3 text-xl">No pudimos cargar esta pantalla</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          Tus datos están a salvo. Intenta de nuevo; si sigue pasando, avisa a tu empresa con el código de abajo.
        </p>
        <div className="flex flex-col gap-2">
          <B2BButton icon={RotateCw} tamano="lg" onClick={reset}>
            Reintentar
          </B2BButton>
          <Link
            href="/portal"
            className="inline-flex min-h-12 items-center justify-center px-6 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] underline"
          >
            Ir al inicio del portal
          </Link>
        </div>
        {error.digest && (
          <p className="mt-5 font-mono text-[10px] text-[var(--text-muted)]">
            Código de soporte: {error.digest}
          </p>
        )}
      </B2BPanel>
    </div>
  );
}
