/**
 * OBRAPRO CHILE — Informe de revisión de contrato (PDF, servidor)
 *
 * Mismo membrete y pie que el resto de los documentos ObraPro (logo de la
 * empresa, barra naranja, "Pág. X de Y"). El informe:
 *  - sale marcado como borrador / revisado / emitido (un borrador no se
 *    presenta como definitivo);
 *  - lleva el aviso de IA y de que NO es asesoría legal, arriba y al final;
 *  - muestra cada cita con su ubicación (documento y página) y si el servidor
 *    la pudo verificar («VERIFICADA» / «NO VERIFICADA»): nunca se omite una;
 *  - el impacto de las multas es el que CALCULÓ el código (el asistente solo
 *    extrae los parámetros); si la unidad no es clara, lo dice;
 *  - declara lo que «no está en el documento» y lo que no se pudo analizar.
 * No nombra al proveedor del modelo (CLAUDE.md: el producto no lleva marca de IA).
 */
import React from "react";
import { Text, View } from "@react-pdf/renderer";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import {
  ETIQUETA_CATEGORIA,
  ETIQUETA_ESTADO_RIESGO,
  ETIQUETA_ROL,
  ETIQUETA_SEVERIDAD,
  CATEGORIAS_RIESGO,
  type CategoriaRiesgo,
} from "@/lib/domain/asistentes/contratos/constantes";
import { ordenarRiesgos } from "@/lib/domain/asistentes/contratos/filtros";
import {
  describirImpacto,
  describirParametros,
  ETIQUETA_ESTADO_IMPACTO,
  formatearMonto,
  formatearPorcentaje,
  razonNoVerificada,
  textoDeCitaParaMostrar,
  ubicacionCita,
} from "@/lib/domain/asistentes/contratos/presentacion";
import type { CitaGuardada, RevisionContrato } from "@/lib/domain/asistentes/contratos/tipos";
import { contarNoVerificadasVigentes } from "@/lib/domain/asistentes/contratos/verificacion";
import { Aviso, Datos, DocumentoObraPro, Destacado, Seccion, Tabla } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC, FUENTE, fmtFechaDoc } from "@/lib/pdf/marca/tokens";

export interface RevisionContratoPdfProps {
  empresa: EmpresaDocumento;
  obraNombre?: string | null;
  revision: RevisionContrato;
}

export const AVISO_NO_ASESORIA =
  "Este informe es un borrador de apoyo para el equipo de licitaciones y contratos. No constituye asesoría legal ni reemplaza la revisión de un abogado: cualquier decisión sobre ofertar, firmar o reclamar debe contrastarse con los documentos originales.";

const ESTADO: Record<RevisionContrato["estado"], string> = {
  borrador: "Borrador — sin revisar",
  revisado: "Revisado por una persona",
  emitido: "Emitido",
};

const NO_DEFINIDO = "—";

function fechaHora(iso?: string): string {
  if (!iso) return NO_DEFINIDO;
  return fmtFechaDoc(iso.slice(0, 10));
}

function Cita({ cita, documentos }: { cita: CitaGuardada; documentos: RevisionContrato["documentos"] }) {
  const razon = razonNoVerificada(cita);
  return (
    <View style={{ marginTop: 3, borderLeftWidth: 1.5, borderLeftColor: cita.verificada ? COLOR_DOC.tinta : COLOR_DOC.negativo, paddingLeft: 5 }}>
      <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.6, fontWeight: 700, color: cita.verificada ? COLOR_DOC.tinta : COLOR_DOC.negativo }}>
        {cita.verificada ? "VERIFICADA" : "NO VERIFICADA"} · {ubicacionCita(cita, documentos)}
      </Text>
      <Text style={{ fontSize: 7.4, lineHeight: 1.45, color: COLOR_DOC.tinta, marginTop: 1 }}>«{textoDeCitaParaMostrar(cita)}»</Text>
      {razon ? <Text style={{ fontSize: 6.8, color: COLOR_DOC.negativo, marginTop: 1 }}>{razon}</Text> : null}
    </View>
  );
}

