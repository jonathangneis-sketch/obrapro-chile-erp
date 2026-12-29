import { Captura } from "./Captura";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

/** El argumento de venta más fuerte, con la pantalla que lo prueba. */
export function ControlCostos() {
  return (
    <section id="costos" className="lp-section lp-section--surface" aria-labelledby="titulo-costos">
      <div className="lp-container">
        <SectionHeader etiqueta="Control de costos" id="titulo-costos" titulo="Ve la pérdida antes del cierre">
          Cada partida compara lo presupuestado con el costo real y el avance, y te dice cuáles van
          camino a pasarse.
        </SectionHeader>
        <Reveal>
          <Captura
            nombre="costos"
            alt="Análisis del presupuesto: las partidas que van camino a costar más de lo presupuestado."
            ancho={2000}
            alto={1338}
            anchoCelular={780}
            altoCelular={530}
          />
        </Reveal>
      </div>
    </section>
  );
}
