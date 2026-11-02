/**
 * OBRAPRO CHILE — Memoria Explicativa Sanitaria (RIDAA DS N°50 / NCh 2485 / NCh 2702).
 *
 * Implementado con @react-pdf/renderer sobre el sistema canónico DocumentoObraPro.
 * Respalda el cálculo de agua potable, alcantarillado, cámaras y verificación RIDAA.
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
import type { SanitarioMemoPayload } from "./SanitarioMemoGenerator";
import {
  fNum,
  labelExcepcion,
  colsQMP,
  colsAP,
  colsCuadro,
  colsSewer,
  colsCamaras,
  colsVerif,
  colsConcl,
  construirFilasAP,
  construirFilasCuadro,
  construirFilasSewer,
  construirFilasCamaras,
  construirFilasVerif,
} from "./sanitarioPdfTablas";

export interface SanitarioPdfDocumentProps {
  data: SanitarioMemoPayload;
  empresa?: EmpresaDocumento;
}

const sCompact = { marginTop: 6, marginBottom: 2 };

export function SanitarioPdfDocument({
  data,
  empresa = { nombre: "ObraPro Chile", rut: "Sin registro" },
}: SanitarioPdfDocumentProps) {
  const sinRegistro = "Sin registro";
  const porDeclarar = "Por declarar";
  const year = new Date().getFullYear();
  const docCode = data.projectId
    ? `PROY-${year}-SAN-${data.projectName.toUpperCase().slice(0, 15)}`
    : `MEM-SAN-${year}`;

  const ap = data.redAPResult;
  const sewer = data.sewerResults;
  const ci = data.camaraResults;
  const cuadro = data.cuadroTramos;
  const chequeos = data.chequeosRIDAA ?? [];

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
      etiqueta: "MÉTODO DE CÁLCULO AP",
      valor:
        data.method === "KINETIC"
          ? "Cinético (Largo real + accesorios)"
          : "Longitud Equivalente (L x 1.5)",
    },
  ];

  // 2. Filas QMP
  const filasQMP: React.ReactNode[][] = ap
    ? [
        ["Suma de gastos instalados (Suma QI)", fNum(ap.qmpResult?.sumQI, 2), "L/min", "RIDAA Anexo N°1"],
        ["QMP - Fórmula NCh 2485", fNum(ap.qmpResult?.formulaQMP, 2), "L/min", "NCh 2485 Art. 4.3.3"],
        ["QMP - Top 2 QI", fNum(ap.qmpResult?.top2QI, 2), "L/min", "NCh 2485 Art. 4.3.3 (excepción)"],
        ["QMP adoptado para cálculo", fNum(ap.qmpResult?.qmp, 2), "L/min", labelExcepcion(ap.qmpResult?.excepcion)],
        ["Medidor de agua potable sugerido", ap.medidorJmapMm ? `Diametro ${ap.medidorJmapMm} mm` : "Por determinar", "mm", "RIDAA / JMAP"],
      ]
    : [];

  const filasAP = construirFilasAP(ap);
  const filasCuadro = construirFilasCuadro(cuadro);
  const filasSewer = construirFilasSewer(sewer);
  const filasCamaras = construirFilasCamaras(ci);
  const filasVerif = construirFilasVerif(chequeos);

  // Resumen conclusiones
  const resumenConcl: React.ReactNode[][] = [];
  if (ap) {
    resumenConcl.push([
      "Red de Agua Potable",
      ap.isValid ? "CUMPLE" : "NO CUMPLE",
      ap.isValid ? "Todos los tramos dentro de los límites DS N°50 Art. 52" : "Presenta tramos fuera de límites reglamentarios",
    ]);
  }
  if (sewer && sewer.length > 0) {
    const ok = sewer.every((r) => r.isValid);
    resumenConcl.push([
      "Red de Alcantarillado (UEH)",
      ok ? "CUMPLE" : "NO CUMPLE",
      ok ? "Capacidad hidráulica verificada según RIDAA Anexo N°5" : "Presenta tramos con capacidad excedida",
    ]);
  }
  if (ci && ci.length > 0) {
    const ok = ci.every((r) => r.isValid);
    resumenConcl.push([
      "Cámaras de Inspección",
      ok ? "CUMPLE" : "NO CUMPLE",
      ok ? "Cotas de radier, alturas y saltos conformes a normativa" : "Presenta cámaras con cotas o alturas no reglamentarias",
    ]);
  }
  if (chequeos.length > 0) {
    const noCumple = chequeos.filter((c) => c.estado === "NO_CUMPLE").length;
    const porVerificar = chequeos.filter((c) => c.estado === "ADVERTENCIA").length;
    resumenConcl.push([
      "Verificación RIDAA (Artículos y Anexos)",
      noCumple > 0 ? "NO CUMPLE" : "CUMPLE",
      noCumple > 0
        ? `${noCumple} exigencia(s) no se cumplen en el diseño actual`
        : porVerificar > 0
          ? `${porVerificar} punto(s) requieren verificación en terreno por el proyectista`
          : "Diseño conforme a la totalidad de las exigencias evaluadas",
    ]);
  } else {
    resumenConcl.push([
      "Verificación RIDAA (Artículos y Anexos)",
      "NO CUMPLE",
      "La verificación contra el RIDAA no se ejecutó para este documento. Sin ella, la memoria no acredita cumplimiento de los artículos y anexos del DS N°50.",
    ]);
  }

  return (
    <DocumentoObraPro
      tipo="MEMORIA TÉCNICA"
      titulo="Memoria Explicativa Sanitaria"
      subtitulo="Cumplimiento Normativo RIDAA (DS N°50) · NCh 2485 · NCh 2702"
      numero={docCode}
      empresa={empresa}
      borrador={false}
      leyendaNormativa={leyendaNormativaEspecialidad("sanitaria")}
    >
      {/* 1. ANTECEDENTES */}
      <Seccion numero="1" titulo="Antecedentes de diseño y entorno" style={sCompact}>
        <Datos items={datosBase} columnas={4} />
      </Seccion>

      {/* 2. CÁLCULO QMP Y MEDIDOR */}
      <Seccion numero="2" titulo="Cálculo QMP y dimensionamiento de medidor (NCh 2485)" style={sCompact}>
        {ap ? (
          <>
            <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
              Cálculo del Gasto Máximo Probable según NCh 2485 Art. 4.3.3: QMP = 1,7391 x (Suma QI)^0,6891
            </Parrafo>
            <Tabla columnas={colsQMP} filas={filasQMP} />
          </>
        ) : (
          <Parrafo style={{ color: C.gris }}>Sin datos de auditoría de agua potable registrados.</Parrafo>
        )}
      </Seccion>

      {/* 3. RED DE AGUA POTABLE */}
      {ap && filasAP.length > 0 ? (
        <Seccion numero="3" titulo="Red de agua potable — Tramos y pérdidas de carga" style={sCompact}>
          <Tabla columnas={colsAP} filas={filasAP} />
        </Seccion>
      ) : null}

      {/* 4.1 CUADRO POR TRAMOS (RIDAA ART. 52 B.E) */}
      {cuadro && cuadro.filas.length > 0 ? (
        <Seccion numero="4.1" titulo="CUADRO DE CÁLCULO POR TRAMOS (RIDAA ART. 52 B.E)" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Verificación hidráulica de presiones mínimas (4 m.c.a.) y velocidades normativas según NCh 2485 y Art. 52 b.e.
          </Parrafo>
          <Tabla columnas={colsCuadro} filas={filasCuadro} />
          <View style={{ marginTop: 4, padding: 4, backgroundColor: C.papel }}>
            <Text style={{ fontSize: 6.8, color: C.tinta }}>
              Artefacto más desfavorable: nodo {cuadro.resumen.nodoCritico ?? "sin registro"}
              {cuadro.resumen.presionMinimaMca !== null ? `, ${cuadro.resumen.presionMinimaMca.toFixed(2)} m.c.a.` : ""}.
              Presión: {cuadro.resumen.estadoPresion}. Velocidad: {cuadro.resumen.estadoVelocidad}. Resultado: {cuadro.resumen.estadoGeneral}.
            </Text>
            {cuadro.resumen.pendientes.map((p, idx) => (
              <Text key={idx} style={{ fontSize: 6.5, color: C.negativo, marginTop: 1 }}>
                • {p}
              </Text>
            ))}
          </View>
        </Seccion>
      ) : null}

      {/* 4. RED DE ALCANTARILLADO */}
      {sewer && filasSewer.length > 0 ? (
        <Seccion numero="4" titulo="Red de alcantarillado — Auditoría UEH (RIDAA Anexo N°5)" style={sCompact}>
          <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
            Límites: V mín 0,6 m/s (autolimpieza), V máx 3,0 m/s (erosión) - NCh 2702. Pendiente 1% a 15% - RIDAA Art. 5.4.
          </Parrafo>
          <Tabla columnas={colsSewer} filas={filasSewer} />
        </Seccion>
      ) : null}

      {/* 5. CÁMARAS DE INSPECCIÓN */}
      {ci && filasCamaras.length > 0 ? (
        <Seccion numero="5" titulo="Cámaras de inspección — Cotas topográficas" style={sCompact}>
          <Tabla columnas={colsCamaras} filas={filasCamaras} />
        </Seccion>
      ) : null}

      {/* 6. LISTA DE MATERIALES (BOM) */}
      {data.bomData && data.bomData.length > 0 ? (
        <Seccion numero="6" titulo="Cubicación y lista de materiales (NCh 1156)" style={sCompact}>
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

      {/* 7. VERIFICACIÓN CONTRA EL RIDAA */}
      <Seccion numero="7" titulo="Verificación contra el RIDAA (DS N°50)" style={sCompact}>
        {chequeos.length > 0 ? (
          <>
            <Parrafo style={{ fontSize: 7, color: C.gris, marginBottom: 4 }}>
              Evaluación de cumplimiento de exigencias técnicas del Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado (DS N°50).
            </Parrafo>
            <Tabla columnas={colsVerif} filas={filasVerif} />
          </>
        ) : (
          <Aviso titulo="VERIFICACIÓN RIDAA NO EJECUTADA">
            <Parrafo style={{ color: C.negativo }}>
              La verificación contra el RIDAA no se ejecutó para este documento. Sin ella, la memoria no acredita cumplimiento de los artículos y anexos del DS N°50.
            </Parrafo>
          </Aviso>
        )}
      </Seccion>

      {/* 8. CONCLUSIONES NORMATIVAS */}
      <Seccion numero="8" titulo="Conclusiones normativas y dictamen técnico" style={sCompact}>
        <Tabla columnas={colsConcl} filas={resumenConcl} />
      </Seccion>

      {/* NOTA DE RESPONSABILIDAD PROFESIONAL Y FIRMAS */}
      <Parrafo style={{ fontSize: 6.2, color: C.gris, marginTop: 4, marginBottom: 4 }}>
        Los cálculos han sido realizados conforme a NCh 2485, RIDAA DS N°50, NCh 2702 y la normativa sanitaria chilena vigente.
        El presente documento debe ser suscrito por el Ingeniero Civil o Constructor Civil habilitado para su tramitación ante la empresa de servicios sanitarios o SEREMI de Salud.
      </Parrafo>

      <Firmas
        style={{ marginTop: 6 }}
        firmas={[
          {
            nombre: porDeclarar,
            detalle: [
              "Proyectista Sanitario Responsable",
              "Ingeniero Civil / Constructor Civil",
              "Inscripción SEREMI / Colegio Profesional",
            ],
          },
          {
            nombre: data.clientName || porDeclarar,
            detalle: [
              "Mandante / Propietario",
              "Aprobación de Proyecto Sanitario",
            ],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
