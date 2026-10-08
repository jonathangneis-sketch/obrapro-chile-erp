/**
 * OBRAPRO CHILE — Contrato de Trabajo (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer via `renderToBuffer()` en
 * Node. Importar únicamente desde `contratoPdfService.ts` o un route handler
 * con `export const runtime = "nodejs"`.
 *
 * Estructura legal (Art. 10 Código del Trabajo):
 *   1. Encabezado corporativo (empresa y trabajador)
 *   2. Tipo de contrato y obra asignada
 *   3. Funciones y cargo
 *   4. Jornada laboral (Art. 22 CT — Ley 21.561 "40 Horas")
 *   5. Remuneración (sueldo base + bonos imponibles + no imponibles)
 *   6. Forma y período de pago
 *   7. Cláusulas especiales (EPP, movilidad, confidencialidad)
 *   8. Bloque de firma: empresa + trabajador + sello electrónico si firmado
 */
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import type { ContratoTrabajo } from "@/types/rrhh";

/* ── Paleta ────────────────────────────────────────────────────────────── */
const COLOR = {
  navy:    "#0F2A4A",
  primary: "#2563EB",
  emerald: "#16A34A",
  text:    "#1E293B",
  muted:   "#64748B",
  line:    "#E2E8F0",
  bg:      "#F8FAFC",
  white:   "#FFFFFF",
};

/* ── Estilos ────────────────────────────────────────────────────────────── */
const S = StyleSheet.create({
  page: {
    flexDirection:   "column",
    backgroundColor: COLOR.white,
    padding:         36,
    fontFamily:      "Helvetica",
    fontSize:        9,
    color:           COLOR.text,
  },
  // Header
  header: {
    flexDirection:   "row",
    justifyContent:  "space-between",
    alignItems:      "flex-start",
    backgroundColor: COLOR.navy,
    borderRadius:    8,
    padding:         16,
    marginBottom:    14,
  },
  headerTitle:  { color: COLOR.white, fontSize: 13, fontWeight: 700 },
  headerSub:    { color: "#B9C6D9", fontSize: 7.5, marginTop: 4 },
  headerRight:  { alignItems: "flex-end" },
  headerDocNum: { color: "#B9C6D9", fontSize: 7.5, textAlign: "right" },
  // Partes
  partiesRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  partyBox: {
    flex: 1, backgroundColor: COLOR.bg,
    borderWidth: 1, borderColor: COLOR.line, borderRadius: 6, padding: 10,
  },
  partyTitle: {
    fontSize: 7, color: COLOR.muted, textTransform: "uppercase",
    letterSpacing: 0.8, marginBottom: 5,
  },
  partyName:   { fontSize: 10, fontWeight: 700, color: COLOR.text, marginBottom: 2 },
  partyDetail: { fontSize: 8, color: COLOR.muted, marginBottom: 1.5 },
  // Sección
  section: { marginBottom: 12 },
  sectionHeader: {
    backgroundColor: COLOR.bg, borderRadius: 5,
    paddingVertical: 5, paddingHorizontal: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 8, fontWeight: 700, color: COLOR.primary,
    textTransform: "uppercase", letterSpacing: 0.8,
  },
  sectionArt: { fontSize: 7, color: COLOR.muted, marginTop: 1 },
  // Filas de detalle
  detailRow: {
    flexDirection: "row", justifyContent: "space-between",
    borderBottomWidth: 0.5, borderBottomColor: COLOR.line,
    paddingVertical: 4, paddingHorizontal: 2,
  },
  detailLabel: { fontSize: 8, color: COLOR.muted, flex: 1 },
  detailValue: { fontSize: 8, fontWeight: 700, color: COLOR.text, flex: 2, textAlign: "right" },
  // Tabla de remuneraciones
  tableHeader: {
    flexDirection: "row", backgroundColor: COLOR.navy,
    borderRadius: 4, padding: 5, marginBottom: 2,
  },
  tableHeaderCell: { color: COLOR.white, fontSize: 7, fontWeight: 700, flex: 1 },
  tableRow: {
    flexDirection: "row", borderBottomWidth: 0.5,
    borderBottomColor: COLOR.line, paddingVertical: 3, paddingHorizontal: 2,
  },
  tableCell: { fontSize: 8, color: COLOR.text, flex: 1 },
  tableCellRight: { fontSize: 8, color: COLOR.text, flex: 1, textAlign: "right" },
  tableCellBold: { fontSize: 8, color: COLOR.text, flex: 1, fontWeight: 700 },
  // Total
  totalRow: {
    flexDirection: "row", justifyContent: "space-between",
    backgroundColor: COLOR.navy, borderRadius: 4,
    padding: 8, marginTop: 4,
  },
  totalLabel: { color: COLOR.white, fontSize: 9, fontWeight: 700 },
  totalValue: { color: "#F0F9FF", fontSize: 11, fontWeight: 700 },
  // Cláusulas
  clausulaText: {
    fontSize: 7.5, color: COLOR.text, lineHeight: 1.6,
    marginBottom: 6, paddingLeft: 4,
    borderLeftWidth: 2, borderLeftColor: COLOR.line,
  },
  // Declaración
  declaracionBox: {
    backgroundColor: COLOR.bg, borderWidth: 1, borderColor: COLOR.line,
    borderRadius: 6, padding: 12, marginTop: 10, marginBottom: 14,
  },
  declaracionText: { fontSize: 8, color: COLOR.muted, lineHeight: 1.6 },
  // Firma
  firmaRow: {
    flexDirection: "row", gap: 20, marginTop: 16,
  },
  firmaBox: {
    flex: 1, borderTopWidth: 1, borderTopColor: COLOR.text,
    paddingTop: 6, alignItems: "center",
  },
  firmaName:   { fontSize: 9, fontWeight: 700, color: COLOR.text, marginBottom: 2 },
  firmaDetail: { fontSize: 7, color: COLOR.muted },
  // Sello electrónico
  selladoBox: {
    backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#22C55E",
    borderRadius: 6, padding: 8, marginTop: 10,
    flexDirection: "row", alignItems: "center", gap: 8,
  },
  selladoText:  { fontSize: 7.5, color: COLOR.emerald, fontWeight: 700 },
  selladoSub:   { fontSize: 7, color: COLOR.muted },
  // Número de página
  pageNumber: {
    position: "absolute", bottom: 20, right: 36,
    fontSize: 7, color: COLOR.muted,
  },
});

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const fmt = (n?: number) =>
  n != null
    ? n.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 })
    : "—";

