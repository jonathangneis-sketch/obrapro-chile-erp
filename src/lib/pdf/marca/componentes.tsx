/**
 * OBRAPRO CHILE — Componentes de documento (react-pdf)
 *
 * Una sola forma de armar un documento exportable: membrete con el logo de la
 * empresa, secciones numeradas, tablas de montos, bloque destacado, firmas,
 * sello de verificación y pie ObraPro con numeración. Liquidación, finiquito,
 * contrato, comprobantes, certificados y reportes usan estas piezas; ninguno
 * define colores ni tipografías propios (ver `tokens.ts`).
 *
 * Funciona en el servidor (renderToBuffer) y en el navegador (pdf().toBlob()).
 */
import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  Svg,
  Rect,
  Line,
  Circle,
  G,
  Path,
  StyleSheet,
  pdf,
  renderToBuffer,
} from "@react-pdf/renderer";

export {
  Document,
  Page,
  View,
  Text,
  Image,
  Svg,
  Rect,
  Line,
  Circle,
  G,
  Path,
  StyleSheet,
  pdf,
  renderToBuffer,
};
import { COLOR_DOC as C, FUENTE as F } from "./tokens";
import { formatCLP } from "@/lib/formato";
import { registrarFuentesObraPro } from "./fuentes";
import { LOGO_OBRAPRO_PNG } from "./logoObraPro.generated";
export { LOGO_OBRAPRO_PNG };
import type { EmpresaDocumento } from "./empresaDocumento";
import { matrizARectangulos } from "@/lib/utils/qrMatrix";

registrarFuentesObraPro();

type Style = Parameters<typeof StyleSheet.create>[0][string];

