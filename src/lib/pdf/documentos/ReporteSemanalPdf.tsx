/**
 * OBRAPRO CHILE — Reporte del domingo (PDF, servidor o navegador)
 *
 * Mismo membrete y pie que el resto de los documentos ObraPro (logo de la
 * empresa, barra naranja, «Pág. X de Y»). Muestra, de arriba a abajo: datos de
 * la semana, resumen (marcado como borrador si nadie lo revisó), indicadores,
 * curva S programada vs real, partidas más atrasadas, terreno (fotos y
 * metrados), incidencias y los datos que faltaron.
 *
 * Todas las cifras salen del snapshot `cifras` (calculado por código); aquí solo
 * se FORMATEAN. La curva se dibuja con la misma geometría que la pantalla
 * (`geometriaCurva`) y no depende de ningún dato inventado: sin Gantt dice que no
 * hay curva programada.
 */
import React from "react";
import {
  Circle,
  Line,
  Polyline,
  Svg,
  Text,
  Text as SvgText,
  View,
} from "@react-pdf/renderer";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import {
  descripcionCurva,
  etiquetaCorte,
  etiquetaSemana,
  fmt,
  fmtFecha,
  geometriaCurva,
  pct,
  puntos,
  puntosSvg,
  spi,
  type ReporteSemanalDoc,
} from "@/lib/domain/asistentes/reporteSemanal";
import {
  Aviso,
  Datos,
  DocumentoObraPro,
  Parrafo,
  Seccion,
  Tabla,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";

export interface ReporteSemanalPdfProps {
  empresa: EmpresaDocumento;
  doc: ReporteSemanalDoc;
  /** `false` si las cifras guardadas no coinciden con su hash. */
  integridadOk?: boolean;
}

const ESTADO: Record<ReporteSemanalDoc["estado"], string> = {
  borrador: "Borrador — sin revisar",
  revisado: "Revisado",
  emitido: "Emitido",
};

const ANCHO_CURVA = 520;
const ALTO_CURVA = 210;

function Leyenda({
  trazo,
  ancho,
  texto,
  guiones,
  puntos: punteado,
}: {
  trazo: string;
  ancho: number;
  texto: string;
  guiones?: boolean;
  puntos?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Svg width={20} height={6} viewBox="0 0 20 6">
        <Line
          x1={0}
          x2={20}
          y1={3}
          y2={3}
          stroke={trazo}
          strokeWidth={ancho}
          strokeDasharray={guiones ? "4 3" : punteado ? "1 2" : undefined}
        />
      </Svg>
      <Text
        style={{
          fontFamily: F.mono,
          fontSize: 6.8,
          color: C.gris,
          marginLeft: 4,
        }}
      >
        {texto}
      </Text>
    </View>
  );
}

/** Curva S dibujada con vectores (nítida al imprimir, legible en blanco y negro). */
export function CurvaSPdf({ doc }: { doc: ReporteSemanalDoc }) {
  const c = doc.cifras;
  const g = geometriaCurva(c.curva, {
    ancho: ANCHO_CURVA,
    alto: ALTO_CURVA,
    finSemana: c.semana.fin,
  });
  if (g.vacia) {
    return (
      <Text style={{ fontSize: 8, color: C.gris }}>
        No hay datos para dibujar la curva S.
      </Text>
    );
  }
  return (
    <View wrap={false}>
      <Svg width={g.ancho} height={g.alto} viewBox={`0 0 ${g.ancho} ${g.alto}`}>
        {g.marcasY.map((m) => (
          <React.Fragment key={m.etiqueta}>
            <Line
              x1={g.area.x0}
              x2={g.area.x1}
              y1={m.posicion}
              y2={m.posicion}
              stroke={C.linea}
              strokeWidth={m.valor === 0 ? 0.9 : 0.5}
            />
            <SvgText
              x={g.area.x0 - 5}
              y={m.posicion + 2.5}
              style={{ fontSize: 6.5, fontFamily: F.mono }}
              fill={C.gris}
              textAnchor="end"
            >
              {m.etiqueta}
            </SvgText>
          </React.Fragment>
        ))}
        {g.marcasX.map((m) => (
          <SvgText
            key={m.fecha}
            x={m.posicion}
            y={g.alto - 8}
            style={{ fontSize: 6.5, fontFamily: F.mono }}
            fill={C.gris}
            textAnchor="middle"
          >
            {m.etiqueta}
          </SvgText>
        ))}
        {g.xSemana !== null ? (
          <Line
            x1={g.xSemana}
            x2={g.xSemana}
            y1={g.area.y0}
            y2={g.area.y1}
            stroke={C.tinta}
            strokeWidth={0.6}
            strokeDasharray="1 2"
          />
        ) : null}
        {g.programado.map((t, i) => (
          <Polyline
            key={`p${i}`}
            points={puntosSvg(t)}
            stroke={C.grisClaro}
            strokeWidth={1.4}
            strokeDasharray="4 3"
            fill="none"
          />
        ))}
        {g.real.map((t, i) => (
          <Polyline
            key={`r${i}`}
            points={puntosSvg(t)}
            stroke={C.tinta}
            strokeWidth={2}
            fill="none"
          />
        ))}
        {g.puntosReales.map((p) => (
          <Circle key={p.fecha} cx={p.x} cy={p.y} r={2.2} fill={C.tinta} />
        ))}
      </Svg>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          marginTop: 4,
        }}
      >
        <Leyenda trazo={C.tinta} ancho={2} texto="Avance real acumulado" />
        <Leyenda
          trazo={C.grisClaro}
          ancho={1.4}
          guiones
          texto="Avance programado"
        />
        {g.xSemana !== null ? (
          <Leyenda
            trazo={C.tinta}
            ancho={0.8}
            puntos
            texto="Cierre de la semana"
          />
        ) : null}
      </View>
      <Text style={{ fontSize: 6.8, color: C.gris, marginTop: 2 }}>
        {descripcionCurva(c.curva)}
      </Text>
    </View>
  );
}

