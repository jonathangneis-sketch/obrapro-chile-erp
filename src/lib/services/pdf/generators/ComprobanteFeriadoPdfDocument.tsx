/**
 * OBRAPRO CHILE — Comprobante de Feriado Legal (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer.
 *
 * Estructura del documento (Art. 67 Código del Trabajo):
 *   1. Encabezado corporativo
 *   2. Datos del trabajador y período de vacaciones
 *   3. Detalle legal (días hábiles, saldo anterior, saldo restante)
 *   4. Aprobación de RRHH + sello de firma electrónica
 */
import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const COLOR = {
  navy:    "#0F2A4A",
  emerald: "#16A34A",
  text:    "#1E293B",
  muted:   "#64748B",
  line:    "#E2E8F0",
  bg:      "#F8FAFC",
  white:   "#FFFFFF",
};

const S = StyleSheet.create({
  page: {
    flexDirection:   "column",
    backgroundColor: COLOR.white,
    padding:         40,
    fontFamily:      "Helvetica",
    fontSize:        9,
    color:           COLOR.text,
  },
  header: {
    flexDirection:   "row",
    justifyContent:  "space-between",
    alignItems:      "flex-start",
    backgroundColor: COLOR.navy,
    borderRadius:    8,
    padding:         16,
    marginBottom:    20,
  },
  headerTitle:  { color: COLOR.white, fontSize: 14, fontWeight: 700 },
  headerSub:    { color: "#B9C6D9", fontSize: 7.5, marginTop: 4 },
  headerDocNum: { color: "#B9C6D9", fontSize: 8, textAlign: "right" },
  // Tarjeta principal de datos
  dataCard: {
    backgroundColor: COLOR.bg, borderWidth: 1, borderColor: COLOR.line,
    borderRadius: 8, padding: 16, marginBottom: 14,
  },
  dataCardTitle: {
    fontSize: 8, fontWeight: 700, color: COLOR.muted,
    textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10,
  },
  dataGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dataItem: { width: "48%" },
  dataLabel: { fontSize: 7, color: COLOR.muted, marginBottom: 2 },
  dataValue: { fontSize: 9.5, fontWeight: 700, color: COLOR.text },
  // Tabla de días
  tableHeader: {
    flexDirection: "row", backgroundColor: COLOR.navy,
    borderRadius: 4, padding: 6, marginBottom: 2,
  },
  tableHeaderCell: { color: COLOR.white, fontSize: 7.5, fontWeight: 700, flex: 1 },
  tableRow: {
    flexDirection: "row", borderBottomWidth: 0.5,
    borderBottomColor: COLOR.line, paddingVertical: 5, paddingHorizontal: 2,
  },
  tableCell:      { fontSize: 9, color: COLOR.text, flex: 1 },
  tableCellRight: { fontSize: 9, color: COLOR.text, flex: 1, textAlign: "right" },
  tableBoldGreen: { fontSize: 9, color: COLOR.emerald, fontWeight: 700, flex: 1, textAlign: "right" },
  // Saldo restante
  saldoBox: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#22C55E",
    borderRadius: 6, padding: 12, marginTop: 4,
  },
  saldoLabel: { fontSize: 9, color: COLOR.emerald, fontWeight: 700 },
  saldoValue: { fontSize: 18, color: COLOR.emerald, fontWeight: 700 },
  // Marco legal
  legalBox: {
    backgroundColor: COLOR.bg, borderWidth: 1, borderColor: COLOR.line,
    borderRadius: 6, padding: 10, marginTop: 14,
  },
  legalText: { fontSize: 7.5, color: COLOR.muted, lineHeight: 1.6 },
  // Firma
  firmaRow: { flexDirection: "row", gap: 20, marginTop: 24 },
  firmaBox: { flex: 1, borderTopWidth: 1, borderTopColor: COLOR.text, paddingTop: 6, alignItems: "center" },
  firmaName: { fontSize: 9, fontWeight: 700, color: COLOR.text, marginBottom: 2 },
  firmaDetail: { fontSize: 7, color: COLOR.muted },
  // Sello
  selladoBox: {
    backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#22C55E",
    borderRadius: 6, padding: 8, marginTop: 16,
  },
  selladoText: { fontSize: 7.5, color: COLOR.emerald, fontWeight: 700 },
  selladoSub: { fontSize: 7, color: COLOR.muted },
});

export interface ComprobanteFeriadoProps {
  solicitudId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  cargoId: string;
  empresaNombre: string;
  empresaRut: string;
  aprobadoPorNombre: string;
  fechaInicio: string;
  fechaFin: string;
  diasHabiles: number;
  saldoAnterior: number;
  saldoRestante: number;
  aprobadoEn: string;
  codigoVerificacion: string;
}

