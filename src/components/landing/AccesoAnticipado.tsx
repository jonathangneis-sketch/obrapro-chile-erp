import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

/**
 * Beneficios de sumarse ahora. Sin testimonios ni logos de clientes mientras no
 * existan: nada de esto es una cifra ni un resultado de un cliente.
 */
const BENEFICIOS = [
  {
    titulo: "Acceso anticipado",
    detalle:
      "Sé una de las primeras constructoras en Chile en operar con ObraPro, antes del lanzamiento comercial general.",
  },
  {
    titulo: "El sistema se construye contigo",
    detalle:
      "Lo que falta por afinar se prioriza según necesidades reales de obra, no según un roadmap genérico.",
  },
  {
    titulo: "Contacto directo con el equipo",
    detalle: "Hablas con quienes construyen el sistema.",
  },
];

export function AccesoAnticipado() {
  return (
    <section id="acceso-anticipado" className="lp-section" aria-labelledby="titulo-acceso">
      <div className="lp-container">
        <SectionHeader etiqueta="07 · Acceso anticipado" id="titulo-acceso" titulo="Entra ahora, mientras se construye">
          ObraPro está en etapa de acceso anticipado. Esto es lo que ofrecemos a quien entra en esta etapa.
        </SectionHeader>
        <ul className="grid gap-4 md:grid-cols-3">
          {BENEFICIOS.map((b, i) => (
            <li key={b.titulo}>
              <Reveal delay={i * 0.05} className="h-full">
                <article className="lp-card h-full">
                  <h3 className="lp-h3">{b.titulo}</h3>
                  <p className="lp-body mt-2">{b.detalle}</p>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
