/**
 * OBRAPRO CHILE — Memoria Técnica de Eficiencia Energética (OGUC Art. 4.1.10 / NCh 853).
 *
 * Implementado con @react-pdf/renderer sobre el sistema canónico DocumentoObraPro.
 * Unifica el cálculo térmico DDD v2 y el motor térmico legacy en un documento formal.
 */
import React from "react";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  Tabla,
  Parrafo,
  Aviso,
  Firmas,
  type DatoDoc,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { leyendaNormativaEspecialidad } from "@/lib/normativa/registroVigencias";
import type { BOMItemV1 } from "@/types/engineering";
import type { ThermalNetworkResult } from "@/lib/domain/thermal/types";
import type { ThermalAuditResult } from "@/lib/engines/thermal";
import {
  fNum,
  colsNormativaTermica,
  filasNormativaTermica,
  colsElementosTermicos,
  colsVidriados,
  colsConclusionesTermicas,
  construirFilasElementosDDD,
  construirFilasElementosLegacy,
  construirFilasVidriados,
} from "./termicoPdfTablas";

export interface UnifiedThermalMemoPayload {
  projectId?: string;
  projectName: string;
  clientName: string;
  profesional?: string;
  location: {
    lat?: string;
    lng?: string;
    address: string;
  };
  date: string;
  bomData?: BOMItemV1[];
  resultado?: ThermalNetworkResult | null;
  auditResult?: ThermalAuditResult | null;
}

export interface TermicoPdfDocumentProps {
  data: UnifiedThermalMemoPayload;
  empresa?: EmpresaDocumento;
}

const sCompact = { marginTop: 6, marginBottom: 2 };