export function RevisionContratoPdf({ empresa, obraNombre, revision }: RevisionContratoPdfProps) {
  let n = 0;
  const num = () => String(++n).padStart(2, "0");

  const documentos = revision.documentos;
  const riesgos = revision.riesgos ?? [];
  const vigentes = ordenarRiesgos(riesgos.filter((r) => r.estado !== "descartado"));
  const descartados = riesgos.length - vigentes.length;
  const conflictos = (revision.conflictos ?? []).filter((c) => c.estado !== "descartado");
  const penalidades = revision.penalidades ?? [];
  const noEncontrado = revision.noEncontrado ?? [];
  const impacto = revision.impacto;
  const ver = revision.resumenVerificacion;
  const noVerif = revision.analizada ? contarNoVerificadasVigentes(revision) : 0;
  const porSeveridad = { alta: 0, media: 0, baja: 0 };
  for (const r of vigentes) porSeveridad[r.severidad]++;
  const dc = revision.datosContrato;

  return (
    <DocumentoObraPro
      tipo="Licitaciones y contratos · Revisión asistida"
      titulo="Informe de revisión de contrato"
      subtitulo={revision.titulo}
      empresa={empresa}
      codigo={revision.trazabilidad?.entradasHash ? revision.trazabilidad.entradasHash.slice(0, 10).toUpperCase() : undefined}
    >
      <Aviso titulo="Generado con ayuda de IA — no es asesoría legal">
        {AVISO_IA} {AVISO_NO_ASESORIA}
      </Aviso>

      <Seccion numero={num()} titulo="Datos de la revisión">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Obra / proyecto", valor: obraNombre ?? NO_DEFINIDO, span: 2 },
            { etiqueta: "Estado del informe", valor: ESTADO[revision.estado], span: 2 },
            { etiqueta: "Documentos", valor: String(documentos.length) },
            { etiqueta: "Analizado el", valor: fechaHora(revision.trazabilidad?.creadoEn) },
            { etiqueta: "Versión del asistente", valor: revision.trazabilidad?.versionPrompt ?? NO_DEFINIDO, span: 2 },
          ]}
        />
      </Seccion>

      {revision.estado !== "emitido" ? (
        <Aviso titulo="Documento no emitido">
          Este informe está en estado «{ESTADO[revision.estado].toLowerCase()}». No es definitivo hasta que una persona lo revise y lo apruebe.
        </Aviso>
      ) : null}

      {!revision.analizada ? (
        <Aviso titulo="Sin análisis">Los documentos aún no se han analizado: este informe solo lista los documentos cargados.</Aviso>
      ) : null}

      <Seccion numero={num()} titulo="Documentos revisados" nota={`${documentos.length}`}>
        {documentos.length === 0 ? (
          <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>No hay documentos cargados.</Text>
        ) : (
          <Tabla
            columnas={[
              { titulo: "Id", ancho: 1, mono: true },
              { titulo: "Documento", ancho: 5 },
              { titulo: "Rol", ancho: 3 },
              { titulo: "Págs.", ancho: 1, alinear: "right", mono: true },
              { titulo: "Situación", ancho: 4 },
            ]}
            filas={documentos.map((d) => [
              d.id,
              d.nombre,
              ETIQUETA_ROL[d.rol],
              d.origen === "texto" ? `${d.paginas} secc.` : String(d.paginas),
              d.excluido
                ? `NO analizado: ${d.motivoExclusion ?? "sin texto extraíble"}`
                : d.paginasSinTexto.length > 0
                  ? `Analizado; ${d.paginasSinTexto.length} pág. sin texto`
                  : "Analizado",
            ])}
          />
        )}
        {revision.cobertura && revision.cobertura.metodo === "seleccion_relevante" ? (
          <Text style={{ fontSize: 7.4, color: COLOR_DOC.negativo, marginTop: 5 }}>
            Cobertura parcial: se analizaron {revision.cobertura.paginasAnalizadas} de {revision.cobertura.paginasTotales} páginas. Lo declarado «no está en el documento» vale solo para las páginas analizadas.
          </Text>
        ) : null}
      </Seccion>

      {revision.analizada ? (
        <>
          <Seccion numero={num()} titulo="Resumen">
            <Datos
              columnas={4}
              items={[
                { etiqueta: "Riesgos altos", valor: String(porSeveridad.alta) },
                { etiqueta: "Riesgos medios", valor: String(porSeveridad.media) },
                { etiqueta: "Riesgos bajos", valor: String(porSeveridad.baja) },
                { etiqueta: "Conflictos entre documentos", valor: String(conflictos.length) },
                { etiqueta: "Citas verificadas", valor: ver ? `${ver.verificadas} de ${ver.total}` : NO_DEFINIDO },
                { etiqueta: "Citas NO verificadas", valor: ver ? String(ver.noVerificadas) : NO_DEFINIDO },
                { etiqueta: "Temas no encontrados", valor: String(noEncontrado.length) },
                { etiqueta: "Riesgos descartados", valor: String(descartados) },
              ]}
            />
            {noVerif > 0 ? (
              <Text style={{ fontSize: 7.6, color: COLOR_DOC.negativo, marginTop: 5 }}>
                Atención: {noVerif} cita(s) vigentes no pudieron verificarse contra el texto del documento. Se muestran marcadas «NO VERIFICADA»; compruébelas en el original.
              </Text>
            ) : null}
          </Seccion>

          {dc?.montoContrato || dc?.plazoContractual ? (
            <Seccion numero={num()} titulo="Datos del contrato (según los documentos)">
              {dc.montoContrato ? (
                <View wrap={false} style={{ marginBottom: 4 }}>
                  <Text style={{ fontSize: 8.3 }}>
                    Monto del contrato: {formatearMonto(dc.montoContrato.valor, dc.montoContrato.unidad)} <Text style={{ color: COLOR_DOC.gris }}>(«{dc.montoContrato.texto}»)</Text>
                  </Text>
                  <Cita cita={dc.montoContrato.cita} documentos={documentos} />
                </View>
              ) : null}
              {dc.plazoContractual ? (
                <View wrap={false}>
                  <Text style={{ fontSize: 8.3 }}>
                    Plazo de ejecución: {dc.plazoContractual.dias !== null ? `${dc.plazoContractual.dias} días` : "no determinado"}
                    {dc.plazoContractual.tipoDias === "corridos" ? " corridos" : dc.plazoContractual.tipoDias === "habiles" ? " hábiles" : ""}{" "}
                    <Text style={{ color: COLOR_DOC.gris }}>(«{dc.plazoContractual.texto}»)</Text>
                  </Text>
                  <Cita cita={dc.plazoContractual.cita} documentos={documentos} />
                </View>
              ) : null}
            </Seccion>
          ) : null}

          {penalidades.length > 0 ? (
            <Seccion numero={num()} titulo="Impacto de multas y penalidades" nota="Calculado por el sistema, no por el asistente">
              {impacto && impacto.exposicionMaximaPorUnidad.length > 0 ? (
                <Destacado
                  etiqueta="Exposición máxima por topes (referencial)"
                  valor={impacto.exposicionMaximaPorUnidad.map((u) => formatearMonto(u.monto, u.unidad)).join("  +  ")}
                  nota={
                    (impacto.exposicionMaximaCLPReferencial !== null && impacto.exposicionMaximaPorUnidad.some((u) => u.unidad !== "CLP")
                      ? `≈ ${formatearMonto(impacto.exposicionMaximaCLPReferencial, "CLP")} con la UF/UTM del día. `
                      : "") +
                    "Suma de topes de cláusulas verificadas; pueden superponerse y no necesariamente se acumulan."
                  }
                />
              ) : null}
              {impacto && impacto.notas.length > 0 ? (
                <View style={{ marginTop: 4 }}>
                  {impacto.notas.map((t, i) => (
                    <Text key={i} style={{ fontSize: 7.4, color: COLOR_DOC.gris, marginBottom: 1 }}>• {t}</Text>
                  ))}
                </View>
              ) : null}
              {penalidades.map((p) => (
                <View key={p.parametro.id} wrap={false} style={{ marginTop: 8, paddingTop: 5, borderTopWidth: 0.5, borderTopColor: COLOR_DOC.linea }}>
                  <Text style={{ fontSize: 8.6, fontWeight: 700 }}>
                    {p.descripcion} <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.8, color: COLOR_DOC.gris }}>[{ETIQUETA_ESTADO_IMPACTO[p.impacto.estado].toUpperCase()}]</Text>
                  </Text>
                  <Text style={{ fontSize: 7.6, color: COLOR_DOC.gris, marginTop: 1 }}>Según el texto: {describirParametros(p.parametro)}</Text>
                  {describirImpacto(p.impacto).map((t, i) => (
                    <Text key={i} style={{ fontSize: 7.6, marginTop: 1 }}>• {t}</Text>
                  ))}
                  {p.ajustes.map((t, i) => (
                    <Text key={`a${i}`} style={{ fontSize: 7.2, color: COLOR_DOC.gris, marginTop: 1 }}>Ajuste: {t}</Text>
                  ))}
                  {!p.incluidaEnTotales ? (
                    <Text style={{ fontSize: 7.4, color: COLOR_DOC.negativo, marginTop: 1 }}>Fuera de los totales: {p.motivoExclusion}.</Text>
                  ) : null}
                  {p.impacto.escenarios.length > 0 && p.impacto.unidad ? (
                    <View style={{ marginTop: 4 }}>
                      <Tabla
                        columnas={[
                          { titulo: "Días de atraso", ancho: 2, mono: true },
                          { titulo: "Períodos", ancho: 1, alinear: "right", mono: true },
                          { titulo: "% de la base", ancho: 2, alinear: "right", mono: true },
                          { titulo: "Multa", ancho: 3, alinear: "right", mono: true },
                          { titulo: "Tope", ancho: 1, alinear: "center" },
                        ]}
                        filas={p.impacto.escenarios.map((e) => [
                          String(e.diasAtraso),
                          String(e.periodos),
                          formatearPorcentaje(e.porcentaje),
                          e.monto !== null ? formatearMonto(e.monto, p.impacto.unidad) : NO_DEFINIDO,
                          e.topeAplicado ? "Sí" : "No",
                        ])}
                      />
                    </View>
                  ) : null}
                  <Cita cita={p.cita} documentos={documentos} />
                </View>
              ))}
            </Seccion>
          ) : null}

          <Seccion numero={num()} titulo="Riesgos para el contratista" nota={`${vigentes.length}`}>
            {vigentes.length === 0 ? (
              <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>El análisis no registra riesgos vigentes.</Text>
            ) : (
              CATEGORIAS_RIESGO.filter((c) => vigentes.some((r) => r.categoria === c)).map((cat: CategoriaRiesgo) => (
                <View key={cat} style={{ marginBottom: 6 }}>
                  <Text style={{ fontFamily: FUENTE.mono, fontSize: 7.2, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, color: COLOR_DOC.gris, marginBottom: 2 }}>
                    {ETIQUETA_CATEGORIA[cat]}
                  </Text>
                  {vigentes
                    .filter((r) => r.categoria === cat)
                    .map((r) => {
                      const pen = r.impacto.penalidadId ? penalidades.find((p) => p.parametro.id === r.impacto.penalidadId) : undefined;
                      return (
                        <View key={r.id} wrap={false} style={{ paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: COLOR_DOC.linea }}>
                          <Text style={{ fontSize: 8.4, fontWeight: 700 }}>
                            <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.8, color: r.severidad === "alta" ? COLOR_DOC.negativo : COLOR_DOC.gris }}>
                              [{ETIQUETA_SEVERIDAD[r.severidad].toUpperCase()}]{" "}
                            </Text>
                            {r.titulo} <Text style={{ fontWeight: 400, color: COLOR_DOC.gris }}>· {r.clausula}</Text>
                          </Text>
                          <Text style={{ fontSize: 7.8, lineHeight: 1.45, marginTop: 1 }}>{r.descripcion}</Text>
                          {r.impacto.descripcion ? <Text style={{ fontSize: 7.6, color: COLOR_DOC.gris, marginTop: 1 }}>Impacto: {r.impacto.descripcion}</Text> : null}
                          {pen && pen.impacto.topeMonto !== null && pen.impacto.unidad ? (
                            <Text style={{ fontSize: 7.6, color: COLOR_DOC.gris, marginTop: 1 }}>
                              Tope calculado: {formatearMonto(pen.impacto.topeMonto, pen.impacto.unidad)}
                              {pen.impacto.diasHastaTope !== null ? ` · se alcanza a los ${pen.impacto.diasHastaTope} días de atraso` : ""}.
                            </Text>
                          ) : null}
                          {r.accionSugerida ? <Text style={{ fontSize: 7.6, marginTop: 1 }}>Acción sugerida: {r.accionSugerida}</Text> : null}
                          {r.editado ? <Text style={{ fontSize: 7, color: COLOR_DOC.gris, marginTop: 1 }}>Editado por una persona{r.severidadOriginal ? ` (severidad original: ${ETIQUETA_SEVERIDAD[r.severidadOriginal].toLowerCase()})` : ""}.</Text> : null}
                          {r.nota ? <Text style={{ fontSize: 7.4, marginTop: 1 }}>Nota: {r.nota}</Text> : null}
                          <Text style={{ fontSize: 6.8, color: COLOR_DOC.grisClaro, marginTop: 1 }}>Estado: {ETIQUETA_ESTADO_RIESGO[r.estado]}</Text>
                          <Cita cita={r.cita} documentos={documentos} />
                        </View>
                      );
                    })}
                </View>
              ))
            )}
            {descartados > 0 ? (
              <Text style={{ fontSize: 7.4, color: COLOR_DOC.gris, marginTop: 3 }}>{descartados} riesgo(s) descartado(s) por la persona que revisó no se incluyen.</Text>
            ) : null}
          </Seccion>

          <Seccion numero={num()} titulo="Conflictos entre documentos" nota={`${conflictos.length}`}>
            {conflictos.length === 0 ? (
              <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>El análisis no detectó contradicciones entre los documentos entregados.</Text>
            ) : (
              conflictos.map((c) => (
                <View key={c.id} wrap={false} style={{ paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: COLOR_DOC.linea }}>
                  <Text style={{ fontSize: 8.4, fontWeight: 700 }}>
                    <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.8, color: c.severidad === "alta" ? COLOR_DOC.negativo : COLOR_DOC.gris }}>[{ETIQUETA_SEVERIDAD[c.severidad].toUpperCase()}] </Text>
                    {c.tema}
                    {!c.entreDocumentos ? <Text style={{ fontWeight: 400, color: COLOR_DOC.gris }}> · dentro del mismo documento</Text> : null}
                  </Text>
                  <Text style={{ fontSize: 7.8, lineHeight: 1.45, marginTop: 1 }}>{c.descripcion}</Text>
                  <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.6, color: COLOR_DOC.gris, marginTop: 3 }}>LADO A</Text>
                  <Cita cita={c.citaA} documentos={documentos} />
                  <Text style={{ fontFamily: FUENTE.mono, fontSize: 6.6, color: COLOR_DOC.gris, marginTop: 3 }}>LADO B</Text>
                  <Cita cita={c.citaB} documentos={documentos} />
                  {c.accionSugerida ? <Text style={{ fontSize: 7.6, marginTop: 3 }}>Acción sugerida: {c.accionSugerida}</Text> : null}
                </View>
              ))
            )}
          </Seccion>

          <Seccion numero={num()} titulo="No está en los documentos" nota={`${noEncontrado.length}`}>
            {noEncontrado.length === 0 ? (
              <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>El asistente encontró todos los temas de la lista de revisión.</Text>
            ) : (
              <>
                <Text style={{ fontSize: 7.4, color: COLOR_DOC.gris, marginBottom: 3 }}>
                  Temas de la lista de revisión que el asistente no halló en los documentos analizados. «No está» no significa «no aplica»: conviene formular consulta si afecta la oferta.
                </Text>
                {noEncontrado.map((x, i) => (
                  <View key={i} wrap={false} style={{ marginBottom: 3 }}>
                    <Text style={{ fontSize: 8 }}>
                      • <Text style={{ fontWeight: 700 }}>{x.tema}</Text> <Text style={{ color: COLOR_DOC.gris }}>({ETIQUETA_CATEGORIA[x.categoria]})</Text>
                    </Text>
                    <Text style={{ fontSize: 7.4, color: COLOR_DOC.gris, marginLeft: 8 }}>{x.detalle}</Text>
                    {x.posiblesApariciones.length > 0 ? (
                      <Text style={{ fontSize: 7.2, color: COLOR_DOC.negativo, marginLeft: 8 }}>
                        Revisar: hay páginas que mencionan sus términos ({x.posiblesApariciones.map((a) => `${a.documento}, p. ${a.pagina}`).join("; ")}).
                      </Text>
                    ) : null}
                  </View>
                ))}
              </>
            )}
          </Seccion>

          {(revision.advertencias ?? []).length > 0 ? (
            <Seccion numero={num()} titulo="Advertencias del análisis">
              {(revision.advertencias ?? []).map((t, i) => (
                <Text key={i} style={{ fontSize: 7.8, marginBottom: 2, lineHeight: 1.4 }}>• {t}</Text>
              ))}
            </Seccion>
          ) : null}
        </>
      ) : null}

      <Aviso titulo="Aviso legal">
        {AVISO_IA} {AVISO_NO_ASESORIA}
      </Aviso>
    </DocumentoObraPro>
  );
}
