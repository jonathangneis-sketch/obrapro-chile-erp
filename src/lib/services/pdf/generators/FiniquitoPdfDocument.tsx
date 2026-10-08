/**
 * OBRAPRO CHILE — Finiquito de Contrato de Trabajo (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer via `renderToBuffer()` en
 * Node — nunca en el navegador. Importar únicamente desde
 * `finiquitoPdfService.ts` o un route handler con `export const runtime = "nodejs"`.
 *
 * Estructura del documento (Art. 177 CT):
 *   1. Encabezado corporativo con datos de empresa y trabajador
 *   2. Causales de término
 *   3. Detalle de haberes (indemnización, feriado proporcional, mes de aviso)
 *   4. Total a pagar
 *   5. Declaración de conformidad y advertencia legal Art. 177
 *   6. Espacios de firma + sello electrónico si ya está firmado
 */
import { CAUSAL_FINIQUITO_LABELS } from "@/lib/domain/hr/finiquitoCalculos";
import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { Finiquito } from "@/types/rrhh";

const CAUSAL_LABEL = CAUSAL_FINIQUITO_LABELS;

const COLOR = {
  navy:    "#0F2A4A",
  primary: "#2563EB",
  rose:    "#E11D48",
  text:    "#1E293B",
  muted:   "#64748B",
  line:    "#E2E8F0",
  bg:      "#F8FAFC",
  white:   "#FFFFFF",
};

const S = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: COLOR.white,
    padding: 36,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: COLOR.text,
  },
  // ── Header ──────────────────────────────────────────────────────────────────
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    backgroundColor: COLOR.navy,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  headerTitle:  { color: COLOR.white, fontSize: 14, fontWeight: 700 },
  headerSub:    { color: "#B9C6D9", fontSize: 7.5, marginTop: 4 },
  headerRight:  { alignItems: "flex-end" },
  headerDocNum: { color: "#B9C6D9", fontSize: 7.5, textAlign: "right" },
  // ── Parties grid ────────────────────────────────────────────────────────────
  partiesRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  partyBox: {
    flex: 1,
    backgroundColor: COLOR.bg,
    borderWidth: 1,
    borderColor: COLOR.line,
    borderRadius: 6,
    padding: 10,
  },
  partyTitle: {
    fontSize: 7,
    color: COLOR.muted,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  partyName:   { fontSize: 10, fontWeight: 700, color: COLOR.text, marginBottom: 2 },
  partyDetail: { fontSize: 8,  color: COLOR.muted },
  // ── Section header ──────────────────────────────────────────────────────────
  sectionHeader: {
    backgroundColor: COLOR.bg,
    borderLeftWidth: 3,
    borderLeftColor: COLOR.primary,
    borderRadius: 4,
    padding: "5 8",
    marginBottom: 8,
    marginTop: 10,
  },
  sectionTitle: { fontSize: 8, fontWeight: 700, color: COLOR.navy, textTransform: "uppercase" },
  // ── Causal box ──────────────────────────────────────────────────────────────
  causalBox: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
  },
  causalLabel: { fontSize: 8, color: COLOR.muted, marginBottom: 3 },
  causalText:  { fontSize: 9.5, color: COLOR.navy, fontWeight: 700 },
  // ── Haberes table ───────────────────────────────────────────────────────────
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLOR.line,
    paddingVertical: 5,
  },
  tableCell:     { fontSize: 9, color: COLOR.text },
  tableCellMono: { fontSize: 9, color: COLOR.text, fontFamily: "Courier" },
  // ── Total box ───────────────────────────────────────────────────────────────
  totalBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#6EE7B7",
    borderRadius: 6,
    padding: 12,
    marginTop: 10,
    marginBottom: 14,
  },
  totalLabel:  { fontSize: 10, fontWeight: 700, color: "#065F46" },
  totalAmount: { fontSize: 14, fontWeight: 700, color: "#059669", fontFamily: "Courier" },
  // ── Declaration text ────────────────────────────────────────────────────────
  bodyText: { fontSize: 8, color: COLOR.text, lineHeight: 1.6, marginBottom: 6 },
  warningBox: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FDBA74",
    borderRadius: 6,
    padding: 9,
    marginBottom: 14,
  },
  warningText: { fontSize: 7.5, color: "#9A3412", lineHeight: 1.5 },
  // ── Signatures ──────────────────────────────────────────────────────────────
  sigsRow: {
    flexDirection: "row",
    gap: 30,
    marginTop: 10,
  },
  sigBox: { flex: 1, alignItems: "center" },
  sigLine: {
    borderTopWidth: 1,
    borderTopColor: COLOR.muted,
    width: "100%",
    marginBottom: 4,
  },
  sigLabel:  { fontSize: 7.5, color: COLOR.muted },
  sigName:   { fontSize: 8, fontWeight: 700, color: COLOR.text },
  // ── Seal ────────────────────────────────────────────────────────────────────
  sealBox: {
    marginTop: 12,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#86EFAC",
    borderRadius: 6,
    padding: 8,
  },
  sealTitle:  { fontSize: 7, fontWeight: 700, color: "#15803D", marginBottom: 2 },
  sealDetail: { fontSize: 6.5, color: "#166534" },
  // ── Footer ──────────────────────────────────────────────────────────────────
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    borderTopWidth: 1,
    borderTopColor: COLOR.line,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: { fontSize: 6.5, color: COLOR.muted },
});

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

