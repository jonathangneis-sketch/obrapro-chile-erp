"use client";

/**
 * No se pudo leer la ficha de la cuenta (sin red, permiso vencido…).
 *
 * Se muestra en vez de "Configura tu empresa": quien ya tiene empresa no debe
 * creer que la perdió ni crear otra por un corte de conexión.
 */
export function CuentaNoLeida() {
  return (
    <div role="alert" className="flex min-h-[50dvh] items-center justify-center p-4">
      <div className="w-full max-w-[420px] border border-[var(--text-primary)] bg-[var(--bg-surface)] p-6 text-center">
        <h1 className="mb-3 text-xl font-bold text-[var(--text-primary)]">No pudimos cargar tu cuenta</h1>
        <p className="mb-6 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          Tus datos siguen guardados. Revisa tu conexión y vuelve a intentarlo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 text-[13px] font-bold text-[var(--bg-surface)]"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}