const fmtFecha = (val?: unknown): string => {
  if (!val) return "No definida";
  if (typeof val === "string") {
    // "YYYY-MM-DD" → "DD-MM-YYYY" sin pasar por Date (evita el corrimiento de zona horaria).
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(val);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : val;
  }
  const ts = val as { toDate?: () => Date };
  if (typeof ts.toDate === "function") return ts.toDate().toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
  if (val instanceof Date) return val.toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
  return String(val);
};

const TIPO_LABEL: Record<string, string> = {
  indefinido:   "Indefinido",
  plazo_fijo:   "Plazo fijo (Art. 159 N°4 CT)",
  por_faena:    "Por obra o faena (Arts. 10 bis y 159 N°5 CT)",
  subcontrato:  "Régimen de subcontratación (Art. 183-A CT)",
};

const DISTRIBUCION_LABEL: Record<string, string> = {
  lunes_a_viernes: "5 días, de lunes a viernes",
  lunes_a_sabado:  "6 días, de lunes a sábado",
  turnos:          "Sistema de turnos (Art. 38 CT)",
};

const PERIODO_PAGO_LABEL: Record<string, string> = {
  mensual:   "Mensual",
  quincenal: "Quincenal",
  semanal:   "Semanal",
};

/* ── Interfaz de Props ───────────────────────────────────────────────────── */
export interface ContratoPdfProps {
  contrato: ContratoTrabajo;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    direccion?: string;
    comuna?: string;
    nacionalidad?: string;
    estadoCivil?: string;
    fechaNacimiento?: unknown;
    afp?: string;
    prevision?: string;
    correo?: string;
  };
  empresa: {
    nombre: string;
    rut: string;
    representante?: string;
    rutRepresentante?: string;
    direccion?: string;
    comuna?: string;
    giro?: string;
  };
  /** Código de verificación SHA-256 del contenido del documento. */
  codigoVerificacion: string;
  /** URL del portal de verificación. */
  verificationUrl: string;
  /** Número de documento (ej. "2026-08-ABCDEF"). */
  numeroDocumento: string;
}

