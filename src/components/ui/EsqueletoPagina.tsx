import { cn } from "@/lib/utils";
import { B2BPanel } from "@/components/b2b/B2BPanel";

/**
 * Esqueleto de carga de una pantalla del panel: la misma silueta que ve la
 * persona cuando termina de cargar (encabezado, indicadores y dos paneles),
 * en vez de un círculo girando sobre una pantalla en blanco. Menos salto
 * visual al aparecer el contenido y menos sensación de espera.
 *
 * Solo usa variables del sistema; sin sombras ni esquinas redondeadas.
 */
function Bloque({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse bg-[var(--bg-elevated)]", className)}
    />
  );
}

export function EsqueletoPagina({
  mensaje = "Cargando información",
}: {
  mensaje?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-6 @xl:px-6 @4xl:px-12 @4xl:py-10"
    >
      <span className="sr-only">{mensaje}</span>

      {/* Encabezado */}
      <div className="flex flex-col gap-3 border-b border-[var(--border-default)] pb-5">
        <Bloque className="h-3 w-24" />
        <Bloque className="h-8 w-full max-w-md" />
        <Bloque className="h-4 w-full max-w-sm" />
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 @xl:gap-4 @5xl:grid-cols-4 @5xl:gap-6">
        {[0, 1, 2, 3].map((i) => (
          <B2BPanel
            key={i}
            relleno="normal"
            className="flex flex-col gap-3"
          >
            <Bloque className="h-3 w-2/3" />
            <Bloque className="h-6 w-1/2" />
            <Bloque className="h-3 w-3/4" />
          </B2BPanel>
        ))}
      </div>

      {/* Paneles */}
      <div className="grid grid-cols-1 gap-6 @5xl:grid-cols-3">
        {[0, 1].map((i) => (
          <div
            key={i}
            className={cn(
              "flex min-h-40 flex-col gap-3 border border-[var(--border-default)] bg-[var(--bg-surface)] p-5",
              i === 1 && "@5xl:col-span-2",
            )}
          >
            <Bloque className="h-3 w-1/3" />
            <Bloque className="h-4 w-full" />
            <Bloque className="h-4 w-5/6" />
            <Bloque className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