const S = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 62,
    paddingHorizontal: 40,
    fontFamily: F.texto,
    fontSize: 8.5,
    color: C.tinta,
    backgroundColor: C.blanco,
  },
  barra: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: C.naranja,
  },

  // Membrete
  membrete: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
  },
  empresaCol: { flexDirection: "column", maxWidth: 270 },
  logo: { maxWidth: 150, maxHeight: 46, objectFit: "contain", marginBottom: 6 },
  empresaMarca: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 13,
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  empresaNombre: { fontWeight: 700, fontSize: 8.5 },
  empresaDato: { fontSize: 7.2, color: C.gris, marginTop: 1.5 },
  tituloCol: { flexDirection: "column", alignItems: "flex-end", maxWidth: 300 },
  tipoDoc: {
    fontFamily: F.mono,
    fontSize: 6.5,
    color: C.gris,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  titulo: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 15,
    textAlign: "right",
    textTransform: "uppercase",
    letterSpacing: -0.2,
    lineHeight: 1.15,
  },
  numero: {
    fontFamily: F.mono,
    fontSize: 7.5,
    marginTop: 5,
    textAlign: "right",
  },
  subtitulo: {
    fontFamily: F.texto,
    fontWeight: 600,
    fontSize: 8.5,
    marginTop: 2,
    textAlign: "right",
    color: C.gris,
  },
  regla: {
    height: 1.6,
    backgroundColor: C.tinta,
    marginTop: 12,
    marginBottom: 14,
  },

  // Encabezado corrido (páginas 2+)
  corrido: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 0.75,
    borderBottomColor: C.tinta,
    paddingBottom: 5,
    marginBottom: 12,
  },
  corridoTexto: { fontFamily: F.mono, fontSize: 6.8, color: C.gris },

  // Secciones
  seccion: { marginBottom: 13 },
  seccionCab: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 0.9,
    borderBottomColor: C.tinta,
    paddingBottom: 4,
    marginBottom: 6,
  },
  seccionMarca: {
    width: 6,
    height: 6,
    backgroundColor: C.naranja,
    marginRight: 6,
  },
  seccionNum: {
    fontFamily: F.mono,
    fontSize: 7,
    color: C.gris,
    marginRight: 6,
  },
  seccionTitulo: {
    fontFamily: F.titulo,
    fontWeight: 700,
    fontSize: 8.6,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  seccionNota: {
    fontFamily: F.texto,
    fontSize: 6.8,
    color: C.gris,
    marginLeft: "auto",
  },

  // Datos en grilla
  datos: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 0.6,
    borderLeftWidth: 0.6,
    borderColor: C.linea,
  },
  dato: {
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRightWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: C.linea,
  },
  datoEtiqueta: {
    fontFamily: F.mono,
    fontSize: 6,
    color: C.gris,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  datoValor: { fontWeight: 600, fontSize: 8.5 },

  // Tabla de montos
  fila: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  filaConcepto: { flex: 1, paddingRight: 8 },
  filaDetalle: { fontSize: 6.8, color: C.gris, marginTop: 1 },
  filaMonto: {
    fontFamily: F.mono,
    fontSize: 8.3,
    textAlign: "right",
    width: 84,
  },
  subtotal: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 4,
    backgroundColor: C.papel,
    marginTop: 2,
  },
  subtotalTexto: {
    flex: 1,
    fontWeight: 700,
    fontSize: 8.3,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  subtotalMonto: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 8.5,
    textAlign: "right",
    width: 84,
  },

  // Tabla genérica
  tablaCab: {
    flexDirection: "row",
    backgroundColor: C.tinta,
    paddingVertical: 4.5,
    paddingHorizontal: 5,
  },
  tablaCabTexto: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.4,
    color: C.blanco,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  tablaFila: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  tablaPie: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 5,
    backgroundColor: C.papel,
    borderTopWidth: 0.9,
    borderTopColor: C.tinta,
  },
  tablaCelda: { fontSize: 7.8 },

  // Destacado
  destacado: { backgroundColor: C.tinta, padding: 12, flexDirection: "column" },
  destacadoEtiqueta: {
    fontFamily: F.mono,
    fontSize: 6.8,
    color: C.naranja,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  destacadoValor: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 21,
    color: C.blanco,
    marginTop: 4,
  },
  destacadoNota: {
    fontSize: 7,
    color: "#C9C9C2",
    marginTop: 4,
    lineHeight: 1.4,
  },

  // Texto y avisos
  parrafo: {
    fontSize: 8.3,
    lineHeight: 1.55,
    marginBottom: 6,
    textAlign: "justify",
  },
  aviso: {
    borderLeftWidth: 2.5,
    borderLeftColor: C.naranja,
    backgroundColor: C.avisoFondo,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  avisoTexto: { fontSize: 7.3, lineHeight: 1.5 },

  // Firmas
  firmas: { flexDirection: "row", gap: 28, marginTop: 30 },
  firma: {
    flex: 1,
    borderTopWidth: 0.9,
    borderTopColor: C.tinta,
    paddingTop: 5,
    alignItems: "center",
  },
  firmaNombre: { fontWeight: 700, fontSize: 8.3, textAlign: "center" },
  firmaDetalle: {
    fontSize: 6.8,
    color: C.gris,
    marginTop: 1,
    textAlign: "center",
  },

  // Sello
  sello: {
    flexDirection: "row",
    gap: 10,
    borderWidth: 0.75,
    borderColor: C.tinta,
    padding: 8,
    alignItems: "center",
  },
  selloTitulo: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.8,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  selloTexto: { fontSize: 6.8, color: C.gris, lineHeight: 1.45 },
  selloCodigo: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 8.5,
    marginTop: 3,
  },

  // Pie
  pie: {
    position: "absolute",
    bottom: 22,
    left: 40,
    right: 40,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 0.6,
    borderTopColor: C.linea,
    paddingTop: 6,
  },
  pieLogo: { width: 46, height: 9.2, marginRight: 6, opacity: 0.85 },
  pieTexto: { fontSize: 6.3, color: C.grisClaro },
  piePagina: {
    fontFamily: F.mono,
    fontSize: 6.5,
    color: C.grisClaro,
    marginLeft: "auto",
  },
  portada: { flexGrow: 1, justifyContent: "center", paddingVertical: 44 },
  portadaEmpresa: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 56,
  },
  portadaLogo: { width: 118, height: 38, objectFit: "contain" },
  portadaEmpresaNombre: { fontFamily: F.titulo, fontWeight: 800, fontSize: 12 },
  portadaMarca: {
    width: 34,
    height: 4,
    backgroundColor: C.naranja,
    marginBottom: 18,
  },
  portadaTipo: {
    fontFamily: F.mono,
    fontSize: 8,
    color: C.gris,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  portadaTitulo: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 26,
    lineHeight: 1.12,
    maxWidth: 430,
  },
  portadaSubtitulo: {
    fontSize: 11,
    color: C.gris,
    marginTop: 10,
    maxWidth: 420,
    lineHeight: 1.5,
  },
  portadaDatos: {
    marginTop: 32,
    borderTopWidth: 1,
    borderTopColor: C.tinta,
    paddingTop: 12,
  },
  portadaDato: {
    flexDirection: "row",
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  portadaEtiqueta: {
    width: 110,
    fontFamily: F.mono,
    fontSize: 7,
    color: C.gris,
    textTransform: "uppercase",
  },
  portadaValor: { flex: 1, fontSize: 8.5 },
  borrador: {
    position: "absolute",
    top: "42%",
    left: "12%",
    fontFamily: F.mono,
    fontSize: 52,
    fontWeight: 800,
    color: C.linea,
    opacity: 0.35,
    transform: "rotate(-32deg)",
  },
  hallazgo: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  hallazgoEstado: {
    width: 72,
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.5,
    textTransform: "uppercase",
  },
  supuesto: {
    borderWidth: 0.7,
    borderColor: C.linea,
    backgroundColor: C.papel,
    padding: 8,
    marginBottom: 8,
  },
  supuestoTitulo: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.8,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  supuestoTexto: { fontSize: 7.2, color: C.gris, lineHeight: 1.45 },
});