export interface FiniquitoPdfProps {
  finiquito: Finiquito;
  trabajador: { nombres: string; apellidos: string; rut: string; cargo?: string };
  empresa:    { nombre: string; rut: string; representante?: string };
  numeroDocumento: string;
}

export function FiniquitoPdfDocument({
  finiquito,
  trabajador,
  empresa,
  numeroDocumento,
}: FiniquitoPdfProps) {
  const fechaTermino = finiquito.fechaTermino?.toDate
    ? finiquito.fechaTermino.toDate().toLocaleDateString("es-CL")
    : "—";

  const emitidoHoy = new Date().toLocaleDateString("es-CL");

  const tieneIndemnizacion = (finiquito.indemnizacion || 0) > 0;
  const tieneAviso         = (finiquito.aviso || 0) > 0;

  return (
    <Document
      title={`Finiquito ${numeroDocumento}`}
      author="ObraPro ERP"
      subject="Finiquito de Contrato de Trabajo"
      keywords="finiquito contrato termino laboral"
    >
      <Page size="LETTER" style={S.page}>

        {/* ── ENCABEZADO ─────────────────────────────────────────────────── */}
        <View style={S.header}>
          <View>
            <Text style={S.headerTitle}>FINIQUITO DE CONTRATO DE TRABAJO</Text>
            <Text style={S.headerSub}>
              Código del Trabajo — Art. 159/160/161  ·  ObraPro ERP
            </Text>
          </View>
          <View style={S.headerRight}>
            <Text style={S.headerDocNum}>N° {numeroDocumento}</Text>
            <Text style={S.headerDocNum}>Emitido: {emitidoHoy}</Text>
          </View>
        </View>

        {/* ── PARTES ─────────────────────────────────────────────────────── */}
        <View style={S.partiesRow}>
          <View style={S.partyBox}>
            <Text style={S.partyTitle}>Empleador</Text>
            <Text style={S.partyName}>{empresa.nombre}</Text>
            <Text style={S.partyDetail}>RUT: {empresa.rut}</Text>
            {empresa.representante ? (
              <Text style={S.partyDetail}>Rep. Legal: {empresa.representante}</Text>
            ) : null}
          </View>
          <View style={S.partyBox}>
            <Text style={S.partyTitle}>Trabajador</Text>
            <Text style={S.partyName}>{trabajador.nombres} {trabajador.apellidos}</Text>
            <Text style={S.partyDetail}>RUT: {trabajador.rut}</Text>
            {trabajador.cargo ? (
              <Text style={S.partyDetail}>Cargo: {trabajador.cargo}</Text>
            ) : null}
          </View>
          <View style={S.partyBox}>
            <Text style={S.partyTitle}>Fecha de Término</Text>
            <Text style={S.partyName}>{fechaTermino}</Text>
          </View>
        </View>

        {/* ── CAUSAL ─────────────────────────────────────────────────────── */}
        <View style={S.sectionHeader}>
          <Text style={S.sectionTitle}>PRIMERO — Causal de Término</Text>
        </View>
        <View style={S.causalBox}>
          <Text style={S.causalLabel}>El contrato de trabajo termina por la siguiente causal:</Text>
          <Text style={S.causalText}>{CAUSAL_LABEL[finiquito.causal] ?? finiquito.causal}</Text>
        </View>

        {/* ── HABERES ────────────────────────────────────────────────────── */}
        <View style={S.sectionHeader}>
          <Text style={S.sectionTitle}>SEGUNDO — Haberes y Montos a Pagar</Text>
        </View>

        {tieneIndemnizacion ? (
          <View style={S.tableRow}>
            <Text style={S.tableCell}>
              Indemnización por años de servicio (Art. 163 CT)
            </Text>
            <Text style={S.tableCellMono}>{fmt(finiquito.indemnizacion)}</Text>
          </View>
        ) : null}

        {(finiquito.indemnizacionObraFaena || 0) > 0 ? (
          <View style={S.tableRow}>
            <Text style={S.tableCell}>
              Indemnización por término de obra o faena (Art. 163 inc. 3° CT, Ley 21.122)
            </Text>
            <Text style={S.tableCellMono}>{fmt(finiquito.indemnizacionObraFaena ?? 0)}</Text>
          </View>
        ) : null}

        {(finiquito.feriado || 0) > 0 ? (
          <View style={S.tableRow}>
            <Text style={S.tableCell}>
              Feriado proporcional y pendiente (Art. 73 CT)
            </Text>
            <Text style={S.tableCellMono}>{fmt(finiquito.feriado)}</Text>
          </View>
        ) : null}

        {tieneAviso ? (
          <View style={S.tableRow}>
            <Text style={S.tableCell}>
              Indemnización sustitutiva del aviso previo (Art. 162 inc. 4° CT)
            </Text>
            <Text style={S.tableCellMono}>{fmt(finiquito.aviso)}</Text>
          </View>
        ) : null}

        {!tieneIndemnizacion && !(finiquito.feriado) && !tieneAviso && !(finiquito.indemnizacionObraFaena) ? (
          <View style={S.tableRow}>
            <Text style={S.tableCell}>
              No corresponde pago de indemnización según causal aplicada.
            </Text>
            <Text style={S.tableCellMono}>{fmt(0)}</Text>
          </View>
        ) : null}

        {/* ── TOTAL ──────────────────────────────────────────────────────── */}
        <View style={S.totalBox}>
          <Text style={S.totalLabel}>TOTAL A PAGAR AL TRABAJADOR</Text>
          <Text style={S.totalAmount}>{fmt(finiquito.total)}</Text>
        </View>

        {/* ── DECLARACIÓN ────────────────────────────────────────────────── */}
        <View style={S.sectionHeader}>
          <Text style={S.sectionTitle}>TERCERO — Declaración de Conformidad</Text>
        </View>
        <Text style={S.bodyText}>
          El trabajador declara haber recibido a su entera satisfacción la suma señalada en el
          SEGUNDO, sin tener cargo, acción ni reclamación alguna que deducir en contra del empleador
          por ningún concepto derivado del contrato de trabajo que por este instrumento se pone término.
        </Text>
        <Text style={S.bodyText}>
          Este finiquito produce los efectos del Art. 177 del Código del Trabajo, en relación con
          las causales expresamente indicadas. Suscrito en dos ejemplares del mismo tenor y fecha.
        </Text>

        {/* ── ADVERTENCIA ART. 177 ───────────────────────────────────────── */}
        {tieneIndemnizacion ? (
          <View style={S.warningBox}>
            <Text style={S.warningText}>
              ⚠ ADVERTENCIA LEGAL (Art. 177 CT): Este finiquito otorga indemnización por años de
              servicio. Para tener plena validez liberatoria debe ser ratificado ante el Inspector
              del Trabajo, Notario Público u Oficial del Registro Civil. La firma electrónica de
              este documento acredita la conformidad con las cifras (Ley 19.799) pero no sustituye
              dicha ratificación cuando el monto de indemnización así lo exige.
            </Text>
          </View>
        ) : null}

        {/* ── FIRMAS ─────────────────────────────────────────────────────── */}
        <View style={S.sigsRow}>
          <View style={S.sigBox}>
            <View style={S.sigLine} />
            <Text style={S.sigName}>{empresa.nombre}</Text>
            <Text style={S.sigLabel}>Firma Empleador / Representante Legal</Text>
          </View>
          <View style={S.sigBox}>
            <View style={S.sigLine} />
            <Text style={S.sigName}>{trabajador.nombres} {trabajador.apellidos}</Text>
            <Text style={S.sigLabel}>Firma Trabajador · RUT {trabajador.rut}</Text>
          </View>
        </View>

        {/* ── SELLO ELECTRÓNICO (si ya fue firmado) ─────────────────────── */}
        {finiquito.firmado && finiquito.firmadaEn ? (
          <View style={S.sealBox}>
            <Text style={S.sealTitle}>✓ Firmado Electrónicamente por el Trabajador (Ley 19.799)</Text>
            <Text style={S.sealDetail}>
              Fecha: {new Date(finiquito.firmadaEn).toLocaleString("es-CL")}
              {finiquito.firmaIp ? `  ·  IP: ${finiquito.firmaIp}` : ""}
              {"  ·  Documento N°: "}{numeroDocumento}
            </Text>
          </View>
        ) : null}

        {/* ── FOOTER ─────────────────────────────────────────────────────── */}
        <View style={S.footer} fixed>
          <Text style={S.footerText}>
            ObraPro ERP · Finiquito {numeroDocumento} · Generado: {emitidoHoy}
          </Text>
          <Text style={S.footerText}>
            Documento oficial — no válido sin firma de ambas partes
          </Text>
        </View>

      </Page>
    </Document>
  );
}
