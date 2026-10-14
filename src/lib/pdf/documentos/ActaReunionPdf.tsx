/**
 * OBRAPRO CHILE — Acta de reunión (PDF, servidor)
 *
 * Mismo membrete y pie que el resto de los documentos ObraPro (logo de la
 * empresa, barra naranja, "Pág. X de Y"). El acta muestra:
 *  - estado (borrador / revisada / emitida): un borrador se imprime marcado;
 *  - cada ítem con su cita al segmento de la transcripción y si el servidor la
 *    pudo verificar («Verificada» / «No verificada»): nunca se omite;
 *  - el PPC con la definición Lean y las causas que la persona confirmó;
 *  - el aviso de que el acta se generó con ayuda de IA cuando corresponde.
 */
import React from "react";
import { Text, View } from "@react-pdf/renderer";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import { resumenCitasActa } from "@/lib/domain/asistentes/reuniones/acta";
import {
  ETIQUETA_TIPO_REUNION,
  INFO_CAUSAS,
  type CitaSegmento,
  type CompromisoConEstado,
  type Reunion,
  type Segmento,
} from "@/lib/domain/asistentes/reuniones/tipos";
import { ETIQUETA_TIPO_AGENDA } from "@/lib/domain/asistentes/reuniones/agenda";
import { Aviso, DocumentoObraPro, Datos, Destacado, Seccion, Tabla } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC, FUENTE, fmtFechaDoc } from "@/lib/pdf/marca/tokens";

export interface ActaReunionPdfProps {
  empresa: EmpresaDocumento;
  obraNombre?: string | null;
  reunion: Reunion;
  segmentos: Segmento[];
  compromisos: CompromisoConEstado[];
}

const ESTADO: Record<Reunion["estado"], string> = {
  borrador: "Borrador — sin revisar",
  revisado: "Revisada",
  emitido: "Emitida",
};

const ESTADO_COMPROMISO = { abierto: "Abierto", cumplido: "Cumplido", vencido: "Vencido" } as const;

function Cita({ cita, segmentos }: { cita: CitaSegmento | null; segmentos: Segmento[] }) {
  if (!cita) {
    return <Text style={{ fontSize: 6.8, color: COLOR_DOC.gris, marginTop: 2 }}>Sin cita (agregado por una persona).</Text>;
  }
  const seg = segmentos.find((s) => s.n === cita.segmento);
  const donde = [`seg. ${cita.segmento}`, seg?.inicio, seg?.hablante].filter(Boolean).join(" · ");
  return (
    <View style={{ marginTop: 2 }}>
      <Text style={{ fontSize: 6.8, color: COLOR_DOC.gris, lineHeight: 1.4 }}>
        «{cita.cita}» ({donde}){" "}
        <Text style={{ fontFamily: FUENTE.mono, fontWeight: 700, color: cita.verificada ? COLOR_DOC.tinta : COLOR_DOC.negativo }}>
          {cita.verificada ? "VERIFICADA" : "NO VERIFICADA"}
        </Text>
      </Text>
    </View>
  );
}

function Item({ n, titulo, detalle, cita, segmentos }: { n?: number; titulo: string; detalle?: string; cita: CitaSegmento | null; segmentos: Segmento[] }) {
  return (
    <View wrap={false} style={{ paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: COLOR_DOC.linea }}>
      <View style={{ flexDirection: "row" }}>
        {n !== undefined ? <Text style={{ fontFamily: FUENTE.mono, fontSize: 7.5, width: 16, color: COLOR_DOC.gris }}>{n}.</Text> : null}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 8.3, lineHeight: 1.45 }}>{titulo}</Text>
          {detalle ? <Text style={{ fontSize: 7.3, color: COLOR_DOC.gris, marginTop: 1 }}>{detalle}</Text> : null}
          <Cita cita={cita} segmentos={segmentos} />
        </View>
      </View>
    </View>
  );
}