// ─── Documento ──────────────────────────────────────────────────────────────

export interface DocumentoObraProProps {
  /** Tipo en mono sobre el título, p. ej. "Remuneraciones · Art. 54 CT". */
  tipo?: string;
  titulo: string;
  subtitulo?: string;
  numero?: string;
  empresa: EmpresaDocumento;
  /** Código de verificación que se repite en el pie de cada página. */
  codigo?: string;
  /** Leyenda trazable de vigencia normativa en el pie. */
  leyendaNormativa?: string;
  autor?: string;
  orientacion?: "portrait" | "landscape";
  borrador?: boolean;
  portada?: PortadaDocumentoProps;
  /**
   * Qué va arriba a la izquierda. "empresa" (por defecto) muestra el membrete
   * completo de la empresa: logo o nombre, RUT, giro, domicilio y contacto.
   * "marca" muestra solo un logo (el de la empresa si lo subió; si no, el de
   * ObraPro) y deja la identificación de la empresa a cargo del documento,
   * como ficha dentro del cuerpo (liquidación de sueldo).
   */
  membrete?: "empresa" | "marca";
  children: React.ReactNode;
}

/**
 * Hoja ObraPro: barra naranja, membrete con el logo de la empresa, contenido
 * y pie con la marca ObraPro y "Pág. X de Y". En páginas siguientes repite
 * un encabezado corto (empresa · documento · número).
 */