export function ComprobanteFeriadoPdfDocument({
  solicitudId,
  trabajadorNombre,
  trabajadorRut,
  cargoId,
  empresaNombre,
  empresaRut,
  aprobadoPorNombre,
  fechaInicio,
  fechaFin,
  diasHabiles,
  saldoAnterior,
  saldoRestante,
  aprobadoEn,
  codigoVerificacion,
}: ComprobanteFeriadoProps) {
  return (
    <Document
      title={`Comprobante Feriado Legal — ${trabajadorNombre}`}
      author="ObraPro Chile"
      subject="Comprobante de Feriado Legal (Art. 67 CT)"
      creator="ObraPro ERP v1.0"
    >
      <Page size="LETTER" style={S.page}>
        {/* HEADER */}
        <View style={S.header}>
          <View>
            <Text style={S.headerTitle}>COMPROBANTE DE FERIADO LEGAL</Text>
            <Text style={S.headerSub}>{empresaNombre}</Text>
            <Text style={S.headerSub}>RUT {empresaRut}</Text>
          </View>
          <View>
            <Text style={S.headerDocNum}>N° {solicitudId.slice(-8).toUpperCase()}</Text>
            <Text style={S.headerDocNum}>Art. 67 Código del Trabajo</Text>
            <Text style={S.headerDocNum}>Emitido: {new Date().toLocaleDateString("es-CL")}</Text>
          </View>
        </View>

        {/* DATOS DEL TRABAJADOR */}
        <View style={S.dataCard}>
          <Text style={S.dataCardTitle}>Datos del Trabajador</Text>
          <View style={S.dataGrid}>
            <View style={S.dataItem}><Text style={S.dataLabel}>Nombre Completo</Text><Text style={S.dataValue}>{trabajadorNombre}</Text></View>
            <View style={S.dataItem}><Text style={S.dataLabel}>RUT</Text><Text style={S.dataValue}>{trabajadorRut}</Text></View>
            <View style={S.dataItem}><Text style={S.dataLabel}>Cargo</Text><Text style={S.dataValue}>{cargoId || "—"}</Text></View>
            <View style={S.dataItem}><Text style={S.dataLabel}>Empresa</Text><Text style={S.dataValue}>{empresaNombre}</Text></View>
          </View>
        </View>

        {/* DETALLE VACACIONES */}
        <View style={S.dataCard}>
          <Text style={S.dataCardTitle}>Período de Vacaciones Aprobado</Text>
          <View style={S.tableHeader}>
            <Text style={S.tableHeaderCell}>Concepto</Text>
            <Text style={[S.tableHeaderCell, { textAlign: "right" }]}>Valor</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={S.tableCell}>Fecha de Inicio</Text>
            <Text style={S.tableCellRight}>{fechaInicio}</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={S.tableCell}>Fecha de Término</Text>
            <Text style={S.tableCellRight}>{fechaFin}</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={S.tableCell}>Días Hábiles Utilizados</Text>
            <Text style={[S.tableCellRight, { fontWeight: 700 }]}>{diasHabiles} días hábiles</Text>
          </View>
          <View style={S.tableRow}>
            <Text style={S.tableCell}>Saldo Antes de Esta Solicitud</Text>
            <Text style={S.tableCellRight}>{saldoAnterior} días</Text>
          </View>
          <View style={S.saldoBox}>
            <Text style={S.saldoLabel}>SALDO RESTANTE DISPONIBLE</Text>
            <Text style={S.saldoValue}>{saldoRestante} días</Text>
          </View>
        </View>

        {/* MARCO LEGAL */}
        <View style={S.legalBox}>
          <Text style={S.legalText}>
            El presente documento acredita el goce del feriado legal establecido en el Art. 67 del Código del Trabajo de Chile. El trabajador tiene derecho a un feriado anual de 15 días hábiles (o 20 días para quienes tengan 10 o más años de servicio en la misma empresa, Art. 68 CT). El feriado debe tomarse preferentemente en un bloque continuo de al menos 10 días hábiles.{"\n\n"}
            Los días indicados corresponden a días hábiles contados de lunes a sábado, excluyendo feriados legales. Este comprobante es válido como respaldo para efectos de fiscalización de la Dirección del Trabajo (DT).
          </Text>
        </View>

        {/* FIRMAS */}
        <View style={S.firmaRow}>
          <View style={S.firmaBox}>
            <Text style={S.firmaName}>{aprobadoPorNombre}</Text>
            <Text style={S.firmaDetail}>Jefe RRHH / Administrador</Text>
            <Text style={S.firmaDetail}>{empresaNombre}</Text>
          </View>
          <View style={S.firmaBox}>
            <Text style={S.firmaName}>{trabajadorNombre}</Text>
            <Text style={S.firmaDetail}>RUT: {trabajadorRut}</Text>
            <Text style={S.firmaDetail}>Cargo: {cargoId || "—"}</Text>
          </View>
        </View>

        {/* SELLO ELECTRÓNICO */}
        <View style={S.selladoBox}>
          <Text style={S.selladoText}>✓ APROBADO ELECTRÓNICAMENTE — ObraPro ERP v1.0</Text>
          <Text style={S.selladoSub}>
            Aprobado el: {aprobadoEn}  ·  Cód. Verificación: {codigoVerificacion}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