export function ReporteSemanalPdf({
  empresa,
  doc,
  integridadOk = true,
}: ReporteSemanalPdfProps) {
  const c = doc.cifras;
  const i = c.indicadores;
  let n = 0;
  const num = () => String(++n).padStart(2, "0");
  const incid = c.incidencias;
  const sinDato = (ok: boolean, v: string | number) =>
    ok ? String(v) : "Sin datos";

  return (
    <DocumentoObraPro
      tipo="Asistente · Reporte del domingo"
      titulo="Reporte semanal"
      subtitulo={c.proyecto.nombre}
      numero={doc.clave}
      codigo={doc.cifrasHash.slice(0, 10).toUpperCase()}
      empresa={empresa}
    >
      <Seccion numero={num()} titulo="Datos del reporte">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Obra", valor: c.proyecto.nombre, span: 2 },
            {
              etiqueta: "Semana",
              valor: etiquetaSemana(c.semana).replace(" · ", "  ·  "),
              span: 2,
            },
            {
              etiqueta: "Período",
              valor: `${fmtFecha(c.semana.inicio)} al ${fmtFecha(c.semana.fin)}`,
              span: 2,
            },
            { etiqueta: "Datos hasta", valor: etiquetaCorte(c) },
            { etiqueta: "Estado", valor: ESTADO[doc.estado] },
          ]}
        />
      </Seccion>

      {doc.estado !== "emitido" ? (
        <Aviso titulo="Documento no emitido">
          Este reporte está en estado «{ESTADO[doc.estado].toLowerCase()}»
          {doc.origen === "cron" && !doc.resumen.editado
            ? " y fue generado automáticamente"
            : ""}
          . Una persona debe revisarlo antes de usarlo como informe.
        </Aviso>
      ) : null}
      {!integridadOk ? (
        <Aviso titulo="Cifras alteradas">
          Las cifras guardadas no coinciden con su huella de verificación: no
          confíes en este documento.
        </Aviso>
      ) : null}

      <Seccion
        numero={num()}
        titulo="Resumen de la semana"
        nota={
          doc.resumen.origen === "ia"
            ? "Redactado con ayuda de IA"
            : "Texto automático a partir de las cifras"
        }
      >
        <Parrafo>{doc.resumen.texto}</Parrafo>
        {doc.resumen.puntosAtencion.length > 0 ? (
          <View style={{ marginTop: 2 }}>
            <Text
              style={{
                fontFamily: F.mono,
                fontSize: 6.5,
                color: C.gris,
                letterSpacing: 0.8,
                textTransform: "uppercase",
                marginBottom: 3,
              }}
            >
              Puntos de atención
            </Text>
            {doc.resumen.puntosAtencion.map((p, k) => (
              <Text
                key={k}
                style={{ fontSize: 8, marginBottom: 2, lineHeight: 1.4 }}
              >
                • {p}
              </Text>
            ))}
          </View>
        ) : null}
      </Seccion>

      <Seccion
        numero={num()}
        titulo="Indicadores"
        nota="Calculados por el sistema"
      >
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Avance real acumulado", valor: pct(i.realAcumulado) },
            {
              etiqueta: "Avance programado acumulado",
              valor: pct(i.programadoAcumulado),
            },
            { etiqueta: "Brecha (puntos)", valor: puntos(i.brechaAcumulado) },
            {
              etiqueta: "PPC de la semana",
              valor:
                c.ppc.ppc === null
                  ? "—"
                  : `${c.ppc.ppc} %  (${c.ppc.cumplidas} de ${c.ppc.planificadas})`,
            },
            {
              etiqueta: "Real en la semana (puntos)",
              valor: i.realSemana === null ? "—" : fmt(i.realSemana),
            },
            {
              etiqueta: "Programado en la semana (puntos)",
              valor:
                i.programadoSemana === null ? "—" : fmt(i.programadoSemana),
            },
            { etiqueta: "SPI semanal", valor: spi(i.spiSemanal) },
            { etiqueta: "SPI acumulado", valor: spi(i.spiAcumulado) },
          ]}
        />
        <Text style={{ fontSize: 6.8, color: C.gris, marginTop: 4 }}>
          SPI = avance real ÷ avance programado. Menor que 1,00 indica atraso
          respecto del programa.
        </Text>
      </Seccion>

      <Seccion
        numero={num()}
        titulo="Curva S"
        nota="Programado vs. real acumulado"
        wrap={false}
      >
        {c.faltantes.sinGantt ? (
          <Aviso titulo="Sin curva programada">
            {c.faltantes.avisos.find((a) => a.includes("Gantt")) ??
              "La obra no tiene curva S programada."}{" "}
            Se muestra solo el avance real, si lo hay.
          </Aviso>
        ) : null}
        <CurvaSPdf doc={doc} />
      </Seccion>

      <Seccion
        numero={num()}
        titulo="Partidas más atrasadas"
        nota={
          c.partidasAtrasadas.length > 0
            ? `${c.partidasAtrasadas.length}`
            : undefined
        }
      >
        {c.partidasAtrasadas.length === 0 ? (
          <Text style={{ fontSize: 8, color: C.gris }}>
            {c.faltantes.sinGantt
              ? "Sin Carta Gantt no se puede medir el atraso por partida."
              : "Ninguna partida con desvío respecto del programa."}
          </Text>
        ) : (
          <Tabla
            columnas={[
              { titulo: "Partida", ancho: 5 },
              { titulo: "Plan %", ancho: 1.2, alinear: "right", mono: true },
              { titulo: "Real %", ancho: 1.2, alinear: "right", mono: true },
              {
                titulo: "Desvío (pts)",
                ancho: 1.5,
                alinear: "right",
                mono: true,
              },
              { titulo: "Días", ancho: 1, alinear: "right", mono: true },
            ]}
            filas={c.partidasAtrasadas.map((p) => [
              `${p.codigo ? `${p.codigo} · ` : ""}${p.nombre}`,
              fmt(p.planificadoPct),
              fmt(p.realPct),
              fmt(p.desvioPct),
              String(p.diasAtraso),
            ])}
          />
        )}
      </Seccion>

      <Seccion
        numero={num()}
        titulo="Terreno"
        nota={`${c.partes.diasConParte} parte(s): ${c.partes.diasCerrados} cerrado(s), ${c.partes.borradores} borrador(es) · ${c.partes.horasPerdidas} h perdidas · ${c.fotos.total} foto(s)`}
      >
        {c.metrados.length === 0 ? (
          <Text style={{ fontSize: 8, color: C.gris }}>
            No hay metrados registrados en los partes diarios de la semana.
          </Text>
        ) : (
          <Tabla
            columnas={[
              { titulo: "Partida", ancho: 5 },
              { titulo: "Unidad", ancho: 1, mono: true },
              { titulo: "Semana", ancho: 1.3, alinear: "right", mono: true },
              { titulo: "Acumulado", ancho: 1.4, alinear: "right", mono: true },
              { titulo: "Contrato", ancho: 1.4, alinear: "right", mono: true },
            ]}
            filas={c.metrados.map((m) => [
              `${m.codigo ? `${m.codigo} · ` : ""}${m.nombre}`,
              m.unidad || "—",
              fmt(m.cantidadSemana, 2),
              m.cantidadAcumulada === null ? "—" : fmt(m.cantidadAcumulada, 2),
              m.cantidadContrato === null ? "—" : fmt(m.cantidadContrato, 2),
            ])}
          />
        )}
        <Text style={{ fontSize: 6.8, color: C.gris, marginTop: 4 }}>
          Las fotos quedan en el parte diario de cada día (
          {c.fotos.diasConFotos} día(s) con fotos); no se incrustan aquí.
        </Text>
      </Seccion>

      <Seccion numero={num()} titulo="Incidencias">
        <Datos
          columnas={4}
          items={[
            {
              etiqueta: "RDI abiertas",
              valor: sinDato(incid.rdi.disponible, incid.rdi.abiertas),
            },
            {
              etiqueta: "RDI nuevas en la semana",
              valor: sinDato(incid.rdi.disponible, incid.rdi.nuevasSemana),
            },
            {
              etiqueta: "NCR abiertas",
              valor: sinDato(incid.ncr.disponible, incid.ncr.abiertas),
            },
            {
              etiqueta: "NCR nuevas en la semana",
              valor: sinDato(incid.ncr.disponible, incid.ncr.nuevasSemana),
            },
            {
              etiqueta: "Accidentes en la semana",
              valor: sinDato(incid.sso.disponible, incid.sso.accidentesSemana),
            },
            {
              etiqueta: "Días perdidos en la semana",
              valor: sinDato(
                incid.sso.disponible,
                incid.sso.diasPerdidosSemana,
              ),
            },
            {
              etiqueta: "Accidentes sin resolver",
              valor: sinDato(incid.sso.disponible, incid.sso.sinResolver),
              span: 2,
            },
          ]}
        />
      </Seccion>

      {c.faltantes.avisos.length > 0 ? (
        <Seccion numero={num()} titulo="Datos que faltaron">
          {c.faltantes.avisos.map((a, k) => (
            <Text
              key={k}
              style={{ fontSize: 8, marginBottom: 2, lineHeight: 1.4 }}
            >
              • {a}
            </Text>
          ))}
        </Seccion>
      ) : null}

      {doc.resumen.origen === "ia" ? (
        <Aviso titulo="Generado con ayuda de IA">
          {AVISO_IA} Las cifras las calculó el sistema; el texto solo las
          describe y una persona debe revisarlo.
        </Aviso>
      ) : null}
    </DocumentoObraPro>
  );
}
