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
  Destacado,
  Firmas,
  type DatoDoc,
  type ColumnaTabla,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { leyendaNormativaEspecialidad } from "@/lib/normativa/registroVigencias";
import type { AlimentadorMemoPayload } from "./AlimentadorMemoGenerator";

export interface AlimentadorPdfDocumentProps {
  data: AlimentadorMemoPayload;
  empresa?: EmpresaDocumento;
}

export function AlimentadorPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: AlimentadorPdfDocumentProps) {
  const { input, result } = data;
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";

  // 1. Datos base
  const datosBase: DatoDoc[] = [
    { etiqueta: "PROYECTO", valor: data.projectName || sinRegistro, span: 2 },
    { etiqueta: "FECHA", valor: data.date || sinRegistro },
    { etiqueta: "DESTINO / EDIFICIO", valor: input.tipoEdificio || porDeclarar },
    {
      etiqueta: "POTENCIA TOTAL INSTALADA",
      valor: `${input.potenciaTotalW.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} W`,
    },
    {
      etiqueta: "POTENCIA FUERZA / CLIMA",
      valor:
        typeof input.potenciaFuerzaW === "number"
          ? `${input.potenciaFuerzaW.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} W`
          : "Sin registro (100% alumbrado)",
    },
    {
      etiqueta: "LONGITUD DECLARADA",
      valor: `${input.longitudM.toFixed(2)} m`,
    },
    {
      etiqueta: "SISTEMA Y FASES",
      valor: input.fases === 3 ? "Trifásico (380 V)" : "Monofásico (220 V)",
    },
    {
      etiqueta: "TEMPERATURA AMBIENTE",
      valor: `${input.temperaturaAmbC} °C`,
    },
    {
      etiqueta: "CONDUCTORES EN DUCTO",
      valor: `${input.numCondDucto ?? 2} conductores`,
    },
  ];

  // 2. Columnas y filas de resultados
  const colsResultados: ColumnaTabla[] = [
    { titulo: "VARIABLE CALCULADA", ancho: 2.2 },
    { titulo: "RESULTADO", ancho: 1.5, mono: true },
    { titulo: "UNIDAD", ancho: 0.9, alinear: "center", mono: true },
    { titulo: "CRITERIO / REFERENCIA NORMATIVA", ancho: 2.2 },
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
      "Regla de Oro: Id ≤ In ≤ Iz",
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
      "Caída de tensión calculada (ΔV)",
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
      leyendaNormativa={leyendaNormativaEspecialidad("electrica")}
    >
      {/* 1. OBJETIVO */}
      <Seccion numero="1" titulo="Objetivo y alcance">
        <Parrafo>
          Respaldar el cálculo y dimensionamiento técnico del alimentador general para el proyecto
          «{data.projectName.toUpperCase()}». Se verifica la capacidad admisible de corriente
          corregida por temperatura ambiente y agrupamiento, la selección de la protección termomagnética
          bajo la Regla de Oro (Id ≤ In ≤ Iz) y la limitación estricta de caída de tensión conforme al
          Pliego Técnico Normativo RIC N°03 de la Superintendencia de Electricidad y Combustibles (SEC).
        </Parrafo>
      </Seccion>

      {/* 2. PARÁMETROS BASE */}
      <Seccion numero="2" titulo="Parámetros de diseño">
        <Datos items={datosBase} columnas={3} />
      </Seccion>

      {/* 3. RESULTADOS DE DIMENSIONAMIENTO */}
      <Seccion numero="3" titulo="Dimensionamiento y verificación de capacidad">
        <Tabla columnas={colsResultados} filas={filasResultados} />
      </Seccion>

      {/* 4. CONCLUSIÓN DE CUMPLIMIENTO */}
      <Seccion numero="4" titulo="Conclusión y estado de cumplimiento">
        {cumple ? (
          <Destacado
            etiqueta="ESTADO NORMATIVO: CUMPLE"
            valor={`ΔV = ${result.voltageDropPct.toFixed(2)}% · Id = ${result.corrienteA.toFixed(2)} A ≤ In = ${result.disyuntorAmp} A ≤ Iz = ${result.izCorregidaA.toFixed(2)} A`}
            nota="El alimentador general satisface plenamente las exigencias del RIC N°03 y RIC N°04 de la SEC para la carga y longitud declaradas."
          />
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
      <Parrafo style={{ fontSize: 7, color: C.gris, marginTop: 12 }}>
        Herramienta de cálculo profesional ObraPro Chile. Los resultados deben ser validados por el
        Instalador Autorizado SEC o Proyectista responsable de la declaración TE-1 ante la SEC.
      </Parrafo>

      <Firmas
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