export function TermicoPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: TermicoPdfDocumentProps) {
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";
  const year = new Date().getFullYear();
  const docCode = data.projectId
    ? `PROY-${year}-TER-${data.projectName.toUpperCase().slice(0, 15)}`
    : `MEM-TER-${year}`;

  const res = data.resultado;
  const audit = data.auditResult;

  const zona = res?.zonaTermica || audit?.zonaClimatica || "Verificar";
  const comuna = res?.comuna || data.location?.address || sinRegistro;

  // 1. Datos base
  const datosBase: DatoDoc[] = [
    { etiqueta: "PROYECTO", valor: data.projectName || sinRegistro, span: 2 },
    { etiqueta: "FECHA", valor: data.date || sinRegistro },
    { etiqueta: "MANDANTE", valor: data.clientName || porDeclarar },
    {
      etiqueta: "DIRECCIÓN / EMPLAZAMIENTO",
      valor: data.location?.address || sinRegistro,
      span: 3,
    },
    {
      etiqueta: "COMUNA Y ZONA TÉRMICA",
      valor: `${comuna} (Zona ${zona})`,
    },
    {
      etiqueta: "MÉTODO DE CÁLCULO",
      valor: "Transmitancia térmica ponderada U = 1 / Rt (NCh 853)",
      span: 2,
    },
    {
      etiqueta: "NORMATIVA APLICABLE",
      valor: "OGUC Art. 4.1.10 / NCh 1079 / NCh 853",
      span: 2,
    },
  ];

  // 2. Elementos
  const filasElementos: string[][] = res
    ? construirFilasElementosDDD(res.elementosResultados)
    : audit
      ? construirFilasElementosLegacy(audit)
      : [];

  // 3. Vidriados
  const filasVidriados: string[][] =
    res && res.vidriazoPorFachada && res.vidriazoPorFachada.length > 0
      ? construirFilasVidriados(res.vidriazoPorFachada)
      : [];

  // 4. Conclusiones y validación
  const cumpleGlobal = res ? res.isValid : (audit?.isValid ?? false);
  const avgU = res
    ? res.elementosResultados.length > 0
      ? res.elementosResultados.reduce((s, e) => s + e.uCalculadoWm2K, 0) / res.elementosResultados.length
      : null
    : audit && audit.complexResults.length > 0
      ? audit.complexResults.reduce((s, c) => s + c.uEfectivo, 0) / audit.complexResults.length
      : null;
  const avgLim = res
    ? res.elementosResultados.length > 0
      ? res.elementosResultados.reduce((s, e) => s + e.uExigidoWm2K, 0) / res.elementosResultados.length
      : null
    : audit && audit.complexResults.some((c) => c.uMaxAllowed !== null)
      ? (() => {
          const conLimite = audit.complexResults.filter(
            (c): c is typeof c & { uMaxAllowed: number } => c.uMaxAllowed !== null,
          );
          return conLimite.reduce((s, c) => s + c.uMaxAllowed, 0) / conLimite.length;
        })()
      : null;

  const uTotal = avgU !== null ? `${fNum(avgU, 2)} W/m²K` : "-";
  const uMax = avgLim !== null ? `${fNum(avgLim, 2)} W/m²K` : "-";

  const filasConcl: React.ReactNode[][] = [
    ["U promedio envolvente", uTotal, "NCh 853:2021"],
    ["U máximo admisible de referencia", uMax, `OGUC Art. 4.1.10 (Zona ${zona})`],
    ["Estado general del diseño", cumpleGlobal ? "CUMPLE" : "SUPERA LÍMITE", "OGUC Art. 4.1.10"],
  ];

  return (
    <DocumentoObraPro
      tipo="MEMORIA TÉCNICA"
      titulo="Memoria Técnica de Eficiencia Energética"
      subtitulo="Cumplimiento Normativo OGUC Art. 4.1.10 · NCh 853 · Acondicionamiento Térmico"
      numero={docCode}
      empresa={empresa}
      borrador={false}
      leyendaNormativa={leyendaNormativaEspecialidad("termica")}
    >
      {/* 1. ANTECEDENTES Y BASES DE DISEÑO */}
      <Seccion numero="1" titulo="Antecedentes y bases de diseño térmico" style={sCompact}>
        <Datos items={datosBase} columnas={4} />
      </Seccion>

      {/* 2. MARCO NORMATIVO */}
      <Seccion numero="2" titulo="Marco normativo de referencia (OGUC y NCh)" style={sCompact}>
        <Tabla columnas={colsNormativaTermica} filas={filasNormativaTermica} />
      </Seccion>

      {/* 3. TRANSMITANCIA TÉRMICA U (ENVOLVENTE OPACA) */}
      {filasElementos.length > 0 ? (
        <Seccion numero="3" titulo="Transmitancia térmica (U) por complejo estructural — NCh 853" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Verificación de transmitancia térmica U (W/m²K) calculada como el recíproco de la resistencia térmica total Rt (Rsi + Rcapas + Rse) frente a los límites máximos establecidos por la OGUC para la Zona {zona}.
          </Parrafo>
          <Tabla columnas={colsElementosTermicos} filas={filasElementos} />
        </Seccion>
      ) : null}

      {/* 4. VIDRIADOS Y FACHADAS */}
      {filasVidriados.length > 0 ? (
        <Seccion numero="4" titulo="Porcentaje máximo de superficie vidriada por fachada — OGUC Art. 4.1.10" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Exigencias de relación de ventana respecto a los paramentos exteriores según orientación y zona térmica.
          </Parrafo>
          <Tabla columnas={colsVidriados} filas={filasVidriados} />
        </Seccion>
      ) : null}

      {/* 5. CUBICACIÓN DE AISLACIÓN (BOM) */}
      {data.bomData && data.bomData.length > 0 ? (
        <Seccion numero="5" titulo="Cubicación y especificación de materiales aislantes" style={sCompact}>
          <Tabla
            columnas={[
              { titulo: "CÓDIGO", ancho: 1.5, mono: true },
              { titulo: "DESCRIPCIÓN DE AISLANTE O COMPLEJO", ancho: 3.5 },
              { titulo: "UNIDAD", ancho: 1.0, alinear: "center", mono: true },
              { titulo: "CANTIDAD", ancho: 1.0, alinear: "right", mono: true },
            ]}
            filas={data.bomData.map((item) => [
              item.code,
              item.description,
              item.unit,
              String(item.quantity),
            ])}
          />
        </Seccion>
      ) : null}

      {/* 6. VALIDACIÓN Y CONCLUSIONES */}
      <Seccion numero="6" titulo="Validación normativa y conclusiones" style={sCompact}>
        <Tabla columnas={colsConclusionesTermicas} filas={filasConcl} />
        <Aviso titulo="DICTAMEN TÉCNICO OFICIAL DE CUMPLIMIENTO">
          <Parrafo style={{ color: C.gris, fontSize: 6.8 }}>
            Los valores de resistencia térmica de materiales y límites de transmitancia de la OGUC Art. 4.1.10 se presentan a modo de cálculo técnico justificativo. El proyecto definitivo debe ser certificado o suscrito por el arquitecto proyectista ante la Dirección de Obras Municipales (DOM) correspondiente.
          </Parrafo>
        </Aviso>
      </Seccion>

      {/* FIRMAS DE RESPONSABILIDAD */}
      <Firmas
        style={{ marginTop: 8 }}
        firmas={[
          {
            nombre: data.profesional || porDeclarar,
            detalle: [
              "Profesional Proyectista / Asesor Térmico",
              "Acreditación Profesional",
              "Firma y Timbre",
            ],
          },
          {
            nombre: data.clientName || porDeclarar,
            detalle: [
              "Mandante / Propietario",
              "Aprobación de Memoria Térmica",
            ],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
