/**
 * OBRAPRO CHILE — Memoria de Cálculo de Alimentadores (RIC N°03 / RIC N°18).
 *
 * Implementado con @react-pdf/renderer sobre el sistema canónico DocumentoObraPro.
 * Respalda el cálculo de alimentadores conforme al Pliego Técnico Normativo RIC N°03.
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
import type { AlimentadorMemoPayload } from "./AlimentadorMemoGenerator";

export interface AlimentadorPdfDocumentProps {
  data: AlimentadorMemoPayload;
  empresa?: EmpresaDocumento;
}

const seccionCompacta = { marginTop: 6, marginBottom: 2 };

export function AlimentadorPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: AlimentadorPdfDocumentProps) {
  const { input, result } = data;
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";

  // 1. Datos base (4 columnas para optimizar espacio vertical)
  const datosBase: DatoDoc[] = [
    { etiqueta: "PROYECTO", valor: data.projectName || sinRegistro, span: 2 },
    { etiqueta: "FECHA", valor: data.date || sinRegistro },
    { etiqueta: "DESTINO / EDIFICIO", valor: input.tipoEdificio || porDeclarar },
    {
      etiqueta: "POTENCIA INSTALADA",
      valor: `${input.potenciaTotalW.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} W`,
    },
    {
      etiqueta: "POTENCIA FUERZA",
      valor:
        typeof input.potenciaFuerzaW === "number"
          ? `${input.potenciaFuerzaW.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} W`
          : "Sin reg. (100% alum.)",
    },
    {
      etiqueta: "LONGITUD DECLARADA",
      valor: `${input.longitudM.toFixed(1)} m`,
    },
    {
      etiqueta: "SISTEMA Y FASES",
      valor: input.fases === 3 ? "Trifásico (380 V)" : "Monofásico (220 V)",
    },
    {
      etiqueta: "TEMPERATURA AMBIENTE",
      valor: `${input.temperaturaAmbC} °C`,
      span: 2,
    },
    {
      etiqueta: "CONDUCTORES EN DUCTO",
      valor: `${input.numCondDucto ?? 2} conductores`,
      span: 2,
    },
  ];

  // 2. Columnas y filas de resultados
  const colsResultados: ColumnaTabla[] = [
    { titulo: "VARIABLE CALCULADA", ancho: 2.2 },
    { titulo: "RESULTADO", ancho: 1.4, mono: true },
    { titulo: "UNIDAD", ancho: 0.8, alinear: "center", mono: true },
    { titulo: "CRITERIO / REFERENCIA NORMATIVA", ancho: 2.3 },
  ];

  const filasResultados: React.ReactNode[][] = [
    [
      "Factor de demanda aplicado",
      result.factorDemanda.toFixed(2),
      "-",
      "RIC N°03 Tabla 3.1",
    ],
    [
      "Potencia demandada real",
      result.potenciaDemandadaW.toFixed(2),
      "W",
      "Potencia simultánea calculada",
    ],
    [
      "Corriente de diseño (Id)",
      result.corrienteA.toFixed(2),
      "A",
      "Corriente nominal requerida",
    ],
    [
      "Capacidad del disyuntor (In)",
      result.disyuntorAmp.toString(),
      "A",
      "Protección de sobrecorriente",
    ],
    [
      "Ampacidad corregida (Iz)",
      result.izCorregidaA.toFixed(2),
      "A",
      "Regla de Oro: Id <= In <= Iz",
    ],
    [
      "Sección conductor requerida",
      result.seccionMm2.toString(),
      "mm²",
      "Fase y neutro (cobre)",
    ],
    [
      "Tipo de conductor y aislación",
      result.conductorTipo,
      "-",
      result.normRef || "RIC N°04 Tabla 4.4",
    ],
    [
      "Caída de tensión calculada",
      `${result.voltageDropPct.toFixed(2)}%`,
      "%",
      "RIC N°03 (Máx. 3,0 % en alimentador)",
    ],
  ];

  if (result.seccionPEMm2) {
    filasResultados.push([
      "Conductor de protección (PE)",
      result.seccionPEMm2.toString(),
      "mm²",
      "RIC N°06 Tabla 6.2",
    ]);
  }

  const cumple = result.warnings.length === 0;

  return (
    <DocumentoObraPro
      tipo="MEMORIA TÉCNICA"
      titulo="Cálculo de Alimentador General"
      subtitulo="Dimensionamiento según Pliegos Técnicos RIC N°03, RIC N°04 y RIC N°18 (SEC)"
      numero={data.projectName.toUpperCase()}
      empresa={empresa}
      borrador={data.borrador ?? false}
    >
      {/* 1. OBJETIVO */}
      <Seccion numero="1" titulo="Objetivo y alcance" style={seccionCompacta}>
        <Parrafo>
          Respaldar el dimensionamiento del alimentador general para el proyecto
          «{data.projectName.toUpperCase()}» conforme a los Pliegos Técnicos Normativos RIC N°03 y RIC N°04 de la SEC.
        </Parrafo>
      </Seccion>

      {/* 2. PARÁMETROS BASE */}
      <Seccion numero="2" titulo="Parámetros de diseño" style={seccionCompacta}>
        <Datos items={datosBase} columnas={4} />
      </Seccion>

      {/* 3. RESULTADOS DE DIMENSIONAMIENTO */}
      <Seccion numero="3" titulo="Dimensionamiento y verificación de capacidad" style={seccionCompacta}>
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
              Caída de tensión = {result.voltageDropPct.toFixed(2)} % (Límite reglamentario: 3.00 %)
            </Text>
            <Text style={{ fontSize: 6.5, color: C.grisClaro, marginTop: 1 }}>
              Regla de Oro: Id ({result.corrienteA.toFixed(2)} A) &lt;= In ({result.disyuntorAmp} A) &lt;= Iz ({result.izCorregidaA.toFixed(2)} A). Cumple RIC N°03 y RIC N°04.
            </Text>
          </View>
        ) : (
          <Aviso titulo="NO CUMPLE NORMATIVA / OBSERVACIONES TÉCNICAS">
            {result.warnings.map((w, idx) => (
              <Parrafo key={idx} style={{ color: C.negativo, marginBottom: 2 }}>
                • {w}
              </Parrafo>
            ))}
          </Aviso>
        )}
      </Seccion>

      {/* NOTA PROFESIONAL Y FIRMA */}
      <Parrafo style={{ fontSize: 6.2, color: C.gris, marginTop: 2, marginBottom: 2 }}>
        Herramienta de cálculo profesional ObraPro Chile. Los resultados deben ser validados por el
        Instalador Autorizado SEC o Proyectista responsable de la declaración TE-1 ante la SEC.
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
            nombre: data.clientName ?? porDeclarar,
            detalle: [
              "Mandante / Propietario",
              "Aprobación de Anteproyecto",
            ],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
