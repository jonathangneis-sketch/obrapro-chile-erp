/**
 * OBRAPRO CHILE — Memoria de Cálculo de Puesta a Tierra (RIC N°06 / RIC N°18).
 *
 * Implementado con @react-pdf/renderer sobre el sistema canónico DocumentoObraPro.
 * Respalda el cálculo de mallas de puesta a tierra bajo el método de Laurent.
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
  type ColumnaTabla,
  View,
  Text,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";
import { leyendaNormativaEspecialidad } from "@/lib/normativa/registroVigencias";
import type { GroundingMemoPayload } from "./GroundingMemoGenerator";

export interface GroundingPdfDocumentProps {
  data: GroundingMemoPayload;
  empresa?: EmpresaDocumento;
}

const seccionCompacta = { marginTop: 6, marginBottom: 2 };

function nombreTipoTierra(tipo: string): string {
  switch (tipo) {
    case "Servicio_BT":
      return "Tierra de Servicio (BT)";
    case "Proteccion_BT":
      return "Tierra de Protección (BT)";
    case "Subestacion_MT":
      return "Subestación de Media Tensión (MT)";
    default:
      return tipo.replace(/_/g, " ");
  }
}

export function GroundingPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: GroundingPdfDocumentProps) {
  const { input, result } = data;
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";

  const radioEq = Math.sqrt(result.areaM2 / Math.PI);

  // 1. Datos base (4 columnas para optimizar espacio vertical)
  const datosBase: DatoDoc[] = [
    { etiqueta: "PROYECTO", valor: data.projectName || sinRegistro, span: 2 },
    { etiqueta: "FECHA", valor: data.date || sinRegistro },
    { etiqueta: "MANDANTE", valor: data.clientName || porDeclarar },
    {
      etiqueta: "TIPO DE SISTEMA",
      valor: nombreTipoTierra(input.tipoPuestaTierra),
      span: 2,
    },
    {
      etiqueta: "RESISTIVIDAD DEL TERRENO",
      valor: `${input.resistividadOhmM.toFixed(1)} Ohm·m`,
      span: 2,
    },
    {
      etiqueta: "LARGO DE MALLA",
      valor: `${input.largoMallaM.toFixed(1)} m`,
    },
    {
      etiqueta: "ANCHO DE MALLA",
      valor: `${input.anchoMallaM.toFixed(1)} m`,
    },
    {
      etiqueta: "RETICULADO (MÓDULO)",
      valor: `${input.reticuladoM.toFixed(1)} m`,
    },
    {
      etiqueta: "PROFUNDIDAD DE ENTERRAMIENTO",
      valor: "0,60 m (RIC N°06)",
    },
  ];

  // 2. Columnas y filas de resultados
  const colsResultados: ColumnaTabla[] = [
    { titulo: "PARÁMETRO GEOMÉTRICO / VARIABLE", ancho: 2.2 },
    { titulo: "VALOR CALCULADO", ancho: 1.4, mono: true },
    { titulo: "UNIDAD", ancho: 0.8, alinear: "center", mono: true },
    { titulo: "MÉTODO / REFERENCIA NORMATIVA", ancho: 2.3 },
  ];

  const filasResultados: React.ReactNode[][] = [
    [
      "Área total cubierta por la malla (A)",
      result.areaM2.toFixed(1),
      "m²",
      "Geometría de implantación",
    ],
    [
      "Radio equivalente de la malla (r)",
      radioEq.toFixed(2),
      "m",
      "r = √(A / pi) (Laurent)",
    ],
    [
      "Longitud total de conductor enterrado (L)",
      result.longitudTotalConductorM.toFixed(1),
      "m",
      "Reticulado + perímetro de cobre desnudo",
    ],
    [
      "Resistencia de puesta a tierra (R)",
      result.resistenciaOhm.toFixed(2),
      "Ohm",
      "Fórmula de Laurent: R = rho/(4r) + rho/L",
    ],
    [
      "Límite reglamentario admisible",
      `<= ${result.limiteNormativoOhm.toFixed(1)}`,
      "Ohm",
      result.referenciaLimite ? result.referenciaLimite.replace(/Ω/g, "Ohm") : "RIC N°06",
    ],
  ];

  const cumple = result.cumpleNorma;

  return (
    <DocumentoObraPro
      tipo="MEMORIA TÉCNICA"
      titulo="Sistema de Puesta a Tierra"
      subtitulo="Cálculo justificativo de malla por Método de Laurent (RIC N°06 / RIC N°18 SEC)"
      numero={data.projectName.toUpperCase()}
      empresa={empresa}
      borrador={data.borrador ?? false}
      leyendaNormativa={leyendaNormativaEspecialidad("electrica")}
    >
      {/* 1. OBJETIVO */}
      <Seccion numero="1" titulo="Objetivo y alcance" style={seccionCompacta}>
        <Parrafo>
          Respaldar el cálculo y dimensionamiento de la malla de puesta a tierra para el proyecto
          «{data.projectName.toUpperCase()}». Se aplica la formulación analítica de Laurent
          para determinar la resistencia esperada respecto a los límites exigidos por el Pliego Técnico
          Normativo RIC N°06 de la Superintendencia de Electricidad y Combustibles (SEC).
        </Parrafo>
      </Seccion>

      {/* 2. PARÁMETROS BASE */}
      <Seccion numero="2" titulo="Parámetros de terreno y diseño geométrico" style={seccionCompacta}>
        <Datos items={datosBase} columnas={4} />
      </Seccion>

      {/* 3. RESULTADOS DE CÁLCULO */}
      <Seccion numero="3" titulo="Resultados del cálculo (Método de Laurent)" style={seccionCompacta}>
        <Tabla columnas={colsResultados} filas={filasResultados} />
      </Seccion>

      {/* 4. CONCLUSIÓN DE CUMPLIMIENTO */}
      <Seccion numero="4" titulo="Conclusión y estado de cumplimiento" style={seccionCompacta}>
        {cumple ? (
          <View style={{ backgroundColor: C.tinta, padding: 5, marginTop: 2, marginBottom: 2 }} wrap={false}>
            <Text style={{ fontFamily: F.mono, fontSize: 6.2, color: C.naranja, letterSpacing: 0.8, textTransform: "uppercase" }}>
              ESTADO NORMATIVO: CUMPLE
            </Text>
            <Text style={{ fontFamily: F.titulo, fontWeight: 700, fontSize: 10, color: C.blanco, marginTop: 1 }}>
              Resistencia calculada: R = {result.resistenciaOhm.toFixed(2)} Ohm (Límite: &lt;= {result.limiteNormativoOhm.toFixed(1)} Ohm)
            </Text>
            <Text style={{ fontSize: 6.5, color: C.grisClaro, marginTop: 1 }}>
              La resistencia calculada satisface el valor máximo admisible para {nombreTipoTierra(input.tipoPuestaTierra)} según {result.referenciaLimite ? result.referenciaLimite.replace(/Ω/g, "Ohm") : "RIC N°06"}.
            </Text>
          </View>
        ) : (
          <Aviso titulo="NO CUMPLE NORMATIVA / OBSERVACIONES TÉCNICAS">
            <Parrafo style={{ color: C.negativo, marginBottom: 2 }}>
              • La resistencia calculada (R = {result.resistenciaOhm.toFixed(2)} Ohm) excede el límite normativo de {result.limiteNormativoOhm.toFixed(1)} Ohm.
            </Parrafo>
            {result.recomendaciones.map((rec, idx) => (
              <Parrafo key={idx} style={{ color: C.negativo, marginBottom: 2 }}>
                • {rec.replace(/Ω/g, "Ohm")}
              </Parrafo>
            ))}
          </Aviso>
        )}
      </Seccion>

      {/* NOTA PROFESIONAL Y FIRMA */}
      <Parrafo style={{ fontSize: 6.2, color: C.gris, marginTop: 2, marginBottom: 2 }}>
        Herramienta de cálculo profesional ObraPro Chile. Los valores definitivos de resistencia de la puesta
        a tierra deben ser verificados y protocolizados en terreno mediante telurómetro conforme al Pliego RIC N°19.
      </Parrafo>

      <Firmas
        style={{ marginTop: 4 }}
        firmas={[
          {
            nombre: data.profesional?.nombre ?? porDeclarar,
            detalle: [
              "Instalador Eléctrico Autorizado SEC",
              data.profesional?.rut ? `RUT: ${data.profesional.rut}` : undefined,
              data.profesional?.reg ? `Licencia: ${data.profesional.reg}` : undefined,
            ],
          },
          {
            nombre: data.clientName || porDeclarar,
            detalle: [
              "Mandante / Propietario",
              "Aprobación de Memoria Técnica",
            ],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
