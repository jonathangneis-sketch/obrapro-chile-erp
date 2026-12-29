import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const SALIDAS = [
  { nombre: "Previred", detalle: "Archivo de 105 campos" },
  { nombre: "LRE", detalle: "Libro de Remuneraciones Electrónico" },
  { nombre: "Excel", detalle: "Planillas y presupuestos" },
  { nombre: "CSV", detalle: "Datos para otros sistemas" },
  { nombre: "PDF", detalle: "Informes y documentos" },
];

/** Lo que ObraPro exporta hoy. No son integraciones en línea con terceros. */
export function Exportaciones() {
  return (
    <section id="exportaciones" className="lp-section" aria-labelledby="titulo-exportaciones">
      <div className="lp-container">
        <SectionHeader
          etiqueta="05 · Exportaciones"
          id="titulo-exportaciones"
          titulo="Los archivos que tu constructora ya tiene que entregar"
        >
          Previred, Libro de Remuneraciones, planillas e informes salen de ObraPro en el formato
          correcto, sin retipear nada.
        </SectionHeader>
        <Reveal>
          <ul className="grid gap-px overflow-hidden rounded-2xl sm:grid-cols-2 lg:grid-cols-5" style={{ background: "var(--lp-line)", border: "1px solid var(--lp-line)" }}>
            {SALIDAS.map((s) => (
              <li key={s.nombre} className="p-5" style={{ background: "var(--lp-surface)" }}>
                <p className="lp-mono text-[1.125rem] font-medium">{s.nombre}</p>
                <p className="lp-body mt-1">{s.detalle}</p>
              </li>
            ))}
          </ul>
        </Reveal>
        <p className="lp-body mt-6">
          <span className="lp-mono uppercase tracking-wider" style={{ color: "var(--lp-text)" }}>
            Factura electrónica SII:
          </span>{" "}
          en desarrollo. Todavía no forma parte del producto.
        </p>
      </div>
    </section>
  );
}
