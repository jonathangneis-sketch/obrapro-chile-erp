/**
 * OBRAPRO CHILE — Liquidación de Sueldo (PDF)
 *
 * Documento presentacional puro con @react-pdf/renderer — YA es dependencia
 * del proyecto (ver package.json) y ya se usa server/client-side en
 * PropuestaPDF.tsx. Sin "use client": este componente se renderiza en el
 * servidor con renderToBuffer() (ver ../liquidacionPdfService.ts) para poder
 * adjuntarlo a un correo — @react-pdf/renderer soporta Node sin navegador.
 *
 * ── Sobre el sello de verificación ──────────────────────────────────────────
 * NO dice "Documento Verificado SII". Según la auditoría de integraciones del
 * ERP (docs/audit/12_INTEGRATION_MAP.md), la conexión con el SII es un mock —
 * no existe facturación electrónica en vivo. Estampar un sello que insinúe
 * validación del SII en un documento real sería el mismo error que ya se
 * corrigió en pdfService.ts ("Nunca imprimir un hash inventado" / sello de
 * "normativa vigente" que no verificaba nada). El sello aquí es honesto:
 * "Firmado electrónicamente por ObraPro ERP" + un QR que apunta a la propia
 * página de verificación de hash del sistema (/portal/verificar/[id]),
 * nunca a nada que sugiera una validación gubernamental que no existe.
 */
import React from "react";
import { Document, Page, Text, View, StyleSheet, Svg, Path, Polyline, Rect } from "@react-pdf/renderer";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { resolverItemsNoImponibles, resolverItemsDescuentos } from "@/lib/domain/hr/itemsLiquidacion";
import { matrizARectangulos } from "@/lib/utils/qrMatrix";

const COLOR = {
  navy: "#0F2A4A",
  primary: "#2563EB",
  emerald: "#16A34A",
  emeraldBg: "#F0FDF4",
  emeraldBorder: "#22C55E",
  textDark: "#1E293B",
  textMuted: "#64748B",
  line: "#E2E8F0",
  panelBg: "#F8FAFC",
};

const styles = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: "#FFFFFF",
    padding: 32,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: COLOR.textDark,
  },
  headerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    backgroundColor: COLOR.navy,
    borderRadius: 10,
    padding: 16,
    marginBottom: 14,
  },
  headerTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: 700 },
  headerSub: { color: "#B9C6D9", fontSize: 8, marginTop: 3 },
  headerDocNum: { color: "#B9C6D9", fontSize: 8, textAlign: "right" },
  row: { flexDirection: "row", gap: 12 },
  col: { flexDirection: "column" },
  panel: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLOR.line,
    borderRadius: 10,
    padding: 12,
  },
  label: {
    fontSize: 7,
    color: COLOR.textMuted,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  value: { fontSize: 9.5, fontWeight: 700, color: COLOR.textDark, marginBottom: 6 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLOR.panelBg,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  sectionHeaderText: { fontSize: 8.5, fontWeight: 700, color: COLOR.navy, textTransform: "uppercase" },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3.5,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: COLOR.line,
  },
  tableRowLabel: { fontSize: 8.5, color: COLOR.textDark },
  tableRowValue: { fontSize: 8.5, color: COLOR.textDark, fontWeight: 700 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: COLOR.panelBg,
    borderRadius: 4,
    marginTop: 2,
  },
  totalLabel: { fontSize: 8.5, fontWeight: 700, color: COLOR.navy },
  totalValue: { fontSize: 8.5, fontWeight: 700, color: COLOR.navy },
  sidePanel: {
    backgroundColor: COLOR.navy,
    borderRadius: 10,
    padding: 14,
  },
  sidePanelLabel: { fontSize: 7.5, color: "#B9C6D9", textTransform: "uppercase", marginBottom: 4 },
  sidePanelValue: { fontSize: 20, color: "#FFFFFF", fontWeight: 700 },
  sidePanelHint: { fontSize: 7, color: "#8FA3BE", marginTop: 4, lineHeight: 1.4 },
  legendRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 5 },
  legendText: { fontSize: 7.5, color: COLOR.textDark, flexGrow: 1 },
  legendValue: { fontSize: 7.5, color: COLOR.textDark, fontWeight: 700 },
  footerSeal: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: COLOR.line,
    paddingTop: 10,
  },
  sealText: { fontSize: 6.5, color: COLOR.textMuted, lineHeight: 1.5, maxWidth: 330 },
  sealHash: { fontSize: 6, color: COLOR.textMuted, fontFamily: "Courier", marginTop: 2 },
  signatureBox: {
    marginTop: 16,
    borderTopWidth: 0.5,
    borderTopColor: COLOR.line,
    paddingTop: 6,
    alignItems: "center",
  },
});