/* ── Componente principal ─────────────────────────────────────────────────── */
export function ContratoPdfDocument({
  contrato,
  trabajador,
  empresa,
  codigoVerificacion,
  verificationUrl,
  numeroDocumento,
}: ContratoPdfProps) {
  const firmado     = Boolean(contrato.firmadaEn || contrato.firmado);
  const tipoLabel   = TIPO_LABEL[contrato.tipoContrato ?? "indefinido"] ?? contrato.tipoContrato;
  const sueldoTotal =
    (contrato.sueldoBase ?? 0) +
    (contrato.bonoColacion ?? 0) +
    (contrato.bonoMovilizacion ?? 0) +
    (contrato.viaticos ?? 0);

  const jornadaExenta = contrato.jornadaTipo === "exenta";
  const distribucion =
    (contrato.distribucionJornada && DISTRIBUCION_LABEL[contrato.distribucionJornada]) ||
    (contrato.distribucionDias ? `${contrato.distribucionDias} días a la semana` : undefined);
  const lugarTrabajo = contrato.lugarTrabajo || contrato.proyectoNombre;

  // Cláusulas adicionales
  const clausulasArr = (contrato.clausulas ?? "")
    .split("\n")
    .map((c) => c.trim())
    .filter(Boolean);

  return (
    <Document
      title={`Contrato de Trabajo — ${trabajador.nombres} ${trabajador.apellidos}`}
      author="ObraPro Chile"
      subject="Contrato de Trabajo (Art. 10 CT)"
      creator="ObraPro ERP v1.0"
    >
      <Page size="LETTER" style={S.page}>

        {/* ── HEADER ─────────────────────────────────────────────────────── */}
        <View style={S.header}>
          <View>
            <Text style={S.headerTitle}>CONTRATO DE TRABAJO</Text>
            <Text style={S.headerSub}>{empresa.nombre}</Text>
            <Text style={S.headerSub}>RUT {empresa.rut}</Text>
          </View>
          <View style={S.headerRight}>
            <Text style={S.headerDocNum}>N° {numeroDocumento}</Text>
            <Text style={S.headerDocNum}>Art. 10 Código del Trabajo</Text>
            <Text style={S.headerDocNum}>Generado: {new Date().toLocaleDateString("es-CL")}</Text>
          </View>
        </View>

        {/* ── LUGAR Y FECHA (Art. 10 N°1) ─────────────────────────────────── */}
        <Text style={[S.declaracionText, { marginBottom: 10 }]}>
          En {contrato.lugarCelebracion || empresa.comuna || "________________"}, a {contrato.fechaCelebracion ? fmtFecha(contrato.fechaCelebracion) : "____ de ____________ de ______"}, entre las partes que se individualizan a continuación se celebra el siguiente contrato de trabajo.
        </Text>

        {/* ── PARTES ─────────────────────────────────────────────────────── */}
        <View style={S.partiesRow}>
          {/* Empleador */}
          <View style={S.partyBox}>
            <Text style={S.partyTitle}>Empleador</Text>
            <Text style={S.partyName}>{empresa.nombre}</Text>
            <Text style={S.partyDetail}>RUT: {empresa.rut}</Text>
            {empresa.giro && <Text style={S.partyDetail}>Giro: {empresa.giro}</Text>}
            {empresa.direccion && <Text style={S.partyDetail}>Domicilio: {empresa.direccion}{empresa.comuna ? `, ${empresa.comuna}` : ""}</Text>}
            {empresa.representante && (
              <Text style={S.partyDetail}>
                Representado por: {empresa.representante}{empresa.rutRepresentante ? `, RUT ${empresa.rutRepresentante}` : ""}
              </Text>
            )}
          </View>
          {/* Trabajador */}
          <View style={S.partyBox}>
            <Text style={S.partyTitle}>Trabajador</Text>
            <Text style={S.partyName}>{trabajador.nombres} {trabajador.apellidos}</Text>
            <Text style={S.partyDetail}>RUT: {trabajador.rut}</Text>
            <Text style={S.partyDetail}>Nacionalidad: {trabajador.nacionalidad || "________________"}</Text>
            <Text style={S.partyDetail}>Fecha de nacimiento: {trabajador.fechaNacimiento ? fmtFecha(trabajador.fechaNacimiento) : "____________"}</Text>
            {trabajador.estadoCivil   && <Text style={S.partyDetail}>Estado Civil: {trabajador.estadoCivil}</Text>}
            {(trabajador.direccion || trabajador.comuna) && (
              <Text style={S.partyDetail}>Domicilio: {trabajador.direccion}{trabajador.comuna ? `, ${trabajador.comuna}` : ""}</Text>
            )}
            {trabajador.afp      && <Text style={S.partyDetail}>AFP: {trabajador.afp}</Text>}
            {trabajador.prevision && <Text style={S.partyDetail}>Salud: {trabajador.prevision}</Text>}
          </View>
        </View>

        {/* ── 1. TIPO DE CONTRATO Y LUGAR ────────────────────────────────── */}
        <View style={S.section}>
          <View style={S.sectionHeader}>
            <Text style={S.sectionTitle}>1. Antecedentes del Contrato</Text>
            <Text style={S.sectionArt}>Art. 10 N°1, N°2 Código del Trabajo</Text>
          </View>
          <View style={S.detailRow}><Text style={S.detailLabel}>Tipo de Contrato</Text><Text style={S.detailValue}>{tipoLabel}</Text></View>
          {contrato.proyectoNombre && <View style={S.detailRow}><Text style={S.detailLabel}>Centro de Costo / Obra</Text><Text style={S.detailValue}>{contrato.proyectoNombre}</Text></View>}
          <View style={S.detailRow}><Text style={S.detailLabel}>Lugar de Trabajo</Text><Text style={S.detailValue}>{lugarTrabajo || "No pactado"}</Text></View>
          <View style={S.detailRow}><Text style={S.detailLabel}>Fecha de Inicio</Text><Text style={S.detailValue}>{fmtFecha(contrato.fechaInicio)}</Text></View>
          <View style={S.detailRow}>
            <Text style={S.detailLabel}>Plazo del Contrato (Art. 10 N°6)</Text>
            <Text style={S.detailValue}>
              {contrato.tipoContrato === "indefinido"
                ? "Indefinido"
                : contrato.fechaTermino
                  ? `Hasta el ${fmtFecha(contrato.fechaTermino)}${contrato.tipoContrato === "por_faena" ? " o la conclusión de la obra o faena, lo que ocurra primero" : ""}`
                  : contrato.tipoContrato === "por_faena"
                    ? "Hasta la conclusión de la obra o faena"
                    : "No pactado"}
            </Text>
          </View>
        </View>

        {/* ── 2. CARGO Y FUNCIONES ────────────────────────────────────────── */}
        <View style={S.section}>
          <View style={S.sectionHeader}>
            <Text style={S.sectionTitle}>2. Cargo y Funciones</Text>
            <Text style={S.sectionArt}>Art. 10 N°3 Código del Trabajo</Text>
          </View>
          <View style={S.detailRow}><Text style={S.detailLabel}>Cargo</Text><Text style={S.detailValue}>{contrato.cargo || trabajador.cargo || "No pactado"}</Text></View>
          <View style={S.detailRow}><Text style={S.detailLabel}>Naturaleza de los Servicios</Text><Text style={S.detailValue}>{contrato.funciones || "No pactada"}</Text></View>
        </View>

        {/* ── 3. JORNADA LABORAL ──────────────────────────────────────────── */}
        <View style={S.section}>
          <View style={S.sectionHeader}>
            <Text style={S.sectionTitle}>3. Jornada de Trabajo</Text>
            <Text style={S.sectionArt}>Art. 10 N°5, 22, 28 y 34 CT — Ley 21.561</Text>
          </View>
          {jornadaExenta ? (
            <View style={S.detailRow}>
              <Text style={S.detailLabel}>Jornada</Text>
              <Text style={S.detailValue}>Excluida de la limitación de jornada (Art. 22 inc. 2° CT)</Text>
            </View>
          ) : (
            <>
              <View style={S.detailRow}>
                <Text style={S.detailLabel}>Horas Semanales</Text>
                <Text style={S.detailValue}>
                  {contrato.jornadaHorasSemanales
                    ? `${contrato.jornadaHorasSemanales} horas semanales${contrato.jornadaTipo === "parcial" ? " (jornada parcial, Art. 40 bis CT)" : ""}`
                    : "No pactado"}
                </Text>
              </View>
              <View style={S.detailRow}>
                <Text style={S.detailLabel}>Distribución</Text>
                <Text style={S.detailValue}>{distribucion || "No pactada"}</Text>
              </View>
              <View style={S.detailRow}>
                <Text style={S.detailLabel}>Horario</Text>
                <Text style={S.detailValue}>{contrato.horario || "No pactado"}</Text>
              </View>
              <View style={S.detailRow}>
                <Text style={S.detailLabel}>Tiempo de Colación</Text>
                <Text style={S.detailValue}>
                  {contrato.colacionMinutos ? `${contrato.colacionMinutos} minutos, no imputables a la jornada` : "No pactado"}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* ── 4. REMUNERACIONES ───────────────────────────────────────────── */}
        <View style={S.section}>
          <View style={S.sectionHeader}>
            <Text style={S.sectionTitle}>4. Remuneraciones</Text>
            <Text style={S.sectionArt}>Art. 10 N°4 CT — Art. 41 CT (Concepto de remuneración)</Text>
          </View>
          <View style={S.tableHeader}>
            <Text style={S.tableHeaderCell}>Concepto</Text>
            <Text style={[S.tableHeaderCell, { textAlign: "center" }]}>Tipo</Text>
            <Text style={[S.tableHeaderCell, { textAlign: "right" }]}>Monto Mensual</Text>
          </View>
          {/* Sueldo base */}
          <View style={S.tableRow}>
            <Text style={S.tableCell}>Sueldo Base</Text>
            <Text style={[S.tableCell, { textAlign: "center" }]}>Imponible</Text>
            <Text style={[S.tableCellRight, { fontWeight: 700 }]}>{fmt(contrato.sueldoBase)}</Text>
          </View>
          {contrato.bonoColacion != null && contrato.bonoColacion > 0 && (
            <View style={S.tableRow}>
              <Text style={S.tableCell}>Bono de Colación</Text>
              <Text style={[S.tableCell, { textAlign: "center" }]}>No Imponible</Text>
              <Text style={S.tableCellRight}>{fmt(contrato.bonoColacion)}</Text>
            </View>
          )}
          {contrato.bonoMovilizacion != null && contrato.bonoMovilizacion > 0 && (
            <View style={S.tableRow}>
              <Text style={S.tableCell}>Bono de Movilización</Text>
              <Text style={[S.tableCell, { textAlign: "center" }]}>No Imponible</Text>
              <Text style={S.tableCellRight}>{fmt(contrato.bonoMovilizacion)}</Text>
            </View>
          )}
          {contrato.viaticos != null && contrato.viaticos > 0 && (
            <View style={S.tableRow}>
              <Text style={S.tableCell}>Viáticos</Text>
              <Text style={[S.tableCell, { textAlign: "center" }]}>No Imponible</Text>
              <Text style={S.tableCellRight}>{fmt(contrato.viaticos)}</Text>
            </View>
          )}
          <View style={S.totalRow}>
            <Text style={S.totalLabel}>TOTAL REMUNERACIÓN MENSUAL</Text>
            <Text style={S.totalValue}>{fmt(sueldoTotal)}</Text>
          </View>
          <View style={[S.detailRow, { marginTop: 6 }]}>
            <Text style={S.detailLabel}>Forma de Pago</Text>
            <Text style={S.detailValue}>{contrato.formaPago || "No pactada"}</Text>
          </View>
          <View style={S.detailRow}>
            <Text style={S.detailLabel}>Período de Pago</Text>
            <Text style={S.detailValue}>{contrato.periodoPago ? PERIODO_PAGO_LABEL[contrato.periodoPago] : "No pactado"}</Text>
          </View>
          <View style={S.detailRow}>
            <Text style={S.detailLabel}>Gratificación</Text>
            <Text style={S.detailValue}>Art. 50 CT: 25% de lo devengado, con tope anual de 4,75 ingresos mínimos, anticipada mensualmente</Text>
          </View>
          {contrato.codigoPrevired && (
            <View style={S.detailRow}>
              <Text style={S.detailLabel}>Código Previred</Text>
              <Text style={S.detailValue}>{contrato.codigoPrevired}</Text>
            </View>
          )}
        </View>

        {/* ── 5. CLÁUSULAS ESPECIALES ─────────────────────────────────────── */}
        {clausulasArr.length > 0 && (
          <View style={S.section}>
            <View style={S.sectionHeader}>
              <Text style={S.sectionTitle}>5. Cláusulas Especiales</Text>
            </View>
            {clausulasArr.map((c, i) => (
              <Text key={i} style={S.clausulaText}>{c}</Text>
            ))}
          </View>
        )}

        {/* ── DECLARACIÓN LEGAL ───────────────────────────────────────────── */}
        <View style={S.declaracionBox}>
          <Text style={S.declaracionText}>
            Las partes declaran haber leído y entendido el contenido de este contrato y aceptan todas sus estipulaciones. Se suscriben {clausulasArr.length > 0 ? "con las cláusulas especiales indicadas, " : ""}en conformidad con las disposiciones del Código del Trabajo de Chile.
            {"\n\n"}
            El trabajador declara haber recibido una copia íntegra de este instrumento (Art. 9 CT) y del Reglamento Interno de Orden, Higiene y Seguridad (Art. 156 CT), y haber sido informado de los riesgos laborales de su puesto, las medidas preventivas y el uso obligatorio de los elementos de protección personal (Ley 16.744 y D.S. 44/2024).
          </Text>
        </View>

        {/* ── FIRMAS ──────────────────────────────────────────────────────── */}
        <View style={S.firmaRow}>
          <View style={S.firmaBox}>
            <Text style={S.firmaName}>EMPLEADOR</Text>
            <Text style={S.firmaDetail}>{empresa.representante ?? "Representante Legal"}</Text>
            <Text style={S.firmaDetail}>RUT: {empresa.rutRepresentante ?? "____________"}</Text>
            <Text style={S.firmaDetail}>p.p. {empresa.nombre} · RUT {empresa.rut}</Text>
          </View>
          <View style={S.firmaBox}>
            <Text style={S.firmaName}>{trabajador.nombres} {trabajador.apellidos}</Text>
            <Text style={S.firmaDetail}>RUT: {trabajador.rut}</Text>
            <Text style={S.firmaDetail}>Cargo: {contrato.cargo ?? trabajador.cargo ?? "—"}</Text>
          </View>
        </View>

        {/* ── SELLO ELECTRÓNICO (si está firmado) ─────────────────────────── */}
        {firmado && (
          <View style={S.selladoBox}>
            <View>
              <Text style={S.selladoText}>✓ FIRMADO ELECTRÓNICAMENTE — ObraPro ERP v1.0</Text>
              <Text style={S.selladoSub}>
                Fecha: {fmtFecha(contrato.firmadaEn)}  ·  Cód. Verificación: {codigoVerificacion}
              </Text>
              <Text style={S.selladoSub}>Verificar en: {verificationUrl}</Text>
            </View>
          </View>
        )}

        {!firmado && (
          <View style={[S.selladoBox, { backgroundColor: "#FFFBEB", borderColor: "#F59E0B" }]}>
            <Text style={[S.selladoText, { color: "#B45309" }]}>
              PENDIENTE DE FIRMA ELECTRÓNICA DEL TRABAJADOR
            </Text>
          </View>
        )}

        <Text style={S.pageNumber} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} fixed />
      </Page>
    </Document>
  );
}
