"use client";

import Link from "next/link";
import { ArrowRight, RotateCw, ShieldAlert } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";

/**
 * Pantalla de error recuperable del panel. Dice qué pasó en palabras de
 * persona, ofrece reintentar y una salida clara al inicio, y deja el código
 * de soporte a la vista solo cuando existe. Nunca muestra el mensaje técnico
 * del error (puede traer nombres de colección o rutas internas).
 */
export function PantallaError({
  titulo = "No pudimos cargar esta pantalla",
  mensaje,
  codigo,
  onReintentar,
}: {
  titulo?: string;
  mensaje?: string;
  /** Código de soporte (digest) para correlacionar con los registros. */
  codigo?: string;
  onReintentar?: () => void;
}) {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center p-4">
      <B2BPanel
        marcas
        relleno="amplio"
        role="alert"
        className="w-full max-w-[460px] text-center"
      >
        <ShieldAlert
          aria-hidden
          size={28}
          className="mx-auto mb-4 text-[var(--primary)]"
        />
        <p className="mb-2 font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          Algo no salió como esperábamos
        </p>
        <h1 className="mb-4 text-titulo">{titulo}</h1>
        <p className="mb-6 text-caption leading-relaxed text-[var(--text-secondary)]">
          {mensaje ??
            "Tus datos están a salvo. Intenta de nuevo; si sigue pasando, avísanos con el código de abajo."}
        </p>
        <div className="flex flex-col items-stretch justify-center gap-2 @md:flex-row">
          {onReintentar && (
            <B2BButton icon={RotateCw} tamano="lg" onClick={onReintentar}>
              Reintentar
            </B2BButton>
          )}
          <Link
            href="/dashboard"
            className="inline-flex min-h-12 items-center justify-center gap-2 border border-[var(--text-primary)] px-6 font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
          >
            Ir al inicio <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        {codigo && (
          <p className="mt-6 font-mono text-caption text-[var(--text-muted)]">
            Código de soporte: {codigo}
          </p>
        )}
      </B2BPanel>
    </div>
  );
}
