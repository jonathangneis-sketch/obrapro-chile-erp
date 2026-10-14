import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const FILAS = [
  {
    norma: "RIC",
    detalle:
      "Dimensiona conductores y canalizaciones y verifica la caída de tensión de alimentadores y circuitos con las reglas del reglamento.",
  },
  {
    norma: "RIDAA",
    detalle: "Redes de agua fría, agua caliente y alcantarillado, calculadas por unidades de equivalencia hidráulica (UEH).",
  },
  {
    norma: "DS 66",
    detalle: "Instalaciones de gas en baja presión (GN y GLP): pérdida de carga por tramo.",
  },
  {
    norma: "NCh 853",
    detalle: "Zonificación térmica y transmitancia máxima por zona según el artículo 4.1.10 de la OGUC.",
  },
  {
    norma: "NCh 433",
    detalle:
      "Coeficiente sísmico y clasificación de suelo (DS 61) y pre-dimensionamiento estructural con NCh 430.",
  },
  {
    norma: "Ley 21.643",
    detalle:
      "El portal del trabajador informa sus derechos y lo deriva al canal oficial de la Dirección del Trabajo.",
  },
  {
    norma: "Previred y LRE",
    detalle: "Genera el archivo de 105 campos para Previred y el Libro de Remuneraciones Electrónico.",
  },
];

export function Normativa() {
  return (
    <section id="normativa" className="lp-section lp-section--surface" aria-labelledby="titulo-normativa">
      <div className="lp-container">
        <SectionHeader
          etiqueta="02 · Normativa chilena"
          id="titulo-normativa"
          titulo="Calcula con la normativa de Chile, no con una planilla"
        >
          Qué hace hoy el sistema con cada norma.
        </SectionHeader>
        <Reveal>
          <dl className="lp-rows" style={{ borderTop: "2px solid var(--lp-rule)", borderBottom: "1px solid var(--lp-line)" }}>
            {FILAS.map((f) => (
              <div key={f.norma} className="grid gap-1 py-4 md:grid-cols-[11rem_1fr] md:gap-8">
                <dt className="lp-mono text-[0.9375rem] font-medium" style={{ color: "var(--lp-text)" }}>
                  {f.norma}
                </dt>
                <dd className="text-[0.9375rem] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
                  {f.detalle}
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
        <p className="lp-body mt-6 max-w-3xl">
          Los motores de ingeniería son una ayuda de cálculo y, en algunos casos, de
          pre-dimensionamiento. El proyecto ejecutivo y las memorias requieren la firma del
          profesional habilitado.
        </p>
      </div>
    </section>
  );
}
