/**
 * Análisis de cargas — Cuadros del Anexo 18.4 (RIC N°18 6.2.3.2.1).
 * Figuras 18.4.1 a 18.4.5.
 */
import React from "react";
import { View, Text } from "@/lib/pdf/marca/componentes";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { ESTILOS_MEMORIA as S } from "./estilos";
import { BloqueSeccion } from "./componentesPdf";
import type { ElectricalMemoPayload } from "../ElectricalMemoGenerator";
import {
  cuadrosAnexo184,
  type Encabezado,
} from "@/lib/electrico/cuadroAnexo184";

export function SeccionAnexo184({ data }: { data: ElectricalMemoPayload }) {
  const audit = data.auditResult;

  if (!audit || audit.computedTablero.circuits.length === 0) {
    return (
      <View wrap={false} style={S.seccion}>
        <BloqueSeccion titulo="6.2.3.2.1 Análisis de cargas — Anexo 18.4">
          <Text style={S.parrafo}>No se ha definido el cuadro de cargas.</Text>
        </BloqueSeccion>
      </View>
    );
  }

  const alim = data.alimentadorData;
  const cuadros = cuadrosAnexo184({
    audit,
    tableros: data.tablerosAnexo184,
    alimentador: alim
      ? {
          desde: "Empalme",
          hasta: data.tablerosAnexo184?.tda || undefined,
          seccionFaseMm2: alim.seccionMm2,
          seccionNeutroMm2: alim.seccionMm2,
          seccionPEMm2: alim.seccionPEMm2,
          tipoAislacion: alim.conductorTipo,
          largoM: data.alimentadorLargoM,
          potenciaKw: alim.potenciaDemandadaW / 1000,
          proteccionA: alim.disyuntorAmp,
          caidaV: (alim.voltageDropPct / 100) * (alim.fases === 3 ? 380 : 220),
          ducto: alim.ductoNominalMm != null ? `Ø ${alim.ductoNominalMm} mm` : undefined,
        }
      : undefined,
  });

  const ids = (encabezados: Encabezado[]) =>
    encabezados.flatMap((e) => (e.tipo === "simple" ? [e.id] : e.hijos.map((h) => h.id)));

  const resumen = cuadros.resumenCargas;
  const alimentadores = cuadros.resumenAlimentadores;

  return (
    <View wrap>
      <BloqueSeccion titulo="6.2.3.2.1 Análisis de cargas — Anexo 18.4" />

      {/* Cuadros por figura (18.4.1, 18.4.2, 18.4.3) */}
      {cuadros.cuadros.map((cuadro) => {
        if (cuadro.filas.length === 0) return null;
        const columnas = ids(cuadro.encabezados);
        return (
          <View key={cuadro.figura} wrap={false} style={{ marginVertical: 6 }}>
            <Text style={S.subseccionTitulo}>
              {`${cuadro.titulo} (FIGURA ${cuadro.figura})`}
            </Text>
            <View style={S.tabla}>
              {/* Cabecera */}
              <View style={S.tablaCabecera}>
                {cuadro.columnaTablero ? (
                  <Text style={[S.tablaCeldaCabecera, { width: 44 }]}>
                    {cuadro.columnaTablero}
                  </Text>
                ) : null}
                {cuadro.encabezados.map((e, idx) =>
                  e.tipo === "simple" ? (
                    <Text key={idx} style={[S.tablaCeldaCabecera, { flex: 1 }]}>
                      {e.titulo}
                    </Text>
                  ) : (
                    e.hijos.map((h, hIdx) => (
                      <Text key={`${idx}-${hIdx}`} style={[S.tablaCeldaCabecera, { flex: 1 }]}>
                        {`${e.titulo} ${h.titulo}`}
                      </Text>
                    ))
                  ),
                )}
              </View>

              {/* Filas */}
              {cuadro.filas.map((f, fIdx) => (
                <View key={fIdx} style={S.tablaFila}>
                  {fIdx === 0 && cuadro.columnaTablero ? (
                    <Text
                      style={[
                        S.tablaCelda,
                        { width: 44, fontWeight: 700, backgroundColor: C.papel },
                      ]}
                    >
                      {cuadro.designacion}
                    </Text>
                  ) : cuadro.columnaTablero ? (
                    <Text
                      style={[
                        S.tablaCelda,
                        { width: 44, backgroundColor: C.papel, color: "transparent" },
                      ]}
                    >
                      {" "}
                    </Text>
                  ) : null}
                  {columnas.map((colId) => (
                    <Text key={colId} style={[S.tablaCelda, { flex: 1 }]}>
                      {f.celdas[colId] ?? ""}
                    </Text>
                  ))}
                </View>
              ))}

              {/* Fila Total */}
              <View style={S.tablaFilaTotal}>
                {cuadro.columnaTablero ? (
                  <Text style={[S.tablaCeldaTotal, { width: 44 }]}>TOTAL</Text>
                ) : null}
                {columnas.map((colId, cIdx) => (
                  <Text key={colId} style={[S.tablaCeldaTotal, { flex: 1 }]}>
                    {!cuadro.columnaTablero && cIdx === 0
                      ? "TOTAL"
                      : cuadro.total[colId] ?? ""}
                  </Text>
                ))}
              </View>
            </View>
            {cuadro.nota ? <Text style={S.nota}>{cuadro.nota}</Text> : null}
          </View>
        );
      })}

      {/* Figura 18.4.4 — Cuadro Resumen de Cargas */}
      <View wrap={false} style={{ marginVertical: 6 }}>
        <Text style={S.subseccionTitulo}>CUADRO RESUMEN DE CARGAS (FIGURA 18.4.4)</Text>
        {!resumen.exigible ? (
          <Text style={S.nota}>
            RIC N°18 6.3.17 lo exige cuando hay más de un cuadro de carga; aquí se incluye como
            referencia.
          </Text>
        ) : null}
        <View style={S.tabla}>
          <View style={S.tablaCabecera}>
            {resumen.bloques.map((b, bIdx) => (
              <React.Fragment key={bIdx}>
                <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>
                  {`${b.tablero} DESIGNACIÓN`}
                </Text>
                <Text style={[S.tablaCeldaCabecera, { width: 55 }]}>{b.etiquetaCantidad}</Text>
                <Text style={[S.tablaCeldaCabecera, { width: 65 }]}>POTENCIA kW</Text>
              </React.Fragment>
            ))}
          </View>
          {Array.from({ length: Math.max(1, ...resumen.bloques.map((b) => b.filas.length)) }).map(
            (_, rIdx) => (
              <View key={rIdx} style={S.tablaFila}>
                {resumen.bloques.map((b, bIdx) => {
                  const f = b.filas[rIdx];
                  return (
                    <React.Fragment key={bIdx}>
                      <Text style={[S.tablaCelda, { flex: 1 }]}>{f?.designacion ?? ""}</Text>
                      <Text style={[S.tablaCelda, { width: 55 }]}>
                        {f ? String(f.cantidad) : ""}
                      </Text>
                      <Text style={[S.tablaCelda, { width: 65 }]}>
                        {f ? f.potenciaKw.toFixed(2) : ""}
                      </Text>
                    </React.Fragment>
                  );
                })}
              </View>
            ),
          )}
          <View style={S.tablaFilaTotal}>
            {resumen.bloques.map((b, bIdx) => (
              <React.Fragment key={bIdx}>
                <Text style={[S.tablaCeldaTotal, { flex: 1 }]}>
                  {bIdx === 0 ? "TOTALES" : ""}
                </Text>
                <Text style={[S.tablaCeldaTotal, { width: 55 }]}>
                  {String(b.totales.cantidad)}
                </Text>
                <Text style={[S.tablaCeldaTotal, { width: 65 }]}>
                  {b.totales.potenciaKw.toFixed(2)}
                </Text>
              </React.Fragment>
            ))}
          </View>
        </View>
        <Text style={[S.subseccionTitulo, { marginTop: 4 }]}>
          {`POTENCIA TOTAL: ${resumen.potenciaTotalKw.toFixed(2)} kW`}
        </Text>
      </View>

      {/* Figura 18.4.5 — Cuadro de Resumen de Alimentadores */}
      <View wrap={false} style={{ marginVertical: 6 }}>
        <Text style={S.subseccionTitulo}>
          CUADRO DE RESUMEN DE ALIMENTADORES (FIGURA 18.4.5)
        </Text>
        {alimentadores.filas.length === 0 ? (
          <Text style={S.parrafo}>
            No se declaró el alimentador: declarar su largo y secciones para completar este cuadro.
          </Text>
        ) : (
          <View style={S.tabla}>
            <View style={S.tablaCabecera}>
              {alimentadores.encabezados.map((e, idx) =>
                e.tipo === "simple" ? (
                  <Text key={idx} style={[S.tablaCeldaCabecera, { flex: 1 }]}>
                    {e.titulo}
                  </Text>
                ) : (
                  e.hijos.map((h, hIdx) => (
                    <Text key={`${idx}-${hIdx}`} style={[S.tablaCeldaCabecera, { flex: 1 }]}>
                      {`${e.titulo} ${h.titulo}`}
                    </Text>
                  ))
                ),
              )}
            </View>
            {alimentadores.filas.map((f, rIdx) => (
              <View key={rIdx} style={S.tablaFila}>
                {ids(alimentadores.encabezados).map((colId) => (
                  <Text key={colId} style={[S.tablaCelda, { flex: 1 }]}>
                    {f[colId] ?? ""}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