export function DocumentoObraPro({
  tipo,
  titulo,
  subtitulo,
  numero,
  empresa,
  codigo,
  leyendaNormativa,
  autor,
  orientacion = "portrait",
  borrador = false,
  portada,
  membrete = "empresa",
  children,
}: DocumentoObraProProps) {
  return (
    <Document
      title={`${titulo}${numero ? ` ${numero}` : ""}`}
      author={autor ?? empresa.nombre}
      creator="ObraPro"
      producer="ObraPro"
    >
      {portada ? (
        <Page size="LETTER" orientation={orientacion} style={S.page}>
          <View fixed style={S.barra} />
          {borrador ? (
            <Text fixed style={S.borrador}>
              BORRADOR
            </Text>
          ) : null}
          <View style={{ flexGrow: 1 }}>
            <View style={S.portadaEmpresa}>
              {empresa.logo ? (
                <Image src={empresa.logo} style={S.portadaLogo} />
              ) : (
                <Text style={S.portadaEmpresaNombre}>{empresa.nombre}</Text>
              )}
              {empresa.logo ? (
                <Text style={S.portadaEmpresaNombre}>{empresa.nombre}</Text>
              ) : null}
            </View>
            <PortadaDocumento {...portada} />
          </View>
          <PieDocumento codigo={codigo} leyendaNormativa={leyendaNormativa} />
        </Page>
      ) : null}
      <Page size="LETTER" orientation={orientacion} style={S.page}>
        <View fixed style={S.barra} />
        <View
          fixed
          render={({ pageNumber }) =>
            pageNumber > (portada ? 2 : 1) ? (
              <View style={S.corrido}>
                <Text style={S.corridoTexto}>
                  {empresa.nombre}
                  {empresa.rut ? ` · RUT ${empresa.rut}` : ""}
                </Text>
                <Text style={S.corridoTexto}>
                  {titulo}
                  {numero ? ` · ${numero}` : ""}
                </Text>
              </View>
            ) : null
          }
        />
        <Membrete
          empresa={empresa}
          modo={membrete}
          tipo={tipo}
          titulo={titulo}
          subtitulo={subtitulo}
          numero={numero}
        />
        {borrador ? (
          <Text fixed style={S.borrador}>
            BORRADOR
          </Text>
        ) : null}
        {children}
        <PieDocumento codigo={codigo} leyendaNormativa={leyendaNormativa} />
      </Page>
    </Document>
  );
}

