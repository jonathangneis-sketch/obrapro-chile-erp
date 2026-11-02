/**
 * OBRAPRO CHILE — Memoria Técnica de Gas (SEC DS N°66/2007).
 *
 * Implementado con @react-pdf/renderer sobre el sistema canónico DocumentoObraPro.
 * Respalda el cálculo de redes de gas en baja presión, QMS y equipos GLP.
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
  View,
  Text,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { leyendaNormativaEspecialidad } from "@/lib/normativa/registroVigencias";
import { LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII } from "@/lib/engines/gas";
import type { GasMemoPayload } from "./GasMemoGenerator";
import {
  fNum,
  estadoTramoPdf,
  excedeAlgo,
  colsQMS,
  colsRedGas,
  colsGLP,
  colsConclGas,
  construirFilasRedGas,
  construirFilasLegacy,
} from "./gasPdfTablas";

export interface GasPdfDocumentProps {
  data: GasMemoPayload;
  empresa?: EmpresaDocumento;
}

const sCompact = { marginTop: 6, marginBottom: 2 };
const cleanG = (s: string) => s.replaceAll("≥", ">=").replaceAll("≤", "<=").replaceAll("Δ", "d");

export function GasPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: GasPdfDocumentProps) {
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";
  const year = new Date().getFullYear();
  const docCode = data.projectId
    ? `PROY-${year}-GAS-${data.projectName.toUpperCase().slice(0, 15)}`
    : `MEM-GAS-${year}`;

  const nr = data.networkResult;
  const audit = data.auditResult;
  const qms = nr?.qmsResult;
  const glp = data.equipoGLP;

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
      etiqueta: "TIPO DE GAS",
      valor: nr ? (nr.gasType === "GLP" ? "Gas Licuado (GLP)" : "Gas Natural (GN)") : "GLP / GN",
    },
    {
      etiqueta: "PRESIÓN NOMINAL",
      valor: nr ? `${nr.presionNominalMbar} mbar` : "28 mbar (GLP) / 18 mbar (GN)",
    },
    {
      etiqueta: "PÉRDIDA MÁXIMA (dP)",
      valor: nr ? `${nr.deltaPMaxPermitidoPa} Pa (${nr.deltaPMaxPermitidoMbar} mbar)` : "150 Pa (GLP) / 120 Pa (GN)",
    },
    {
      etiqueta: "VELOCIDAD MÁXIMA",
      valor: "20 m/s (Baja Presión)",
    },
    {
      etiqueta: "TEMPERATURA DISEÑO",
      valor: nr ? `${nr.temperaturaDisenoCelsius} °C (${nr.comuna || "Chile"})` : "15 °C",
    },
  ];

  // 2. QMS
  const filasQMS: React.ReactNode[][] = qms
    ? qms.artefactosOrdenados.map((a, i) => [
        a.nombre,
        fNum(a.potenciaKw, 1),
        fNum(a.caudalM3h, 4),
        `${(qms.factoresPorArtefacto[i] * 100).toFixed(0)}%`,
        fNum((a.caudalM3h ?? 0) * qms.factoresPorArtefacto[i], 4),
      ])
    : [];

  const filasRed = nr ? construirFilasRedGas(nr) : audit ? construirFilasLegacy(audit) : [];

  // Resumen conclusiones
  const total = nr
    ? `${nr.deltaPTotalPa.toFixed(1)} Pa (${nr.deltaPTotalMbar.toFixed(4)} mbar)`
    : audit
      ? `${(audit.totalPressureDropMbar * 100).toFixed(1)} Pa`
      : "-";
  const limite = nr
    ? `${nr.deltaPMaxPermitidoPa} Pa (${nr.deltaPMaxPermitidoMbar} mbar)`
    : audit
      ? `${(audit.maxAllowedDropMbar * 100).toFixed(0)} Pa`
      : "-";
  const estadoGlobal = estadoTramoPdf(
    nr
      ? !excedeAlgo(nr.warnings) && nr.tramoResults.every((r) => !excedeAlgo(r.warnings))
      : (audit?.isValid ?? false),
  );

  const filasConcl: React.ReactNode[][] = [
    ["dP total camino crítico", total, "DS N°66 Art. 72"],
    ["Límite reglamentario", limite, "DS N°66 Art. 72"],
    [
      "Velocidad máxima",
      nr ? `${Math.max(...nr.tramoResults.map((r) => r.velocidadMs), 0).toFixed(2)} m/s` : "—",
      "DS N°66 Art. 75",
    ],
    ["Estado global del diseño", estadoGlobal, "DS N°66/2007 SEC"],
  ];

  return (
    <DocumentoObraPro
      tipo="MEMORIA TÉCNICA"
      titulo="Memoria Técnica de Instalación de Gas"
      subtitulo="Cumplimiento Normativo SEC (Decreto Supremo N°66/2007) · Baja Presión"
      numero={docCode}
      empresa={empresa}
      borrador={false}
      leyendaNormativa={leyendaNormativaEspecialidad("gas")}
    >
      {/* 1. ANTECEDENTES Y BASES DE DISEÑO */}
      <Seccion numero="1" titulo="Antecedentes y bases de diseño" style={sCompact}>
        <Datos items={datosBase} columnas={4} />
      </Seccion>

      {/* 2. MARCO NORMATIVO */}
      <Seccion numero="2" titulo="Marco normativo de referencia (DS N°66 SEC)" style={sCompact}>
        <Tabla
          columnas={[
            { titulo: "NORMA / ARTÍCULO", ancho: 2.2 },
            { titulo: "DISPOSICIÓN TÉCNICA APLICADA", ancho: 4.8 },
          ]}
          filas={[
            ["DS N°66/2007 Art. 3", "Definiciones técnicas: densidad relativa, presión nominal, baja presión (BP <= 50 mbar)."],
            ["DS N°66/2007 Art. 61", "Clasificación de artefactos según circuito de combustión: Tipo A, B y C."],
            ["DS N°66/2007 Art. 72", "Pérdida de presión máxima permitida en red BP: GLP <= 150 Pa · GN <= 120 Pa."],
            ["DS N°66/2007 Art. 75", "Velocidad máxima admisible en redes de baja presión: 20 m/s."],
            ["Fórmula de Renouard BP", "Cálculo lineal de pérdida de carga: dP = 232000 x d x Leq x Q^1.82 / D^4.82."],
            ["DS N°66/2007 Tabla IX", "Longitudes equivalentes de accesorios y singularidades según diámetro."],
          ]}
        />
      </Seccion>

      {/* 3. CAUDAL MÁXIMO SIMULTÁNEO (QMS) */}
      {qms ? (
        <Seccion numero="3" titulo="Caudal Máximo Simultáneo (QMS)" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Método de simultaneidad DS N°66: F1=1.00, F2=0.75, F3=0.50, F4+=0.25. Caudal total simultáneo = {qms.caudalSimultaneoM3h.toFixed(4)} m³/h.
          </Parrafo>
          <Tabla columnas={colsQMS} filas={filasQMS} />
        </Seccion>
      ) : null}

      {/* 4. CÁLCULO HIDRÁULICO DE LA RED */}
      {filasRed.length > 0 ? (
        <Seccion numero="4" titulo="Cálculo hidráulico — Red de tuberías (Renouard BP)" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Dimensionamiento por tramo bajo fórmula de Renouard para baja presión.
          </Parrafo>
          <Tabla columnas={colsRedGas} filas={filasRed} />
        </Seccion>
      ) : null}

      {/* 6. EQUIPO DE CILINDROS GLP (SECCIÓN 6B / DS 66) */}
      {glp ? (
        <Seccion numero="5" titulo="Equipo de cilindros GLP — DS N°66 Arts. 62 a 66" style={sCompact}>
          <Tabla columnas={colsGLP} filas={glp.filas.map((f) => f.map((c) => cleanG(String(c))))} />
          <View style={{ marginTop: 4, padding: 4, backgroundColor: C.papel }}>
            {!glp.contrastado ? (
              <Text style={{ fontSize: 6.8, color: C.negativo, marginBottom: 2 }}>
                • RESULTADO ESTIMATIVO: las Tablas XVI a XIX, las temperaturas por comuna y la fórmula f.7 no han sido contrastadas con el Diario Oficial (19-07-2007, pp. 37–38). Verificar antes de presentar a la SEC.
              </Text>
            ) : null}
            {glp.observaciones.map((obs, idx) => (
              <Text key={idx} style={{ fontSize: 6.5, color: C.gris, marginTop: 1 }}>
                • {cleanG(obs)}
              </Text>
            ))}
          </View>
        </Seccion>
      ) : null}

      {/* CUBICACIÓN (BOM) */}
      {data.bomData && data.bomData.length > 0 ? (
        <Seccion numero="6" titulo="Cubicación y lista de materiales" style={sCompact}>
          <Tabla
            columnas={[
              { titulo: "CÓDIGO", ancho: 1.5, mono: true },
              { titulo: "DESCRIPCIÓN TÉCNICA", ancho: 3.5 },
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

      {/* 7. VALIDACIÓN Y CONCLUSIONES */}
      <Seccion numero="7" titulo="Validación y conclusiones normativas" style={sCompact}>
        <Tabla columnas={colsConclGas} filas={filasConcl} />
        {!LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII ? (
          <Aviso titulo="LÍMITE DE PÉRDIDA DE CARGA ADMISIBLE: PENDIENTE DE CONTRASTACIÓN">
            <Parrafo style={{ color: C.gris, fontSize: 6.8 }}>
              La pérdida de carga admisible (120/150 Pa) proviene del cálculo y no de la Tabla VIII del DS N°66 (imagen en Diario Oficial). Confirmar con la tabla oficial antes de declarar ante la SEC.
            </Parrafo>
          </Aviso>
        ) : null}
      </Seccion>

      {/* NOTA PROFESIONAL Y FIRMAS */}
      <Parrafo style={{ fontSize: 6.2, color: C.gris, marginTop: 4, marginBottom: 4 }}>
        Cálculos realizados conforme al DS N°66/2007 de la SEC Chile. Debe ser revisado y suscrito por un Instalador de Gas Autorizado SEC Clase A o B habilitado antes de su ejecución.
      </Parrafo>

      <Firmas
        style={{ marginTop: 6 }}
        firmas={[
          {
            nombre: data.profesional ?? porDeclarar,
            detalle: [
              "Instalador de Gas Autorizado SEC",
              "Clase A o B (DS N°66)",
              "Firma y N° Licencia SEC",
            ],
          },
          {
            nombre: data.clientName || porDeclarar,
            detalle: [
              "Mandante / Propietario",
              "Aprobación de Proyecto de Gas",
            ],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
