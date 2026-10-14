/**
 * OBRAPRO CHILE — Lookahead de 4 semanas (PDF, navegador o servidor)
 *
 * Una hoja de resumen + una hoja por semana de la ventana + atrasadas y sin
 * fecha. El estado de cada actividad va escrito (LISTA / CON RESTRICCIÓN /
 * BLOQUEADA): el documento se imprime en blanco y negro en la oficina de obra.
 *
 * "Lista" significa "sin restricciones registradas en los datos de ObraPro",
 * no "verificada en terreno": el aviso lo dice en el propio documento.
 */
import React from "react";
import { View, Text, StyleSheet } from "@react-pdf/renderer";
import { DocumentoObraPro, Seccion, Datos, Tabla, Aviso } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";
import { formatoCorto, formatoDiaMes } from "@/lib/domain/asistentes/lookahead/fechas";
import { ETIQUETA_TIPO } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type {
  ActividadEvaluada,
  EstadoActividad,
  FuenteDato,
  ResultadoLookahead,
} from "@/lib/domain/asistentes/lookahead/tipos";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";

const ESTADO_PDF: Record<EstadoActividad, string> = {
  lista: "LISTA",
  con_restriccion: "CON RESTRICCIÓN",
  bloqueada: "BLOQUEADA",
};

const FUENTE_PDF: Record<FuenteDato, string> = {
  cronograma: "Cronograma",
  requerimientos: "Solicitudes y órdenes de compra",
  planos_rfi: "Planos y RDI",
  cuadrillas: "Cuadrillas (Plan semanal)",
  permisos: "Permisos",
};

const E = StyleSheet.create({
  semanaTitulo: { fontFamily: F.titulo, fontWeight: 800, fontSize: 13, marginBottom: 2 },
  semanaRango: { fontFamily: F.mono, fontSize: 7.5, color: C.gris, marginBottom: 8 },
  lista: { fontSize: 8, marginBottom: 2 },
});

export interface LookaheadPdfProps {
  empresa: EmpresaDocumento;
  obra: string;
  resultado: ResultadoLookahead;
  numero?: string;
  resumen?: { texto: string; accionesSugeridas: string[]; estado: string; generadoConIA: boolean } | null;
}

function fecha(f: string | null): string {
  return f ? formatoCorto(f) : "sin fecha";
}

function textoRestricciones(a: ActividadEvaluada): string {
  if (a.restricciones.length === 0) {
    return a.estado === "lista" ? "Sin restricciones registradas" : "—";
  }
  return a.restricciones
    .map((r) => {
      const quien = r.responsable ? ` · ${r.responsable}` : " · responsable no registrado";
      const cuando = r.fechaLiberacion
        ? ` · libera ${formatoCorto(r.fechaLiberacion)}`
        : r.fechaVencida
          ? ` · compromiso vencido ${formatoCorto(r.fechaVencida)}`
          : " · sin fecha comprometida";
      return `[${ETIQUETA_TIPO[r.tipo]}] ${r.descripcion}${quien}${cuando}${r.enRiesgo ? " (EN RIESGO)" : ""}`;
    })
    .join("\n");
}

function filaActividad(a: ActividadEvaluada): React.ReactNode[] {
  return [
    ESTADO_PDF[a.estado],
    `${a.codigo ? `${a.codigo} · ` : ""}${a.nombre}`,
    `${fecha(a.inicio)} a ${fecha(a.fin)}`,
    a.avance === null ? "s/d" : `${Math.round(a.avance)}%`,
    textoRestricciones(a),
  ];
}

const COLUMNAS = [
  { titulo: "Estado", ancho: 1.1 },
  { titulo: "Actividad", ancho: 2.6 },
  { titulo: "Programada", ancho: 1.5 },
  { titulo: "Avance", ancho: 0.7, alinear: "right" as const, mono: true },
  { titulo: "Restricciones · quién libera · cuándo", ancho: 5 },
];