export interface DatoPortada {
  etiqueta: string;
  valor?: string | null;
}
export interface PortadaDocumentoProps {
  tipo: string;
  titulo: string;
  subtitulo?: string;
  datos: DatoPortada[];
}
/** Portada opcional con identificación de obra, mandante y documento. */
export function PortadaDocumento({
  tipo,
  titulo,
  subtitulo,
  datos,
}: PortadaDocumentoProps) {
  return (
    <View style={S.portada}>
      <View style={S.portadaMarca} />
      <Text style={S.portadaTipo}>{tipo}</Text>
      <Text style={S.portadaTitulo} minPresenceAhead={60}>
        {titulo}
      </Text>
      {subtitulo ? <Text style={S.portadaSubtitulo}>{subtitulo}</Text> : null}
      <View style={S.portadaDatos}>
        {datos.map((dato, i) => (
          <View
            key={`${dato.etiqueta}-${i}`}
            style={S.portadaDato}
            wrap={false}
          >
            <Text style={S.portadaEtiqueta}>{dato.etiqueta}</Text>
            <Text style={S.portadaValor}>
              {dato.valor?.trim() || "Sin registro"}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PieDocumento({
  codigo,
  leyendaNormativa,
}: {
  codigo?: string;
  leyendaNormativa?: string;
}) {
  return (
    <View fixed style={S.pie}>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image no tiene alt */}
      <Image src={LOGO_OBRAPRO_PNG} style={S.pieLogo} />
      <Text style={S.pieTexto}>
        Documento emitido con ObraPro
        {codigo ? `  ·  Verificación ${codigo}` : ""}
        {leyendaNormativa ? `  ·  ${leyendaNormativa}` : ""}
      </Text>
      <Text
        style={S.piePagina}
        render={({ pageNumber, totalPages }) =>
          `Pág. ${pageNumber} de ${totalPages}`
        }
      />
    </View>
  );
}

function Membrete({
  empresa,
  modo = "empresa",
  tipo,
  titulo,
  subtitulo,
  numero,
}: {
  empresa: EmpresaDocumento;
  modo?: "empresa" | "marca";
  tipo?: string;
  titulo: string;
  subtitulo?: string;
  numero?: string;
}) {
  const domicilio = [empresa.direccion, empresa.comuna]
    .filter(Boolean)
    .join(", ");
  const contacto = [empresa.telefono, empresa.email]
    .filter(Boolean)
    .join(" · ");
  // "marca": siempre hay un logo arriba (el de la empresa o, si no subió uno, el de ObraPro).
  const logoArriba = modo === "marca" ? (empresa.logo ?? LOGO_OBRAPRO_PNG) : empresa.logo;
  return (
    <View>
      <View style={S.membrete}>
        <View style={S.empresaCol}>
          {logoArriba ? (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image no tiene alt
            <Image src={logoArriba} style={S.logo} />
          ) : (
            <Text style={S.empresaMarca}>{empresa.nombre}</Text>
          )}
          {modo === "empresa" ? (
            <>
              {empresa.logo ? (
                <Text style={S.empresaNombre}>{empresa.nombre}</Text>
              ) : null}
              <Text style={S.empresaDato}>
                {empresa.rut ? `RUT ${empresa.rut}` : ""}
                {empresa.giro ? `${empresa.rut ? " · " : ""}${empresa.giro}` : ""}
              </Text>
              {domicilio ? <Text style={S.empresaDato}>{domicilio}</Text> : null}
              {contacto ? <Text style={S.empresaDato}>{contacto}</Text> : null}
            </>
          ) : null}
        </View>
        <View style={S.tituloCol}>
          {tipo ? <Text style={S.tipoDoc}>{tipo}</Text> : null}
          <Text style={S.titulo}>{titulo}</Text>
          {subtitulo ? <Text style={S.subtitulo}>{subtitulo}</Text> : null}
          {numero ? <Text style={S.numero}>N° {numero}</Text> : null}
        </View>
      </View>
      <View style={S.regla} />
    </View>
  );
}

// ─── Secciones y datos ───────────────────────────────────────────────────────

export function Seccion({
  numero,
  titulo,
  nota,
  children,
  wrap = true,
  style,
}: {
  numero?: string;
  titulo: string;
  nota?: string;
  children?: React.ReactNode;
  wrap?: boolean;
  style?: Style;
}) {
  return (
    <View style={[S.seccion, style ?? {}]} wrap={wrap}>
      <View style={S.seccionCab} minPresenceAhead={40}>
        <View style={S.seccionMarca} />
        {numero ? <Text style={S.seccionNum}>{numero}</Text> : null}
        <Text style={S.seccionTitulo}>{titulo}</Text>
        {nota ? <Text style={S.seccionNota}>{nota}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export interface DatoDoc {
  etiqueta: string;
  valor: React.ReactNode;
  /** Cuántas columnas ocupa (por defecto 1). */
  span?: number;
}

/** Grilla de datos (etiqueta mono + valor), N columnas. */
export function Datos({
  items,
  columnas = 4,
}: {
  items: DatoDoc[];
  columnas?: number;
}) {
  return (
    <View style={S.datos}>
      {items.map((d, i) => (
        <View
          key={i}
          style={[
            S.dato,
            { width: `${(100 / columnas) * Math.min(d.span ?? 1, columnas)}%` },
          ]}
        >
          <Text style={S.datoEtiqueta}>{d.etiqueta}</Text>
          <Text style={S.datoValor}>
            {d.valor === undefined || d.valor === null || d.valor === ""
              ? "—"
              : d.valor}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Montos ─────────────────────────────────────────────────────────────────

export interface FilaMonto {
  concepto: string;
  detalle?: string;
  monto: number;
  /** Se muestra con signo menos y en rojo (descuentos). */
  resta?: boolean;
}

export function TablaMontos({
  filas,
  total,
}: {
  filas: FilaMonto[];
  total?: { etiqueta: string; monto: number; resta?: boolean };
}) {
  return (
    <View>
      {filas.map((f, i) => (
        <View key={i} style={S.fila} wrap={false}>
          <View style={S.filaConcepto}>
            <Text>{f.concepto}</Text>
            {f.detalle ? <Text style={S.filaDetalle}>{f.detalle}</Text> : null}
          </View>
          <Text style={[S.filaMonto, f.resta ? { color: C.negativo } : {}]}>
            {f.resta ? `-${formatCLP(f.monto)}` : formatCLP(f.monto)}
          </Text>
        </View>
      ))}
      {total ? (
        <View style={S.subtotal} wrap={false}>
          <Text style={S.subtotalTexto}>{total.etiqueta}</Text>
          <Text
            style={[S.subtotalMonto, total.resta ? { color: C.negativo } : {}]}
          >
            {total.resta
              ? `-${formatCLP(total.monto)}`
              : formatCLP(total.monto)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export interface ColumnaTabla {
  titulo: string;
  /** Proporción del ancho (flex). */
  ancho?: number;
  alinear?: "left" | "right" | "center";
  mono?: boolean;
}

/** Tabla genérica con cabecera negra y pie opcional (totales). */
export function Tabla({
  columnas,
  filas,
  pie,
}: {
  columnas: ColumnaTabla[];
  filas: React.ReactNode[][];
  pie?: React.ReactNode[];
}) {
  const celda = (c: ColumnaTabla, extra: Style = {}): Style => ({
    ...S.tablaCelda,
    flex: c.ancho ?? 1,
    textAlign: c.alinear ?? "left",
    ...(c.mono ? { fontFamily: F.mono, fontSize: 7.6 } : {}),
    paddingRight: 4,
    paddingLeft: 4,
    ...extra,
  });
  return (
    <View>
      <View style={S.tablaCab} fixed>
        {columnas.map((c, i) => (
          <Text
            key={i}
            style={[
              S.tablaCabTexto,
              {
                flex: c.ancho ?? 1,
                textAlign: c.alinear ?? "left",
                paddingRight: 4,
                paddingLeft: 4,
              },
            ]}
          >
            {c.titulo}
          </Text>
        ))}
      </View>
      {filas.map((fila, i) => (
        <View key={i} style={S.tablaFila} wrap={false}>
          {fila.map((v, j) => (
            <Text key={j} style={celda(columnas[j])}>
              {v}
            </Text>
          ))}
        </View>
      ))}
      {pie ? (
        <View style={S.tablaPie} wrap={false}>
          {pie.map((v, j) => (
            <Text key={j} style={celda(columnas[j], { fontWeight: 700 })}>
              {v}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Bloque negro con la cifra principal del documento (líquido, total a pagar, saldo). */
export function Destacado({
  etiqueta,
  valor,
  nota,
  style,
}: {
  etiqueta: string;
  valor: string;
  nota?: string;
  style?: Style;
}) {
  return (
    <View style={[S.destacado, style ?? {}]} wrap={false}>
      <Text style={S.destacadoEtiqueta}>{etiqueta}</Text>
      <Text style={S.destacadoValor}>{valor}</Text>
      {nota ? <Text style={S.destacadoNota}>{nota}</Text> : null}
    </View>
  );
}

// ─── Texto, avisos, firmas, sello ───────────────────────────────────────────

export function Parrafo({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: Style;
}) {
  return <Text style={[S.parrafo, style ?? {}]}>{children}</Text>;
}

export function Aviso({
  titulo,
  children,
}: {
  titulo?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={S.aviso} wrap={false}>
      {titulo ? (
        <Text style={[S.avisoTexto, { fontWeight: 700, marginBottom: 2 }]}>
          {titulo}
        </Text>
      ) : null}
      <Text style={S.avisoTexto}>{children}</Text>
    </View>
  );
}

/** Supuesto o limitación que debe quedar visible junto al análisis técnico. */
export function Supuesto({
  titulo = "Supuesto y limitación",
  children,
}: {
  titulo?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={S.supuesto} wrap={false}>
      <Text style={S.supuestoTitulo}>{titulo}</Text>
      <Text style={S.supuestoTexto}>{children}</Text>
    </View>
  );
}

export interface HallazgoDoc {
  estado: "cumple" | "no cumple" | "verificar";
  hallazgo: React.ReactNode;
  respaldo?: React.ReactNode;
}
/** Tabla compacta de revisión con estados explícitos y sin conclusiones implícitas. */
export function TablaHallazgos({ hallazgos }: { hallazgos: HallazgoDoc[] }) {
  const tono = (estado: HallazgoDoc["estado"]) =>
    estado === "cumple"
      ? C.positivo
      : estado === "no cumple"
        ? C.negativo
        : C.gris;
  return (
    <View>
      <View style={S.tablaCab}>
        <Text style={[S.tablaCabTexto, { width: 72 }]}>Estado</Text>
        <Text style={[S.tablaCabTexto, { flex: 1 }]}>Hallazgo y respaldo</Text>
      </View>
      {hallazgos.map((item, i) => (
        <View key={i} style={S.hallazgo} wrap={false}>
          <Text style={[S.hallazgoEstado, { color: tono(item.estado) }]}>
            {item.estado}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={S.tablaCelda}>{item.hallazgo}</Text>
            {item.respaldo ? (
              <Text style={S.filaDetalle}>{item.respaldo}</Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export interface FirmaDoc {
  nombre: string;
  detalle?: (string | undefined | false)[];
}

export function Firmas({
  firmas,
  style,
}: {
  firmas: FirmaDoc[];
  style?: Style;
}) {
  return (
    <View style={[S.firmas, style ?? {}]} wrap={false}>
      {firmas.map((f, i) => (
        <View key={i} style={S.firma}>
          <Text style={S.firmaNombre}>{f.nombre}</Text>
          {(f.detalle ?? []).filter(Boolean).map((d, j) => (
            <Text key={j} style={S.firmaDetalle}>
              {d as string}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** QR vectorial (nítido a cualquier zoom), dibujado desde la matriz de `qrMatrix`. */
export function QR({
  matriz,
  lado,
  margen = 2,
}: {
  matriz: readonly (readonly boolean[])[];
  lado: number;
  margen?: number;
}) {
  const total = matriz.length + margen * 2;
  return (
    <Svg width={lado} height={lado} viewBox={`0 0 ${total} ${total}`}>
      <Rect x={0} y={0} width={total} height={total} fill={C.blanco} />
      {matrizARectangulos(matriz).map((r, i) => (
        <Rect
          key={i}
          x={r.x + margen}
          y={r.y + margen}
          width={r.ancho}
          height={1}
          fill={C.tinta}
        />
      ))}
    </Svg>
  );
}

/** Recuadro de verificación: QR + código + texto explicativo. */
export function SelloVerificacion({
  titulo,
  codigo,
  url,
  qrMatriz,
  texto,
  estado,
}: {
  titulo: string;
  codigo?: string;
  url?: string;
  qrMatriz?: readonly (readonly boolean[])[];
  texto: string;
  /** Línea en verde (p. ej. "Firmado electrónicamente el 08-10-2026"). */
  estado?: string;
}) {
  return (
    <View style={S.sello} wrap={false}>
      {qrMatriz ? <QR matriz={qrMatriz} lado={62} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={S.selloTitulo}>{titulo}</Text>
        {estado ? (
          <Text style={[S.selloTexto, { color: C.positivo, fontWeight: 700 }]}>
            {estado}
          </Text>
        ) : null}
        <Text style={S.selloTexto}>{texto}</Text>
        {codigo ? <Text style={S.selloCodigo}>{codigo}</Text> : null}
        {url ? (
          <Text
            style={[
              S.selloTexto,
              { fontFamily: F.mono, fontSize: 5.6, marginTop: 1 },
            ]}
          >
            {url}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Dos columnas lado a lado (p. ej. haberes | descuentos). */
export function DosColumnas({
  izquierda,
  derecha,
  gap = 16,
}: {
  izquierda: React.ReactNode;
  derecha: React.ReactNode;
  gap?: number;
}) {
  return (
    <View style={{ flexDirection: "row", gap }}>
      <View style={{ flex: 1 }}>{izquierda}</View>
      <View style={{ flex: 1 }}>{derecha}</View>
    </View>
  );
}

export const estilosDoc = S;
