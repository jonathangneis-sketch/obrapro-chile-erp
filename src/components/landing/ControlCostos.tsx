import { Captura } from "./Captura";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

/**
 * Programación de obra con la pantalla que la prueba. El control de costos ya
 * es el argumento del primer pantallazo (Hero), así que aquí va la carta Gantt.
 * El nombre del archivo se mantiene para no romper los enlaces internos.
 */
export function ControlCostos() {
  return (
    <section id="costos" className="lp-section lp-section--surface" aria-labelledby="titulo-costos">
      <div className="lp-container">
        <SectionHeader etiqueta="Programación" id="titulo-costos" titulo="Programa la obra y ve la ruta crítica">
          Carta Gantt con las tareas enlazadas y la ruta crítica marcada, en la misma obra donde vive
          el presupuesto.
        </SectionHeader>
        <Reveal>
          <Captura
            nombre="programacion"
            alt="Programación de obra: carta Gantt con las tareas enlazadas y la ruta crítica en rojo."
            ancho={2000}
            alto={1338}
            anchoCelular={860}
            altoCelular={600}
          />
        </Reveal>
      </div>
    </section>
  );
}