export function LookaheadPdf({ empresa, obra, resultado: r, numero, resumen }: LookaheadPdfProps) {
  const porId = new Map(r.actividades.map((a) => [a.id, a]));
  const ejecutarYa = r.puedesEjecutarYa.map((id) => porId.get(id)).filter((a): a is ActividadEvaluada => !!a);
  const atrasadas = r.actividades.filter((a) => a.atrasada || a.sinFecha);
  let n = 1;
  const num = () => String(n++).padStart(2, "0");

  return (
    <DocumentoObraPro
      tipo="Planificación · Lookahead"
      titulo={`Lookahead de ${r.semanasSolicitadas} semanas`}
      subtitulo={`${obra} · ${formatoCorto(r.ventana.desde)} al ${formatoCorto(r.ventana.hasta)}`}
      numero={numero}
      empresa={empresa}
      orientacion="landscape"
    >
      <Seccion numero={num()} titulo="Resumen">
        <Datos
          columnas={5}
          items={[
            { etiqueta: "Fecha de cálculo", valor: formatoCorto(r.hoy) },
            { etiqueta: "Actividades en ventana", valor: String(r.resumen.actividadesEnVentana) },
            { etiqueta: "Listas", valor: String(r.resumen.lista) },
            { etiqueta: "Con restricción", valor: String(r.resumen.con_restriccion) },
            { etiqueta: "Bloqueadas", valor: String(r.resumen.bloqueada) },
            { etiqueta: "Restricciones abiertas", valor: String(r.resumen.restriccionesAbiertas) },
            { etiqueta: "En riesgo de no llegar", valor: String(r.resumen.restriccionesEnRiesgo) },
            { etiqueta: "Atrasadas", valor: String(r.resumen.atrasadas) },
            { etiqueta: "Sin fecha en cronograma", valor: String(r.resumen.sinFecha) },
            { etiqueta: "Completadas (no listadas)", valor: String(r.resumen.completadasOmitidas) },
          ]}
        />
      </Seccion>

      <Aviso titulo="Cómo leer este documento">
        {"\"Lista\" significa que ObraPro no tiene restricciones registradas para la actividad con los datos cargados; no reemplaza la verificación en terreno. Las fuentes sin datos aparecen en la cobertura y pueden ocultar restricciones."}
      </Aviso>

      {resumen && resumen.texto.trim() ? (
        <Seccion numero={num()} titulo="Resumen para reunión" nota={`Estado: ${resumen.estado}`}>
          <Text style={{ fontSize: 8.3, lineHeight: 1.5, marginBottom: 4 }}>{resumen.texto}</Text>
          {resumen.accionesSugeridas.map((x, i) => (
            <Text key={i} style={E.lista}>{`• ${x}`}</Text>
          ))}
          {resumen.generadoConIA ? <Aviso>{AVISO_IA}</Aviso> : null}
        </Seccion>
      ) : null}

      <Seccion numero={num()} titulo="Lo que ya se puede ejecutar" nota={`${ejecutarYa.length} actividad(es)`}>
        {ejecutarYa.length > 0 ? (
          <Tabla
            columnas={[
              { titulo: "Actividad", ancho: 3 },
              { titulo: "Programada", ancho: 1.6 },
              { titulo: "Responsable", ancho: 1.6 },
            ]}
            filas={ejecutarYa.map((a) => [
              `${a.codigo ? `${a.codigo} · ` : ""}${a.nombre}`,
              `${fecha(a.inicio)} a ${fecha(a.fin)}`,
              a.responsable ?? "no registrado",
            ])}
          />
        ) : (
          <Text style={{ fontSize: 8.3 }}>Ninguna actividad de la primera semana está libre de restricciones.</Text>
        )}
      </Seccion>

      <Seccion numero={num()} titulo="Quién libera qué" nota="ordenado por la fecha comprometida más próxima">
        {r.liberaPorResponsable.length > 0 ? (
          <Tabla
            columnas={[
              { titulo: "Responsable", ancho: 3 },
              { titulo: "Restricciones", ancho: 1, alinear: "right", mono: true },
              { titulo: "Próxima fecha", ancho: 1.4 },
              { titulo: "En riesgo", ancho: 1, alinear: "right", mono: true },
            ]}
            filas={r.liberaPorResponsable.map((l) => [
              l.responsable ?? "Responsable no registrado",
              String(l.restricciones),
              l.proximaFecha ? formatoCorto(l.proximaFecha) : "sin fecha",
              String(l.enRiesgo),
            ])}
          />
        ) : (
          <Text style={{ fontSize: 8.3 }}>No hay restricciones abiertas.</Text>
        )}
      </Seccion>

      <Seccion numero={num()} titulo="Cobertura de datos" nota="qué fuentes se cruzaron">
        <Tabla
          columnas={[
            { titulo: "Fuente", ancho: 2.2 },
            { titulo: "Con datos", ancho: 0.9 },
            { titulo: "Registros", ancho: 0.8, alinear: "right", mono: true },
            { titulo: "Detalle", ancho: 5 },
          ]}
          filas={r.cobertura.map((c) => [FUENTE_PDF[c.fuente], c.conDatos ? "Sí" : "No", String(c.registros), c.detalle])}
        />
      </Seccion>

      {r.pendientesDeObra.length > 0 ? (
        <Seccion numero={num()} titulo="Pendientes de la obra sin actividad asignada" nota={`${r.pendientesDeObra.length}`}>
          <Tabla
            columnas={[
              { titulo: "Fuente", ancho: 1.6 },
              { titulo: "Pendiente", ancho: 4 },
              { titulo: "Responsable", ancho: 1.6 },
              { titulo: "Fecha", ancho: 1 },
            ]}
            filas={r.pendientesDeObra.map((p) => [
              FUENTE_PDF[p.fuente],
              p.descripcion + (p.detalle ? ` — ${p.detalle}` : ""),
              p.responsable ?? "no registrado",
              p.fecha ? formatoCorto(p.fecha) : "sin fecha",
            ])}
          />
        </Seccion>
      ) : null}

      {r.advertencias.length > 0 ? (
        <Aviso titulo="Advertencias del cálculo">{r.advertencias.join("\n")}</Aviso>
      ) : null}

      {r.semanas.map((s) => {
        const acts = s.actividades.map((x) => porId.get(x.id)).filter((a): a is ActividadEvaluada => !!a);
        return (
          <View key={s.indice} break>
            <Text style={E.semanaTitulo}>{`Semana ${s.indice} · ${s.etiqueta}`}</Text>
            <Text style={E.semanaRango}>
              {`${formatoDiaMes(s.lunes)} al ${formatoDiaMes(s.domingo)}  ·  ${s.conteo.lista} lista(s)  ·  ${s.conteo.con_restriccion} con restricción  ·  ${s.conteo.bloqueada} bloqueada(s)`}
            </Text>
            {acts.length > 0 ? (
              <Tabla columnas={COLUMNAS} filas={acts.map(filaActividad)} />
            ) : (
              <Text style={{ fontSize: 8.3 }}>Sin actividades programadas esta semana.</Text>
            )}
          </View>
        );
      })}

      {atrasadas.length > 0 ? (
        <View break>
          <Text style={E.semanaTitulo}>Atrasadas y sin fecha</Text>
          <Text style={E.semanaRango}>
            Actividades que terminaron antes de la ventana sin completarse o que el cronograma no trae con fechas.
          </Text>
          <Tabla
            columnas={[
              { titulo: "Estado", ancho: 1.1 },
              { titulo: "Actividad", ancho: 2.6 },
              { titulo: "Programada", ancho: 1.5 },
              { titulo: "Avance", ancho: 0.7, alinear: "right", mono: true },
              { titulo: "Situación", ancho: 5 },
            ]}
            filas={atrasadas.map((a) => [
              ESTADO_PDF[a.estado],
              `${a.codigo ? `${a.codigo} · ` : ""}${a.nombre}`,
              a.sinFecha ? "sin fecha" : `${fecha(a.inicio)} a ${fecha(a.fin)}`,
              a.avance === null ? "s/d" : `${Math.round(a.avance)}%`,
              [
                a.sinFecha ? "Sin fechas en el cronograma: no se puede ubicar en la ventana." : null,
                a.diasAtrasoFin !== null ? `Término vencido hace ${a.diasAtrasoFin} día(s).` : null,
                a.restricciones.length > 0 ? textoRestricciones(a) : null,
              ]
                .filter(Boolean)
                .join("\n"),
            ])}
          />
        </View>
      ) : null}
    </DocumentoObraPro>
  );
}
