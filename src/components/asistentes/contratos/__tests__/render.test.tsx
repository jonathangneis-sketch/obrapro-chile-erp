/**
 * Humo de render (servidor, sin DOM) del Revisor de contratos: los componentes
 * dibujan con una revisión real ensamblada por el dominio, dicen el estado con
 * texto (Verificada / No verificada), muestran lo que no está y no usan colores
 * estáticos de Tailwind.
 */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { revisionDePrueba } from "@/lib/domain/asistentes/contratos/__tests__/fixtureRevision";
import type { RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";

// El visor de página llama a la API con el token de Firebase: aquí no se usa.
vi.mock("@/lib/services/asistentes/contratosClient", () => ({ contratosApi: {}, ErrorContratos: class extends Error {} }));

import { BarraAnalisis } from "../BarraAnalisis";
import { BarraEstadoInforme } from "../BarraEstadoInforme";
import { CitaContrato } from "../CitaContrato";
import { ListaRevisiones } from "../ListaRevisiones";
import { ListaRiesgos } from "../ListaRiesgos";
import { PanelConflictos } from "../PanelConflictos";
import { PanelDocumentos } from "../PanelDocumentos";
import { PanelImpacto } from "../PanelImpacto";
import { PanelNoEncontrado } from "../PanelNoEncontrado";
import { ResumenAnalisis } from "../ResumenAnalisis";

const sinColoresEstaticos = (html: string) =>
  expect(html).not.toMatch(/\b(?:bg|text|border)-(?:white|black|gray|slate|zinc|red|green|blue|orange|violet|purple)-?\d*\b/);

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const noop = async () => null;

describe("Revisor de contratos · componentes", () => {
  const rev: RevisionContrato = revisionDePrueba();
  const props = { documentos: rev.documentos, proyectoId: "p1", revisionId: rev.id };

  it("una cita verificada y una no verificada se distinguen con texto y razón", () => {
    const ok = renderToStaticMarkup(<CitaContrato cita={rev.riesgos![0].cita} {...props} />);
    expect(ok).toContain("Verificada");
    expect(ok).not.toContain("No verificada");
    expect(ok).toContain("Ver página 2");
    const mala = renderToStaticMarkup(<CitaContrato cita={rev.riesgos![1].cita} {...props} />);
    expect(mala).toContain("No verificada");
    expect(mala).toContain("no aparece en esa página");
    expect(mala).toContain("Contrástalo con el original");
    sinColoresEstaticos(ok + mala);
  });

  it("lista de riesgos: filtros de severidad y categoría, extracto y estado de cada cita", () => {
    const html = renderToStaticMarkup(<ListaRiesgos riesgos={rev.riesgos!} penalidades={rev.penalidades!} editable trabajando={false} onCambiar={noop} {...props} />);
    expect(html).toContain("Filtros de riesgos");
    expect(html).toContain("Severidad");
    expect(texto(html)).toContain("Todas (2)");
    expect(texto(html)).toContain("Alta (1)");
    expect(html).toContain("Plazos, hitos y penalidades (1)");
    expect(html).toContain("Solo con cita no verificada (1)");
    expect(html).toContain("Multa diaria con tope");
    expect(html).toContain("Cláusula de cita inventada");
    expect(html).toContain("Cita no verificada");
    // El impacto sale del cálculo del código.
    expect(html).toContain("Calculado por el sistema");
    expect(html).toContain("$10.000.000");
    // Acciones humanas
    expect(html).toContain("Descartar");
    expect(html).toContain("Editar");
    expect(html).toContain("Marcar revisado");
    sinColoresEstaticos(html);
  });

  it("emitido: sin acciones de edición", () => {
    const html = renderToStaticMarkup(<ListaRiesgos riesgos={rev.riesgos!} penalidades={rev.penalidades!} editable={false} trabajando={false} onCambiar={noop} {...props} />);
    expect(html).not.toContain("Descartar");
    expect(html).not.toContain("Marcar revisado");
  });

  it("riesgos descartados no aparecen por defecto y se pueden mostrar", () => {
    const riesgos = rev.riesgos!.map((r, i) => (i === 1 ? { ...r, estado: "descartado" as const } : r));
    const html = renderToStaticMarkup(<ListaRiesgos riesgos={riesgos} penalidades={[]} editable trabajando={false} onCambiar={noop} {...props} />);
    expect(html).not.toContain("Cláusula de cita inventada");
    expect(html).toContain("Mostrar descartados (1)");
  });

  it("sin riesgos: estado vacío honesto", () => {
    const html = renderToStaticMarkup(<ListaRiesgos riesgos={[]} penalidades={[]} editable trabajando={false} onCambiar={noop} {...props} />);
    expect(html).toContain("El análisis no registra riesgos");
  });

  it("impacto: monto, plazo, parámetros extraídos, escenarios y exposición", () => {
    const html = renderToStaticMarkup(
      <PanelImpacto penalidades={rev.penalidades!} impacto={rev.impacto} datosContrato={rev.datosContrato} {...props} />,
    );
    expect(html).toContain("$100.000.000");
    expect(html).toContain("180 días corridos");
    expect(html).toContain("Exposición máxima por topes");
    expect(html).toContain("Según el texto");
    expect(html).toContain("5 por mil del monto del contrato");
    expect(html).toContain("$500.000");
    expect(html).toContain("30 días");
    expect(html).toContain("overflow-x-auto"); // la tabla se desplaza dentro de su caja, no la página
    sinColoresEstaticos(html);
  });

  it("impacto: unidad no determinada se dice, no se supone pesos", () => {
    const p = { ...rev.penalidades![0] };
    p.parametro = {
      ...p.parametro,
      modalidad: "monto_fijo_por_periodo",
      tasa: null,
      montoPeriodo: { valor: 100, unidad: "no_determinada", texto: "100" },
      tope: null,
    };
    p.impacto = { ...p.impacto, estado: "unidad_no_determinada", unidad: null, montoPorPeriodo: null, topeMonto: null, topePorcentaje: null, diasHastaTope: null, escenarios: [], notas: ["Unidad no determinada: el texto no deja claro si el monto está en CLP, UF, UTM u otra. No se asume."] };
    const html = renderToStaticMarkup(<PanelImpacto penalidades={[p]} impacto={undefined} datosContrato={undefined} {...props} />);
    expect(html).toContain("Unidad no determinada");
    expect(html).not.toContain("<table");
  });

  it("conflictos: cita de AMBOS lados", () => {
    const html = renderToStaticMarkup(<PanelConflictos conflictos={rev.conflictos!} editable trabajando={false} onCambiar={noop} {...props} />);
    expect(html).toContain("Lado A");
    expect(html).toContain("Lado B");
    expect(html).toContain("Entre documentos");
    expect(html).toContain("180 dias corridos");
    expect(html).toContain("120 dias corridos");
    expect(html).toContain("Adenda.pdf");
    expect(renderToStaticMarkup(<PanelConflictos conflictos={[]} editable trabajando={false} onCambiar={noop} {...props} />)).toContain("Sin conflictos detectados");
  });

  it("no encontrado: «No está en el documento» y avisa si hay páginas que mencionan el tema", () => {
    const ne = [{ ...rev.noEncontrado![0], posiblesApariciones: [{ documentoId: "d1", documento: "Bases.pdf", pagina: 3 }] }];
    const html = renderToStaticMarkup(<PanelNoEncontrado noEncontrado={ne} parcial {...props} />);
    expect(html).toContain("No está en el documento: Subcontratación");
    expect(html).toContain("Revísalas antes de darlo por ausente");
    expect(html).toContain("Bases.pdf, p. 3");
    expect(html).toContain("solo se analizó una selección");
  });

  it("documentos: rol, escaneado excluido y progreso de subida", () => {
    const html = renderToStaticMarkup(
      <PanelDocumentos
        documentos={rev.documentos}
        subidas={[{ clave: "s1", nombre: "Contrato.pdf", estado: "subiendo", progreso: 0.4 }, { clave: "s2", nombre: "Roto.pdf", estado: "error", progreso: 0, error: "No se pudo leer" }]}
        editable
        trabajando={false}
        onSubir={async () => {}}
        onQuitar={noop}
        onDescartarSubida={() => {}}
      />,
    );
    expect(html).toContain("Adenda");
    expect(html).toContain("Excluido del análisis");
    expect(html).toContain("requiere OCR");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("40 %");
    expect(html).toContain("No se pudo leer");
    expect(html).toContain("¿Qué documento es?");
    sinColoresEstaticos(html);
  });

  it("resumen: cifras contadas por código, citas sin verificar y advertencias", () => {
    const html = renderToStaticMarkup(<ResumenAnalisis revision={{ ...rev, advertencias: ["1 de 7 citas no se pudieron verificar"] }} />);
    expect(html).toContain("Riesgos vigentes");
    expect(html).toContain("1 vigentes sin verificar");
    expect(html).toContain("Advertencias del análisis");
    expect(html).toContain("revisor-contratos@v1");
  });

  it("barra de estado: exige reconocer las citas no verificadas y ofrece el PDF", () => {
    const html = renderToStaticMarkup(
      <BarraEstadoInforme estado="borrador" analizada desactualizada={false} noVerificadas={2} trabajando={false} generandoPdf={false} onEstado={noop} onInforme={() => {}} />,
    );
    expect(html).toContain("no verificadas");
    expect(html).toContain("Marcar como revisado");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Marcar como revisado/);
    expect(html).toContain("Informe PDF");
    expect(html).toContain("no es asesoría legal");
  });

  it("barra de análisis: bloqueo claro cuando no hay texto y cuota visible", () => {
    const html = renderToStaticMarkup(
      <BarraAnalisis analizada={false} desactualizada={false} analizando={false} puedeAnalizar={false} motivoBloqueo="Ningún documento tiene texto extraíble" emitido={false} cuota={{ plan: "pro", mes: "2026-10", usado: 3, limite: 500, restante: 497 }} onAnalizar={() => {}} />,
    );
    expect(html).toContain("Ningún documento tiene texto extraíble");
    expect(html).toContain("de 500");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*Analizar documentos/);
  });

  it("lista de revisiones: vacía y con datos", () => {
    const vacia = renderToStaticMarkup(<ListaRevisiones revisiones={[]} trabajando={false} error={null} onCrear={noop} onAbrir={noop} onEliminar={noop} />);
    expect(vacia).toContain("Aún no hay revisiones en esta obra");
    expect(vacia).toContain("Generado con ayuda de IA");
    const llena = renderToStaticMarkup(
      <ListaRevisiones
        revisiones={[{ id: "rev_1", titulo: "Licitación Hospital", estado: "borrador", analizada: true, documentos: 2, riesgos: 5, actualizadoEn: "2026-10-14T10:00:00.000Z" }]}
        trabajando={false}
        error="Falló algo"
        onCrear={noop}
        onAbrir={noop}
        onEliminar={noop}
      />,
    );
    expect(llena).toContain("Licitación Hospital");
    expect(llena).toContain("5 riesgos");
    expect(llena).toContain("Falló algo");
    sinColoresEstaticos(vacia + llena);
  });
});
