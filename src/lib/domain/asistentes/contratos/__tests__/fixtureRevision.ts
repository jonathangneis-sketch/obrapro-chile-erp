/**
 * Revisión de prueba ya ensamblada (como la deja el servicio tras analizar):
 * 2 riesgos (uno con cita no verificada), 1 multa calculada, 1 conflicto con
 * dos lados, 1 tema no encontrado y un documento escaneado excluido.
 */
import { ensamblarAnalisis } from "../ensamblar";
import type { SalidaModelo } from "../esquema";
import type { RevisionContrato } from "../tipos";

export const c = (documentoId: string, pagina: number, cita: string) => ({ documentoId, documento: documentoId === "d1" ? "Bases.pdf" : "Adenda.pdf", pagina, cita });

export const SALIDA: SalidaModelo = {
  datosContrato: {
    montoContrato: { valor: 100_000_000, unidad: "CLP", texto: "$100.000.000", cita: c("d1", 1, "El monto del contrato asciende a $100.000.000") },
    plazoContractual: { dias: 180, tipoDias: "corridos", texto: "180 dias corridos", cita: c("d1", 1, "El plazo de ejecucion de las obras sera de 180 dias corridos") },
  },
  riesgos: [
    {
      categoria: "plazos_penalidades",
      clausula: "Art. 9",
      titulo: "Multa diaria con tope",
      descripcion: "Multa diaria por atraso.",
      severidad: "alta",
      impacto: { tipo: "dinero_y_plazo", descripcion: "Multa diaria", penalidadId: "p1" },
      accionSugerida: "Presupuestar el riesgo",
      cita: c("d1", 2, "se aplicara una multa diaria de 5 por mil del monto del contrato"),
    },
    {
      categoria: "otras",
      clausula: "Art. 99",
      titulo: "Cláusula de cita inventada",
      descripcion: "No existe en el documento.",
      severidad: "baja",
      impacto: { tipo: "no_cuantificable", descripcion: "", penalidadId: null },
      accionSugerida: "Ignorar",
      cita: c("d1", 2, "el contratista pagara el triple de cualquier multa pactada"),
    },
  ],
  parametrosPenalidad: [
    {
      id: "p1",
      descripcion: "Multa diaria por atraso",
      cita: c("d1", 2, "multa diaria de 5 por mil del monto del contrato, con un tope maximo de 10% del monto del contrato"),
      modalidad: "tasa_sobre_base",
      base: "monto_contrato",
      montoBase: null,
      tasa: { valor: 5, expresadaEn: "por_mil", texto: "5 por mil" },
      montoPeriodo: null,
      periodicidad: "diaria",
      tipoDias: "corridos",
      fraccion: "no_determinada",
      tope: { porcentaje: 10, monto: null, texto: "10%" },
    },
  ],
  conflictos: [
    {
      tema: "Plazo de ejecución",
      descripcion: "Las bases fijan 180 días y la adenda 120.",
      severidad: "alta",
      citaA: c("d1", 1, "El plazo de ejecucion de las obras sera de 180 dias corridos"),
      citaB: c("d2", 1, "el que sera de 120 dias corridos contados desde la entrega de terreno"),
      accionSugerida: "Consultar cuál prevalece",
    },
  ],
  noEncontrado: [{ categoria: "subcontratacion", tema: "Subcontratación", detalle: "Ningún documento la regula." }],
};

/** Verificador de prueba: solo la cita «inventada» falla. */
const verificar = (cita: { cita: string }) =>
  cita.cita.includes("triple")
    ? { verificada: false as const, motivo: "no_aparece" as const }
    : { verificada: true as const, coincidencia: "exacta" as const, extracto: cita.cita };

export function revisionDePrueba(extra: Partial<RevisionContrato> = {}): RevisionContrato {
  const analisis = ensamblarAnalisis(SALIDA, {
    verificar,
    resolverDocumento: (x) => x,
    buscarApariciones: () => [],
    cobertura: { metodo: "completo", paginasTotales: 4, paginasAnalizadas: 4, paginasOmitidas: [] },
    advertencias: [],
    valoresUnidad: null,
  });
  const doc = (id: string, nombre: string, rol: "bases" | "adenda" | "expediente") => ({
    id, nombre, rol, origen: "pdf" as const, hash: id, paginas: 3, paginasConTexto: 3, escaneado: false,
    paginasSinTexto: [], excluido: false, caracteres: 900, subidoPor: "u1", subidoEn: "2026-10-14T10:00:00.000Z",
  });
  return {
    id: "rev_1",
    proyectoId: "p1",
    titulo: "Licitación Hospital — bases y adenda",
    estado: "borrador",
    documentos: [
      doc("d1", "Bases.pdf", "bases"),
      doc("d2", "Adenda.pdf", "adenda"),
      { ...doc("d3", "Plano escaneado.pdf", "expediente"), escaneado: true, excluido: true, motivoExclusion: "Sin texto extraíble (PDF escaneado): requiere OCR." },
    ],
    analizada: true,
    ...analisis,
    trazabilidad: { modelo: "modelo-x", versionPrompt: "revisor-contratos@v1", creadoPor: "u1", creadoEn: "2026-10-14T10:05:00.000Z", entradasHash: "abcdef0123456789" },
    creadoPor: "u1",
    creadoEn: "2026-10-14T10:00:00.000Z",
    actualizadoEn: "2026-10-14T10:05:00.000Z",
    ...extra,
  };
}

