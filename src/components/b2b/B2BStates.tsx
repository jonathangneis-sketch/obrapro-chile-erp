import { AlertCircle, LoaderCircle, SearchX } from "lucide-react";

const base =
  "flex min-h-28 flex-col items-center justify-center gap-2 border border-dashed border-[var(--border-default)] p-6 text-center";

export function B2BLoadingState({
  mensaje = "Cargando información",
}: {
  mensaje?: string;
}) {
  return (
    <div className={base} role="status">
      <LoaderCircle
        aria-hidden
        className="animate-spin text-[var(--text-secondary)]"
        size={20}
      />
      <p className="text-cuerpo text-[var(--text-secondary)]">{mensaje}</p>
    </div>
  );
}

export function B2BEmptyState({
  titulo = "Sin registros",
  detalle,
}: {
  titulo?: string;
  detalle?: string;
}) {
  return (
    <div className={base} role="status">
      <SearchX aria-hidden className="text-[var(--text-muted)]" size={20} />
      <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
        {titulo}
      </p>
      {detalle ? (
        <p className="max-w-prose text-caption text-[var(--text-secondary)]">
          {detalle}
        </p>
      ) : null}
    </div>
  );
}

export function B2BErrorState({
  mensaje = "No se pudo cargar la información",
}: {
  mensaje?: string;
}) {
  return (
    <div className={base} role="alert">
      <AlertCircle
        aria-hidden
        className="text-[var(--status-error)]"
        size={20}
      />
      <p className="text-cuerpo text-[var(--status-error)]">{mensaje}</p>
    </div>
  );
}

export function B2BDetail({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <details className="border border-[var(--border-default)] p-4 open:bg-[var(--bg-elevated)]">
      <summary className="cursor-pointer py-1 text-cuerpo font-semibold text-[var(--text-primary)]">
        {titulo}
      </summary>
      <div className="pt-4 text-cuerpo text-[var(--text-secondary)]">
        {children}
      </div>
    </details>
  );
}
