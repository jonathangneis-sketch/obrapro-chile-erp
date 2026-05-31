import { NextRequest, NextResponse } from "next/server";

export interface RAGRequest {
  documentId: string;
  query: string;
}

export interface RAGSource {
  page: number;
  snippet: string;
  relevance: number; // Porcentaje de relevancia (0 a 1)
}

export interface RAGResponse {
  answer: string;
  documentId: string;
  sources: RAGSource[];
  timestamp: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: RAGRequest = await req.json();
    const { documentId, query } = body;

    if (!documentId || !query) {
      return NextResponse.json(
        { error: "Campos requeridos faltantes: documentId y query son obligatorios." },
        { status: 400 }
      );
    }

    const lowerQuery = query.toLowerCase();
    let mockAnswer = "No he encontrado información específica en el documento sobre tu consulta.";
    let mockSources: RAGSource[] = [];

    if (lowerQuery.includes("hormigón") || lowerQuery.includes("cemento") || lowerQuery.includes("nch430")) {
      mockAnswer = "De acuerdo con la sección de Especificaciones Técnicas (pág. 12), el hormigón estructural especificado para las fundaciones es de tipo H30 con un 95% de nivel de confianza, requiriendo aditivos plastificantes para climas secos bajo la NCh 430.";
      mockSources = [
        {
          page: 12,
          snippet: "Especificaciones Técnicas - Fundaciones: Hormigón estructural H30 estructural, resistencia característica 30 MPa a 28 días...",
          relevance: 0.94
        },
        {
          page: 14,
          snippet: "Control de Calidad: Muestreo sistemático según NCh 430. Se exige docilidad plástica con asentamiento de cono de 8 cm...",
          relevance: 0.81
        }
      ];
    } else if (lowerQuery.includes("presupuesto") || lowerQuery.includes("costo") || lowerQuery.includes("apu") || lowerQuery.includes("precio")) {
      mockAnswer = "El análisis de presupuesto (pág. 4) detalla que los costos de mano de obra están calculados en base a Leyes Sociales estimadas en un 30% sobre el sueldo base imponible, mientras que el desgaste de herramientas menores se provisiona en un 5% del costo directo total.";
      mockSources = [
        {
          page: 4,
          snippet: "Presupuesto y APU - Estructura Financiera: Gastos generales calculados al 12%, Utilidades estimadas al 8% sobre costo directo...",
          relevance: 0.96
        }
      ];
    } else if (lowerQuery.includes("ridda") || lowerQuery.includes("sanitario") || lowerQuery.includes("agua") || lowerQuery.includes("ueh")) {
      mockAnswer = "El diseño de la red sanitaria domiciliaria (pág. 21) contempla un total de 18 Unidades de Equivalencia Hidráulica (UEH), lo que determina un Gasto Máximo Probable (QMP) de 15.2 L/min, justificando un medidor de arranque de diámetro nominal 19mm (3/4\").";
      mockSources = [
        {
          page: 21,
          snippet: "Memoria Hidráulica - Agua Potable: Diámetro de la matriz de cobre de 3/4 pulg para caudales probables hasta 50 L/min...",
          relevance: 0.91
        }
      ];
    } else {
      // Default intelligent placeholder response
      mockAnswer = `Análisis RAG del documento ${documentId}: La consulta '${query}' fue procesada sobre los fragmentos indexados del PDF. Se identificaron referencias generales sobre optimización de recursos e ingeniería de detalle en el capítulo II.`;
      mockSources = [
        {
          page: 1,
          snippet: "Introducción y Resumen Ejecutivo: Alcance general del proyecto de ingeniería estructural y especialidades asociadas...",
          relevance: 0.70
        }
      ];
    }

    const payload: RAGResponse = {
      answer: mockAnswer,
      documentId,
      sources: mockSources,
      timestamp: new Date().toISOString()
    };

    return NextResponse.json(payload, { status: 200 });

  } catch (error) {
    console.error("RAG engine foundation error:", error);
    return NextResponse.json(
      { error: "Error interno del servidor en RAG Core Foundation: " + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