export function ActaReunionPdf({ empresa, obraNombre, reunion, segmentos, compromisos }: ActaReunionPdfProps) {
  const acta = reunion.acta;
  const c = acta ? resumenCitasActa(acta) : null;
  let n = 0;
  const num = () => String(++n).padStart(2, "0");
  const asistentes = reunion.asistentes.length > 0 ? reunion.asistentes : (acta?.asistentes ?? []).map((a) => ({ nombre: a.nombre, cargo: a.rol ?? undefined, presente: true }));
  const agenda = reunion.agenda;

  return (
    <DocumentoObraPro
      tipo={`Acta · ${ETIQUETA_TIPO_REUNION[reunion.tipo]}`}
      titulo="Acta de reunión"
      subtitulo={reunion.titulo}
      empresa={empresa}
    >
      <Seccion numero={num()} titulo="Datos de la reunión">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Obra", valor: obraNombre ?? "—", span: 2 },
            { etiqueta: "Fecha", valor: fmtFechaDoc(reunion.fecha) },
            { etiqueta: "Hora", valor: reunion.hora ?? "—" },
            { etiqueta: "Lugar", valor: reunion.lugar ?? "—", span: 2 },
            { etiqueta: "Tipo", valor: ETIQUETA_TIPO_REUNION[reunion.tipo] },
            { etiqueta: "Estado del acta", valor: ESTADO[reunion.estado] },
          ]}
        />
      </Seccion>

      {reunion.estado !== "emitido" ? (
        <Aviso titulo="Documento no emitido">
          Esta acta está en estado «{ESTADO[reunion.estado].toLowerCase()}». No tiene validez como acta emitida hasta que una persona la apruebe.
        </Aviso>
      ) : null}

      <Seccion numero={num()} titulo="Asistentes" nota={`${asistentes.length} persona(s)`}>
        {asistentes.length === 0 ? (
          <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>No se registraron asistentes.</Text>
        ) : (
          <Tabla
            columnas={[{ titulo: "Nombre", ancho: 3 }, { titulo: "Cargo / rol", ancho: 2 }, { titulo: "Empresa", ancho: 2 }, { titulo: "Asistió", ancho: 1, alinear: "center" }]}
            filas={asistentes.map((a) => [a.nombre, ("cargo" in a ? a.cargo : undefined) ?? "—", ("empresa" in a ? a.empresa : undefined) ?? "—", a.presente ? "Sí" : "No"])}
          />
        )}
      </Seccion>

      {agenda.length > 0 ? (
        <Seccion numero={num()} titulo="Agenda" nota={`${agenda.length} tema(s)`}>
          <Tabla
            columnas={[{ titulo: "Origen", ancho: 2 }, { titulo: "Tema", ancho: 5 }, { titulo: "Responsable", ancho: 2 }]}
            filas={agenda.map((i) => [ETIQUETA_TIPO_AGENDA[i.tipo], `${i.titulo}${i.detalle ? ` — ${i.detalle}` : ""}`, i.responsable ?? "—"])}
          />
        </Seccion>
      ) : null}

      {acta ? (
        <>
          <Seccion numero={num()} titulo="Acuerdos" nota={`${acta.acuerdos.length}`}>
            {acta.acuerdos.length === 0 ? (
              <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>El acta no registra acuerdos.</Text>
            ) : (
              acta.acuerdos.map((a, i) => <Item key={a.id} n={i + 1} titulo={a.descripcion} cita={a.cita} segmentos={segmentos} />)
            )}
          </Seccion>

          <Seccion numero={num()} titulo="Compromisos" nota={`${acta.compromisos.length}`}>
            {acta.compromisos.length === 0 ? (
              <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>El acta no registra compromisos.</Text>
            ) : (
              acta.compromisos.map((k, i) => {
                const seguimiento = compromisos.find((x) => x.actaItemId === k.id);
                const plazo = k.fechaCompromiso ? fmtFechaDoc(k.fechaCompromiso) : k.plazoTexto ? `«${k.plazoTexto}» (sin fecha)` : "Sin plazo";
                return (
                  <Item
                    key={k.id}
                    n={i + 1}
                    titulo={k.descripcion}
                    detalle={`Responsable: ${k.responsable} · Plazo: ${plazo}${seguimiento ? ` · Hoy: ${ESTADO_COMPROMISO[seguimiento.estadoEfectivo]}` : ""}`}
                    cita={k.cita}
                    segmentos={segmentos}
                  />
                );
              })
            )}
          </Seccion>

          {acta.riesgos.length > 0 ? (
            <Seccion numero={num()} titulo="Riesgos y problemas" nota={`${acta.riesgos.length}`}>
              {acta.riesgos.map((r, i) => (
                <Item key={r.id} n={i + 1} titulo={r.descripcion} detalle={`Severidad: ${r.severidad}`} cita={r.cita} segmentos={segmentos} />
              ))}
            </Seccion>
          ) : null}
        </>
      ) : null}

      {reunion.ppc ? (
        <Seccion numero={num()} titulo="PPC de la semana" nota={`${fmtFechaDoc(reunion.ppc.semana.inicio)} al ${fmtFechaDoc(reunion.ppc.semana.fin)}`}>
          <Destacado
            etiqueta="Porcentaje de plan cumplido"
            valor={reunion.ppc.ppc === null ? "Sin actividades planificadas" : `${reunion.ppc.ppc.toLocaleString("es-CL")} %`}
            nota={`${reunion.ppc.cumplidas} de ${reunion.ppc.planificadas} actividades planificadas se cumplieron. Calculado por el sistema desde las tarjetas del plan semanal.`}
          />
          {reunion.ppc.pareto.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              <Tabla
                columnas={[{ titulo: "Causa de incumplimiento", ancho: 4 }, { titulo: "N°", ancho: 1, alinear: "right", mono: true }, { titulo: "%", ancho: 1, alinear: "right", mono: true }, { titulo: "% acum.", ancho: 1, alinear: "right", mono: true }]}
                filas={reunion.ppc.pareto.map((p) => [INFO_CAUSAS[p.causa].etiqueta, String(p.cantidad), p.porcentaje.toLocaleString("es-CL"), p.acumulado.toLocaleString("es-CL")])}
              />
              <View style={{ marginTop: 6 }}>
                <Tabla
                  columnas={[{ titulo: "Actividad incumplida", ancho: 4 }, { titulo: "Causa confirmada", ancho: 2 }, { titulo: "Nota", ancho: 3 }]}
                  filas={reunion.ppc.causas.map((k) => {
                    const t = reunion.ppc!.tarjetas.find((x) => x.id === k.tarjetaId);
                    return [t?.nombre ?? k.tarjetaId, INFO_CAUSAS[k.causa].etiqueta, k.nota ?? "—"];
                  })}
                />
              </View>
            </View>
          ) : (
            <Text style={{ fontSize: 8, color: COLOR_DOC.gris, marginTop: 6 }}>No se confirmaron causas de incumplimiento.</Text>
          )}
        </Seccion>
      ) : null}

      {acta && acta.noEncontrado.length > 0 ? (
        <Seccion numero={num()} titulo="No consta en la transcripción">
          {acta.noEncontrado.map((x, i) => (
            <Text key={i} style={{ fontSize: 8, marginBottom: 2 }}>• {x}</Text>
          ))}
        </Seccion>
      ) : null}

      {acta?.generadaConIA ? (
        <Aviso titulo="Generado con ayuda de IA">
          {AVISO_IA}
          {c && c.noVerificadas > 0 ? ` Atención: ${c.noVerificadas} de ${c.total} cita(s) no pudieron verificarse contra la transcripción.` : ""}
        </Aviso>
      ) : null}
    </DocumentoObraPro>
  );
}
