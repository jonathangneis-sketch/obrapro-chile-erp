/**
 * Humo de render (servidor, sin DOM): los componentes puros dibujan con datos
 * reales del motor, dicen el estado con texto, y no usan colores estáticos.
 */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { calcularLookahead } from "@/lib/domain/asistentes/lookahead/lookaheadEngine";
import type { ResultadoLookahead } from "@/lib/domain/asistentes/lookahead/tipos";

vi.mock("@/contexts/SubscriptionContext", () => ({ usePlanCompartido: () => ({ plan: "free", loading: false }) }));

import { CifrasLookahead } from "../CifrasLookahead";
import { CoberturaFuentes } from "../CoberturaFuentes";
import { PanelEjecutarYa } from "../PanelEjecutarYa";
import { PanelResponsables } from "../PanelResponsables";
import { TableroSemanas } from "../TableroSemanas";
import { ResumenEditable } from "../ResumenEditable";
import { SinCronograma } from "../SinCronograma";

function resultado(): ResultadoLookahead {
  return calcularLookahead({
    hoy: "2026-10-14",
    semanas: 4,
    actividades: [
      { id: "A", nombre: "Excavación", inicio: "2026-10-12", fin: "2026-10-16", avance: 40, predecesoras: [], partidaId: "P1", responsable: "Jefe de obra" },
      { id: "B", nombre: "Moldaje", inicio: "2026-10-19", fin: "2026-10-23", avance: 0, predecesoras: ["A"], partidaId: "P2", responsable: null },
      { id: "C", nombre: "Actividad sin fechas", inicio: null, fin: null, avance: null, predecesoras: [], partidaId: null, responsable: null },
    ],
    requerimientos: [
      { id: "r1", origen: "orden_compra", numero: "OC-2026-0012", partidaId: "P2", estado: "en_camino", descripcion: "Madera", fechaComprometida: "2026-10-21", responsable: "Maderas Sur" },
    ],
  });
}

const sinColoresEstaticos = (html: string) => expect(html).not.toMatch(/\b(?:bg|text|border)-(?:white|black|gray|slate|zinc|red|green|blue|orange|violet|purple)-?\d*\b/);

describe("componentes del lookahead", () => {
  const r = resultado();
  const porId = new Map(r.actividades.map((a) => [a.id, a]));

  it("cifras, cobertura, ejecutar ya y responsables dibujan los datos del motor", () => {
    const ya = r.puedesEjecutarYa.map((id) => porId.get(id)!);
    const html = [
      renderToStaticMarkup(<CifrasLookahead resumen={r.resumen} ejecutarYa={ya.length} />),
      renderToStaticMarkup(<CoberturaFuentes cobertura={r.cobertura} />),
      renderToStaticMarkup(<PanelEjecutarYa actividades={ya} />),
      renderToStaticMarkup(<PanelResponsables libera={r.liberaPorResponsable} pendientes={r.pendientesDeObra} />),
    ].join("");
    expect(html).toContain("Pueden ejecutarse ya");
    expect(html).toContain("Maderas Sur");
    expect(html).toContain("Solicitudes y órdenes de compra");
    sinColoresEstaticos(html);
  });

  it("el tablero dice el estado con texto y muestra las pestañas de semanas", () => {
    const html = renderToStaticMarkup(<TableroSemanas resultado={r} proyectoId="p1" onCrearTarjetas={async () => null} ocupado={false} />);
    expect(html).toContain("Semana 1");
    expect(html).toContain("Semana 4");
    expect(html).toContain("Atrasadas y sin fecha");
    expect(html).toMatch(/Con restricción|Bloqueada|Lista/);
    sinColoresEstaticos(html);
  });

  it("sin plan con IA el resumen lo avisa y no ofrece redactar con IA", () => {
    const html = renderToStaticMarkup(
      <ResumenEditable resumen={null} iaDisponible={false} trabajando={null} onGenerar={() => {}} onGuardar={async () => true} />,
    );
    expect(html).toContain("Tu plan no incluye IA");
    expect(html).not.toContain("Redactar con IA");
    expect(html).toContain("Guardar borrador");
  });

  it("con plan con IA ofrece redactar, y un resumen emitido queda de solo lectura", () => {
    const base = { texto: "Todo según lo planificado.", accionesSugeridas: ["Confirmar OC"], generadoConIA: true, trazabilidad: null, cifrasNoRespaldadas: [], editadoPor: "u", editadoEn: "2026-10-14T12:00:00.000Z" };
    const borrador = renderToStaticMarkup(<ResumenEditable resumen={{ ...base, estado: "borrador" }} iaDisponible trabajando={null} onGenerar={() => {}} onGuardar={async () => true} />);
    expect(borrador).toContain("Volver a redactar con IA");
    expect(borrador).toContain("Generado con ayuda de IA");
    const emitido = renderToStaticMarkup(<ResumenEditable resumen={{ ...base, estado: "emitido" }} iaDisponible trabajando={null} onGenerar={() => {}} onGuardar={async () => true} />);
    expect(emitido).toContain("ya no se puede modificar");
    expect(emitido).not.toContain("Marcar como revisado");
  });

  it("sin cronograma explica cómo cargarlo y enlaza a Programación", () => {
    const html = renderToStaticMarkup(<SinCronograma proyectoId="p1" importador={<span>imp</span>} />);
    expect(html).toContain("todavía no tiene cronograma");
    expect(html).toContain("/dashboard/proyectos/p1/programacion");
    sinColoresEstaticos(html);
  });
});
