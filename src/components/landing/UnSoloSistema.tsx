import Link from "next/link";
import { CATALOGO_PLANES } from "@/types/billing";
import { formatCLP } from "@/lib/formato";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

/** Cada fila es una tarea real del mes de una constructora: cómo se hace hoy y cómo en ObraPro. */
const FILAS = [
  {
    tarea: "Presupuesto",
    antes: "Una planilla que nadie actualiza después de adjudicar.",
    ahora: "El presupuesto vive en la obra y se compara con el costo real y el avance de cada partida.",
  },
  {
    tarea: "Avance en terreno",
    antes: "Fotos y mensajes sueltos que alguien pasa a limpio el viernes.",
    ahora: "Parte diario digital que alimenta el avance de cada partida.",
  },
  {
    tarea: "Estado de pago",
    antes: "Se arma a mano a fin de mes, cruzando planillas.",
    ahora: "Sale del avance registrado, con retenciones y respaldo.",
  },
  {
    tarea: "Remuneraciones",
    antes: "Otro sistema que no sabe en qué obra trabajó cada persona.",
    ahora: "Liquidaciones, Previred y asistencia conectadas a la obra.",
  },
  {
    tarea: "Costo del software",
    antes: "Cobro por usuario: cada jefe de obra que sumas sube la cuenta.",
    ahora: "En el plan Constructora no se cobra por usuario, y los invitados de solo lectura no ocupan cupo.",
  },
] as const;

/** El plan de referencia sale del catálogo único de precios, nunca escrito a mano. */
const PLAN_CONSTRUCTORA = CATALOGO_PLANES.find((p) => p.id === "pro");

/**
 * Por qué cambiar: compara el mes típico (planilla + sistemas sueltos) con
 * ObraPro, tarea por tarea. No nombra competidores ni promete ahorros que no
 * podamos medir.
 */
export function UnSoloSistema() {
  return (
    <section id="por-que" className="lp-section lp-section--surface" aria-labelledby="titulo-por-que">
      <div className="lp-container">
        <SectionHeader etiqueta="Por qué cambiar" id="titulo-por-que" titulo="Una planilla y tres sistemas, o uno solo">
          Lo que hoy vive repartido entre planillas, mensajes y programas que no se hablan, en ObraPro
          es la misma obra.
        </SectionHeader>
        <Reveal>
          <div className="lp-card" style={{ padding: 0 }} role="table" aria-label="Cómo se hace hoy y cómo se hace en ObraPro">
            <div
              role="row"
              className="hidden gap-6 px-6 py-3 md:grid md:grid-cols-[11rem_1fr_1fr]"
              style={{ borderBottom: "1px solid var(--lp-line)" }}
            >
              <span role="columnheader" className="text-[0.8125rem] font-semibold" style={{ color: "var(--lp-muted)" }}>
                Tarea
              </span>
              <span role="columnheader" className="text-[0.8125rem] font-semibold" style={{ color: "var(--lp-muted)" }}>
                Como se hace hoy
              </span>
              <span role="columnheader" className="text-[0.8125rem] font-semibold" style={{ color: "var(--lp-muted)" }}>
                En ObraPro
              </span>
            </div>
            <div className="lp-rows" role="rowgroup">
              {FILAS.map((f) => (
                <div key={f.tarea} role="row" className="grid grid-cols-1 gap-1.5 px-6 py-4 md:grid-cols-[11rem_1fr_1fr] md:gap-6">
                  <span role="rowheader" className="lp-h3 text-[1rem]">
                    {f.tarea}
                  </span>
                  <span role="cell" className="text-[0.9375rem] leading-relaxed" style={{ color: "var(--lp-muted)" }}>
                    <span className="sr-only">Hoy: </span>
                    {f.antes}
                  </span>
                  <span role="cell" className="text-[0.9375rem] leading-relaxed" style={{ color: "var(--lp-text)" }}>
                    <span className="sr-only">En ObraPro: </span>
                    {f.ahora}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
        {PLAN_CONSTRUCTORA && PLAN_CONSTRUCTORA.precioCLP > 0 ? (
          <p className="lp-body mt-6 max-w-3xl">
            El plan Constructora cuesta {formatCLP(PLAN_CONSTRUCTORA.precioCLP)} + IVA al mes por empresa.{" "}
            <Link prefetch={false} href="#precios" className="font-semibold underline underline-offset-4" style={{ color: "var(--lp-ink)" }}>
              Ver todos los planes
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}
