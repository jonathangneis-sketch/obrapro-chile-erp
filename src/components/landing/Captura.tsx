/**
 * Captura real de ObraPro con una obra de ejemplo. Siempre rotulada: las cifras
 * son inventadas y no deben leerse como resultados de un cliente. En celular se
 * usa un recorte, para que el texto se alcance a leer.
 */
export function Captura({
  nombre,
  alt,
  ancho,
  alto,
  anchoCelular,
  altoCelular,
  prioridad = false,
}: {
  /** Archivos `public/pantallas/<nombre>.webp` y `<nombre>-celular.webp`. */
  nombre: string;
  alt: string;
  ancho: number;
  alto: number;
  anchoCelular: number;
  altoCelular: number;
  prioridad?: boolean;
}) {
  return (
    <figure>
      <div
        className="overflow-hidden rounded-2xl"
        style={{ border: "1px solid var(--lp-line)", boxShadow: "0 24px 60px -24px rgba(0,0,0,0.28)" }}
      >
        <picture>
          <source
            media="(max-width: 639px)"
            srcSet={`/pantallas/${nombre}-celular.webp`}
            width={anchoCelular}
            height={altoCelular}
          />
          <img
            src={`/pantallas/${nombre}.webp`}
            alt={alt}
            width={ancho}
            height={alto}
            loading={prioridad ? "eager" : "lazy"}
            fetchPriority={prioridad ? "high" : "auto"}
            decoding="async"
            className="block h-auto w-full"
          />
        </picture>
      </div>
      <figcaption className="mt-3 text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
        Pantalla real de ObraPro, con una obra de ejemplo.
      </figcaption>
    </figure>
  );
}
