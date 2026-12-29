import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const PASOS = [
  {
    n: "01",
    titulo: "Estudio",
    items: [
      "APU con catálogo maestro de partidas",
      "Cubicación por partidas",
      "Presupuesto con cierre financiero",
      "Licitaciones y auditor de bases",
    ],
  },
  {
    n: "02",
    titulo: "Ejecución",
    items: [
      "Programación Gantt y ruta crítica",
      "Parte diario de obra digital",
      "Subcontratos",
      "Bodega, activos y órdenes de compra",
      "Hormigones, probetas y protocolos de calidad",
      "Prevención: charlas, AST y matriz de riesgos",
    ],
  },
  {
    n: "03",
    titulo: "Personas",
    items: [
      "Remuneraciones, finiquitos y Previred",
      "Asistencia en terreno con código QR",
      "Portal del trabajador",
      "Información de Ley Karin (Ley 21.643)",
    ],
  },
  {
    n: "04",
    titulo: "Finanzas",
    items: [
      "Estados de pago con retenciones",
      "Costo real contra presupuesto por partida",
      "Flujo de caja",
      "Cuentas por pagar y por cobrar",
      "Reportes y BI",
    ],
  },
];

/** "Cómo fluye una obra": 4 pasos en tarjetas iguales y neutras (sin color por módulo). */
export function FlujoObra() {
  return (
    <section id="producto" className="lp-section" aria-labelledby="titulo-flujo">
      <div className="lp-container">
        <SectionHeader
          etiqueta="01 · Producto"
          id="titulo-flujo"
          titulo="Cómo fluye una obra en ObraPro"
        >
          Lo que se estudia, se programa y se ejecuta llega sin retipear al estado de pago y a
          las remuneraciones de la misma obra.
        </SectionHeader>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PASOS.map((p, i) => (
            <li key={p.n}>
              <Reveal delay={i * 0.05} className="h-full">
                <article className="lp-card h-full">
                  <p className="lp-mono text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
                    {p.n}
                  </p>
                  <h3 className="lp-h3 mt-2 mb-4">{p.titulo}</h3>
                  <ul className="lp-rows">
                    {p.items.map((it) => (
                      <li key={it} className="py-2.5 text-[0.9375rem] leading-snug" style={{ color: "var(--lp-text)" }}>
                        {it}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