/** Convierte un ángulo polar (grados, 0 = arriba) a coordenadas cartesianas. */
function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** Path SVG de un segmento de dona (arco entre dos ángulos, con radio interno). */
function donutSegmentPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
): string {
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p3 = polarToCartesian(cx, cy, rInner, startDeg);
  const p4 = polarToCartesian(cx, cy, rInner, endDeg);
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${p4.x} ${p4.y}`,
    "Z",
  ].join(" ");
}

interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

function ResumenDonut({ datos, size = 92 }: { datos: DonutDatum[]; size?: number }) {
  const total = datos.reduce((s, d) => s + Math.max(d.value, 0), 0) || 1;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size / 2;
  const rInner = size / 2 - 15;
  const segments = datos
    .filter((d) => d.value > 0)
    .reduce<{ cursor: number; items: (DonutDatum & { d: string })[] }>(
      (acc, d) => {
        const sweep = (d.value / total) * 360;
        const startDeg = acc.cursor;
        const endDeg = acc.cursor + sweep;
        acc.items.push({ ...d, d: donutSegmentPath(cx, cy, rOuter, rInner, startDeg, endDeg) });
        return { cursor: endDeg, items: acc.items };
      },
      { cursor: 0, items: [] },
    ).items;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {segments.map((s, i) => (
        <Path key={i} d={s.d} fill={s.color} />
      ))}
    </Svg>
  );
}

/** Mini gráfico de línea (histórico), replicando el sparkline del mockup. */
function Sparkline({ valores, width = 220, height = 46 }: { valores: number[]; width?: number; height?: number }) {
  if (valores.length < 2) return null;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const range = max - min || 1;
  const stepX = width / (valores.length - 1);
  const points = valores
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / range) * (height - 8) - 4;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <Svg width={width} height={height}>
      <Polyline points={points} stroke={COLOR.emerald} strokeWidth={2} fill="none" />
    </Svg>
  );
}

/**
 * Dibuja el QR como rectángulos SVG, con su zona de silencio.
 *
 * Los 4 módulos de margen claro NO son decoración: la norma los exige y sin
 * ellos muchos lectores no encuentran el código, sobre todo cuando el QR queda
 * pegado a un borde o a otro elemento del documento.
 */
function CodigoQR({
  matriz,
  lado,
  margen = 4,
  color = COLOR.navy,
}: {
  matriz: readonly (readonly boolean[])[];
  lado: number;
  margen?: number;
  color?: string;
}) {
  const modulos = matriz.length;
  const total = modulos + margen * 2;
  const rects = matrizARectangulos(matriz);

  return (
    <Svg width={lado} height={lado} viewBox={`0 0 ${total} ${total}`}>
      <Rect x={0} y={0} width={total} height={total} fill="#FFFFFF" />
      {rects.map((r, i) => (
        <Rect
          key={i}
          x={r.x + margen}
          y={r.y + margen}
          width={r.ancho}
          height={1}
          fill={color}
        />
      ))}
    </Svg>
  );
}

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(
    Math.round(n),
  );

export interface LiquidacionPdfProps {
  liquidacion: LiquidacionSueldo;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    proyectoNombre?: string;
  };
  empresa: {
    nombre: string;
    rut: string;
  };
  /**
   * Matriz de módulos del QR (`true` = módulo oscuro), generada por
   * `@/lib/utils/qrMatrix`. Se recibe la matriz y no una imagen porque el
   * código se dibuja como vectores: nítido a cualquier zoom y a cualquier
   * resolución de impresora, que es de lo que depende que una cámara lo lea
   * desde el papel. Un PNG incrustado se pixela al ampliar y pesa más.
   */
  qrMatriz?: readonly (readonly boolean[])[];
  verificationUrl: string;
  /**
   * Código de verificación legible derivado del SHA-256 del PAYLOAD CANÓNICO de
   * la liquidación (ver domain/hr/liquidacionVerificacion.ts) — NO del hash del
   * archivo PDF. Un archivo no puede contener su propio hash: escribirlo cambia
   * los bytes y el hash deja de calzar. El hash del archivo se guarda aparte
   * (Firestore + metadata de Storage) y se muestra en el portal.
   */
  codigoVerificacion: string;
  /** Histórico de líquido a pagar de los últimos meses (opcional, más antiguo primero). */
  historico?: { periodo: string; monto: number }[];
  numeroDocumento: string;
}

export function LiquidacionPdfDocument({
  liquidacion: liq,
  trabajador,
  empresa,
  qrMatriz,
  verificationUrl,
  codigoVerificacion,
  historico = [],
  numeroDocumento,
}: LiquidacionPdfProps) {
  const totalHaberesImponibles = liq.totalImponible;
  const totalHaberesNoImponibles = liq.totalNoImponible;
  const totalDescuentos = liq.totalDescuentos;

  // Ítems configurables — items propios si la liquidación se emitió con el
  // esquema nuevo (ago-2026), o reconstruidos desde los campos fijos si es
  // una liquidación anterior. Ver `itemsLiquidacion.ts`.
  const itemsImponiblesAdicionales = liq.itemsHaberesImponibles ?? [];
  const itemsNoImponibles = resolverItemsNoImponibles(liq);
  const itemsDescuentos = resolverItemsDescuentos(liq);

  const donutDatos: DonutDatum[] = [
    { label: "Haberes Imponibles", value: totalHaberesImponibles, color: COLOR.emerald },
    { label: "Haberes No Imponibles", value: totalHaberesNoImponibles, color: COLOR.primary },
    { label: "Descuentos", value: totalDescuentos, color: COLOR.navy },
  ];

  return (
    <Document
      title={`Liquidación de Sueldo ${liq.periodo} - ${trabajador.nombres} ${trabajador.apellidos}`}
      author="ObraPro ERP"
    >
      <Page size="LETTER" style={styles.page}>
        {/* ── Encabezado ── */}
        <View style={styles.headerBar}>
          <View>
            <Text style={styles.headerTitle}>LIQUIDACIÓN DE SUELDO</Text>
            <Text style={styles.headerSub}>{empresa.nombre} · RUT {empresa.rut}</Text>
          </View>
          <View>
            <Text style={styles.headerDocNum}>N° {numeroDocumento}</Text>
            <Text style={styles.headerDocNum}>Periodo: {liq.periodo}</Text>
          </View>
        </View>

        <View style={{ ...styles.row, marginBottom: 12 }}>
          {/* ── Columna izquierda: datos + tablas ── */}
          <View style={{ flexGrow: 1, flexBasis: "62%" }}>
            <View style={{ ...styles.panel, marginBottom: 10 }}>
              <Text style={{ ...styles.value, fontSize: 12, marginBottom: 8 }}>
                {trabajador.nombres} {trabajador.apellidos}
              </Text>
              <View style={styles.row}>
                <View style={{ flexGrow: 1 }}>
                  <Text style={styles.label}>RUT</Text>
                  <Text style={styles.value}>{trabajador.rut}</Text>
                </View>
                <View style={{ flexGrow: 1 }}>
                  <Text style={styles.label}>Cargo</Text>
                  <Text style={styles.value}>{trabajador.cargo || "—"}</Text>
                </View>
                <View style={{ flexGrow: 1 }}>
                  <Text style={styles.label}>Proyecto</Text>
                  <Text style={styles.value}>{trabajador.proyectoNombre || "—"}</Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>Haberes</Text>
            </View>
            <View style={{ marginBottom: 8 }}>
              <View style={styles.tableRow}>
                <Text style={styles.tableRowLabel}>Sueldo Base</Text>
                <Text style={styles.tableRowValue}>{fmt(liq.sueldoBase)}</Text>
              </View>
              {liq.horasExtrasMonto > 0 && (
                <View style={styles.tableRow}>
                  <Text style={styles.tableRowLabel}>Horas Extras</Text>
                  <Text style={styles.tableRowValue}>{fmt(liq.horasExtrasMonto)}</Text>
                </View>
              )}
              {liq.gratificacionLegal > 0 && (
                <View style={styles.tableRow}>
                  <Text style={styles.tableRowLabel}>Gratificación Legal (Art. 50)</Text>
                  <Text style={styles.tableRowValue}>{fmt(liq.gratificacionLegal)}</Text>
                </View>
              )}
              {itemsImponiblesAdicionales.map((item) => (
                <View style={styles.tableRow} key={item.id}>
                  <Text style={styles.tableRowLabel}>{item.concepto}</Text>
                  <Text style={styles.tableRowValue}>{fmt(item.monto)}</Text>
                </View>
              ))}
              {itemsNoImponibles.map((item) => (
                <View style={styles.tableRow} key={item.id}>
                  <Text style={styles.tableRowLabel}>{item.concepto}</Text>
                  <Text style={styles.tableRowValue}>{fmt(item.monto)}</Text>
                </View>
              ))}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>TOTAL HABERES</Text>
                <Text style={styles.totalValue}>{fmt(liq.totalHaberes)}</Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>Descuentos</Text>
            </View>
            <View>
              <View style={styles.tableRow}>
                <Text style={styles.tableRowLabel}>
                  Cotización Previsional ({liq.descuentoAFP.institucion || "AFP"} — {liq.descuentoAFP.porcentaje.toFixed(2)}%)
                </Text>
                <Text style={styles.tableRowValue}>-{fmt(liq.descuentoAFP.monto)}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableRowLabel}>
                  Cotización de Salud ({liq.descuentoSalud.institucion || "Fonasa"} — {liq.descuentoSalud.porcentaje.toFixed(1)}%)
                </Text>
                <Text style={styles.tableRowValue}>-{fmt(liq.descuentoSalud.monto)}</Text>
              </View>
              {liq.descuentoSeguroCesantia > 0 && (
                <View style={styles.tableRow}>
                  <Text style={styles.tableRowLabel}>Seguro de Cesantía</Text>
                  <Text style={styles.tableRowValue}>-{fmt(liq.descuentoSeguroCesantia)}</Text>
                </View>
              )}
              {(liq.impuestoUnico ?? 0) > 0 && (
                <View style={styles.tableRow}>
                  <Text style={styles.tableRowLabel}>Impuesto Único (2da Categoría)</Text>
                  <Text style={styles.tableRowValue}>-{fmt(liq.impuestoUnico ?? 0)}</Text>
                </View>
              )}
              {itemsDescuentos.map((item) => (
                <View style={styles.tableRow} key={item.id}>
                  <Text style={styles.tableRowLabel}>{item.concepto}</Text>
                  <Text style={styles.tableRowValue}>-{fmt(item.monto)}</Text>
                </View>
              ))}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>TOTAL DESCUENTOS</Text>
                <Text style={styles.totalValue}>-{fmt(liq.totalDescuentos)}</Text>
              </View>
            </View>

            {historico.length >= 2 && (
              <View style={{ marginTop: 12 }}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionHeaderText}>Histórico Líquido a Pagar</Text>
                </View>
                <View style={{ paddingHorizontal: 8, paddingTop: 4 }}>
                  <Sparkline valores={historico.map((h) => h.monto)} />
                </View>
              </View>
            )}
          </View>

          {/* ── Columna derecha: total + resumen + adicional ── */}
          <View style={{ flexGrow: 1, flexBasis: "38%" }}>
            <View style={{ ...styles.sidePanel, marginBottom: 10 }}>
              <Text style={styles.sidePanelLabel}>Total Líquido a Pagar</Text>
              <Text style={styles.sidePanelValue}>{fmt(liq.alcanceLiquido)}</Text>
              <Text style={styles.sidePanelHint}>
                Corresponde al periodo {liq.periodo}, tras haberes y descuentos legales.
              </Text>
            </View>

            <View style={{ ...styles.panel, marginBottom: 10, alignItems: "center" }}>
              <ResumenDonut datos={donutDatos} />
              <View style={{ width: "100%", marginTop: 10 }}>
                {donutDatos.map((d) => (
                  <View style={styles.legendRow} key={d.label}>
                    <View style={{ ...styles.legendDot, backgroundColor: d.color }} />
                    <Text style={styles.legendText}>{d.label}</Text>
                    <Text style={styles.legendValue}>{fmt(d.value)}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={{ ...styles.sectionHeaderText, marginBottom: 8 }}>Información Adicional</Text>
              <View style={{ ...styles.tableRow, borderBottomWidth: 0 }}>
                <Text style={styles.tableRowLabel}>Tipo de Contrato</Text>
                <Text style={styles.tableRowValue}>{liq.tipoContrato}</Text>
              </View>
              <View style={{ ...styles.tableRow, borderBottomWidth: 0 }}>
                <Text style={styles.tableRowLabel}>Estado</Text>
                <Text style={styles.tableRowValue}>{liq.estado.toUpperCase()}</Text>
              </View>
              {liq.firmadaEn && (
                <View style={{ ...styles.tableRow, borderBottomWidth: 0 }}>
                  <Text style={styles.tableRowLabel}>Firmada el</Text>
                  <Text style={styles.tableRowValue}>{new Date(liq.firmadaEn).toLocaleDateString("es-CL")}</Text>
                </View>
              )}
            </View>

            {liq.costoEmpleador && (
              <View style={{ ...styles.panel, marginTop: 10 }}>
                <Text style={{ ...styles.sectionHeaderText, marginBottom: 8 }}>Costo Empleador (uso interno)</Text>
                <View style={{ ...styles.tableRow, borderBottomWidth: 0 }}>
                  <Text style={styles.tableRowLabel}>SIS + Mutual + AFC{liq.afiliadaCCAF ? " + CCAF" : ""}</Text>
                  <Text style={styles.tableRowValue}>{fmt(liq.costoEmpleador.totalLeyesSocialesEmpleador)}</Text>
                </View>
                <View style={{ ...styles.tableRow, borderBottomWidth: 0 }}>
                  <Text style={styles.tableRowLabel}>Costo Total Empleador</Text>
                  <Text style={styles.tableRowValue}>{fmt(liq.costoEmpleador.costoTotalEmpleador)}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* ── Sello de verificación (honesto) + firma ── */}
        <View style={styles.footerSeal}>
          <View>
            <Text style={styles.sealText}>
              Firmado electrónicamente por ObraPro ERP. Documento generado por el sistema de gestión de{" "}
              {empresa.nombre}. Para comprobar que este ejemplar no fue alterado, escanea el código o visita
              el enlace y verifica que el código de verificación coincida. Este sello acredita la integridad
              del documento emitido por ObraPro y NO constituye una validación del Servicio de Impuestos
              Internos ni de la Dirección del Trabajo.
            </Text>
            <Text style={styles.sealHash}>Código de verificación: {codigoVerificacion}</Text>
            <Text style={styles.sealHash}>{verificationUrl}</Text>
          </View>
          {qrMatriz ? <CodigoQR matriz={qrMatriz} lado={64} /> : null}
        </View>

        <View style={styles.signatureBox}>
          <Text style={{ fontSize: 8, color: COLOR.textDark }}>Firma del Trabajador</Text>
          <Text style={{ fontSize: 6.5, color: COLOR.textMuted, marginTop: 2 }}>
            Recibí conforme el alcance líquido indicado, sin tener cargos ni reparos que hacer.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
