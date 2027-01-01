import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";

/**
 * Inicio de quien todavía no tiene empresa (p. ej. cerró el asistente a medias).
 * Va a /onboarding, que es donde se crea. Antes el botón llevaba a "nuevo
 * proyecto", que sin empresa no se puede guardar: quedaba sin salida.
 */
export function SinEmpresa({ esInvitado }: { esInvitado: boolean }) {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center p-4 @md:p-6">
      <div className="flex w-full max-w-[420px] flex-col items-center border border-[var(--text-primary)] bg-[var(--bg-surface)] p-6 text-center @md:p-12">
        <div className="mb-6 flex h-16 w-16 items-center justify-center border border-[var(--text-primary)] bg-[var(--bg-elevated)]">
          <Building2 size={28} className="text-[var(--primary)]" />
        </div>
        <h1 className="mb-4 font-mono text-titulo font-black uppercase tracking-tight text-[var(--text-primary)]">
          {esInvitado ? "Recorrido guiado" : "Configura tu empresa"}
        </h1>
        <p className="mb-8 text-caption leading-relaxed text-[var(--text-secondary)]">
          {esInvitado
            ? "Estás usando ObraPro sin cuenta. Crea tu cuenta para guardar proyectos y acceder al ERP completo."
            : "Falta un paso: dinos si trabajas por tu cuenta o con una empresa, y el nombre que usarás. Toma un minuto."}
        </p>
        <Link
          href={esInvitado ? "/dashboard/proyectos/nuevo" : "/onboarding"}
          className="inline-flex min-h-11 items-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
        >
          {esInvitado ? "Crear primer proyecto" : "Completar registro"} <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
