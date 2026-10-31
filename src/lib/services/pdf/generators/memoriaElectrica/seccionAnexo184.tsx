/**
 * Análisis de cargas — Cuadros del Anexo 18.4 (RIC N°18 6.2.3.2.1).
 * Figuras 18.4.1 a 18.4.5.
 *
 * Renderizado en orientación horizontal (Landscape, ancho 720 pt).
 * Encabezados de doble fila con celdas simples de altura completa (28 pt)
 * y columnas de grupo con celda superior padre y celdas inferiores hijas.
 * Sin repeticiones ni concatenaciones de rótulos.
 *
 * Tablas con paginación limpia:
 *   - Encabezados repetidos con `fixed` al paginar tablas largas.
 *   - Filas atómicas con `wrap={false}`.
 *   - Resumen de cargas (18.4.4) dividido en filas de hasta 3 tableros (máx 720 pt).
 */
import React from "react";
import { View, Text } from "@/lib/pdf/marca/componentes";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { ESTILOS_MEMORIA as S } from "./estilos";
import type { ElectricalMemoPayload } from "../ElectricalMemoGenerator";
import {
  cuadrosAnexo184,
  type BloqueResumenCargas,
  type Encabezado,
} from "@/lib/electrico/cuadroAnexo184";
import { ANCHOS_1845, obtenerMapaAnchos } from "./anchosAnexo184";

export function SeccionAnexo184({ data }: { data: ElectricalMemoPayload }) {
  const audit = data.auditResult;

  if (!audit || audit.computedTablero.circuits.length === 0) {
    return (
      <View wrap={false} style={S.seccion}>
        <Text minPresenceAhead={30} style={S.tituloNivel1}>
          6.2.3.2.1 Análisis de cargas — Cuadros del Anexo 18.4 (RIC N°18 6.2.3.2.1)
        </Text>
        <Text style={S.parrafo}>No se ha definido el cuadro de cargas.</Text>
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

  // Si hay más de 3 tableros en el resumen, se dividen en filas de hasta 3 bloques (3 × 240 = 720 pt)
  const filasBloques: BloqueResumenCargas[][] = [];
  for (let i = 0; i < resumen.bloques.length; i += 3) {
    filasBloques.push(resumen.bloques.slice(i, i + 3));
  }

  const renderTablaBloques = (grupoBloques: BloqueResumenCargas[], gIdx: number) => {
    const anchoGrupo = grupoBloques.length * 240;
    return (
      <View
        key={gIdx}
        style={[
          S.tabla,
          { width: anchoGrupo, alignSelf: "flex-start", marginBottom: 6 },
        ]}
        wrap={false}
      >
        <View style={[S.tablaCabeceraDosFilas, { width: anchoGrupo }]}>
          {grupoBloques.map((b, bIdx) => (
            <View key={bIdx} style={[S.tablaColumnaGrupo, { width: 240 }]}>
              <View style={[S.tablaCeldaGrupoPadre, { width: 240 }]}>
                <Text style={S.tablaTextoCabecera}>{` ${b.tablero} `}</Text>
              </View>
              <View style={[S.tablaFilaGrupoHijos, { width: 240 }]}>
                <View style={[S.tablaCeldaGrupoHijo, { width: 85 }]}>
                  <Text style={S.tablaTextoCabecera}> DESIGNACIÓN </Text>
                </View>
                <View style={[S.tablaCeldaGrupoHijo, { width: 95 }]}>
                  <Text style={S.tablaTextoCabecera}>{` ${b.etiquetaCantidad} `}</Text>
                </View>
                <View style={[S.tablaCeldaGrupoHijo, { width: 60 }]}>
                  <Text style={S.tablaTextoCabecera}> POTENCIA kW </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
        {Array.from({ length: Math.max(1, ...grupoBloques.map((b) => b.filas.length)) }).map(
          (_, rIdx) => (
            <View key={rIdx} wrap={false} style={[S.tablaFila, { width: anchoGrupo }]}>
              {grupoBloques.map((b, bIdx) => {
                const f = b.filas[rIdx];
                return (
                  <React.Fragment key={bIdx}>
                    <Text style={[S.tablaCelda, { width: 85 }]}>
                      {f?.designacion ?? ""}
                    </Text>
                    <Text style={[S.tablaCelda, { width: 95, textAlign: "center" }]}>
                      {f ? String(f.cantidad) : ""}
                    </Text>
                    <Text style={[S.tablaCelda, { width: 60, textAlign: "right" }]}>
                      {f ? f.potenciaKw.toFixed(2) : ""}
                    </Text>
                  </React.Fragment>
                );
              })}
            </View>
          ),
        )}
        <View wrap={false} style={[S.tablaFilaTotal, { width: anchoGrupo }]}>
          {grupoBloques.map((b, bIdx) => (
            <React.Fragment key={bIdx}>
              <Text style={[S.tablaCeldaTotal, { width: 85 }]}>
                TOTALES
              </Text>
              <Text style={[S.tablaCeldaTotal, { width: 95, textAlign: "center" }]}>
                {String(b.totales.cantidad)}
              </Text>
              <Text style={[S.tablaCeldaTotal, { width: 60, textAlign: "right" }]}>
                {b.totales.potenciaKw.toFixed(2)}
              </Text>
            </React.Fragment>
          ))}
        </View>
      </View>
    );
  };

  return (
    <View wrap>
      <Text minPresenceAhead={30} style={S.tituloNivel1}>
        6.2.3.2.1 Análisis de cargas — Cuadros del Anexo 18.4 (RIC N°18 6.2.3.2.1)
      </Text>

      {/* Cuadros por figura (18.4.1, 18.4.2, 18.4.3) */}
      {cuadros.cuadros.map((cuadro) => {
        if (cuadro.filas.length === 0) return null;
        const anchos = obtenerMapaAnchos(cuadro.figura);
        const columnas = ids(cuadro.encabezados);

        return (
          <View key={cuadro.figura} wrap style={{ marginVertical: 6 }}>
            <Text minPresenceAhead={30} style={S.tituloNivel2}>
              {`${cuadro.titulo} (FIGURA ${cuadro.figura})`}
            </Text>
            <View style={S.tabla} wrap>
              {/* Cabecera repetida en cada página si la tabla se extiende */}
              <View fixed style={S.tablaCabeceraDosFilas}>
                {cuadro.columnaTablero ? (
                  <View style={[S.tablaCeldaCabeceraSimple, { width: anchos.tablero }]}>
                    <Text style={S.tablaTextoCabecera}>{` ${cuadro.columnaTablero} `}</Text>
                  </View>
                ) : null}

                {cuadro.encabezados.map((e, idx) => {
                  if (e.tipo === "simple") {
                    return (
                      <View key={e.id} style={[S.tablaCeldaCabeceraSimple, { width: anchos[e.id] }]}>
                        <Text style={S.tablaTextoCabecera}>{` ${e.titulo} `}</Text>
                      </View>
                    );
                  }
                  const anchoGrupo = e.hijos.reduce(
                    (sum, h) => sum + (anchos[h.id] ?? 0),
                    0,
                  );
                  return (
                    <View key={idx} style={[S.tablaColumnaGrupo, { width: anchoGrupo }]}>
                      <View style={[S.tablaCeldaGrupoPadre, { width: anchoGrupo }]}>
                        <Text style={S.tablaTextoCabecera}>{` ${e.titulo} `}</Text>
                      </View>
                      <View style={[S.tablaFilaGrupoHijos, { width: anchoGrupo }]}>
                        {e.hijos.map((h) => (
                          <View
                            key={h.id}
                            style={[S.tablaCeldaGrupoHijo, { width: anchos[h.id] }]}
                          >
                            <Text style={S.tablaTextoCabecera}>{` ${h.titulo} `}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Filas de datos individuales atómicas */}
              {cuadro.filas.map((f, fIdx) => (
                <View key={fIdx} wrap={false} style={S.tablaFila}>
                  {fIdx === 0 && cuadro.columnaTablero ? (
                    <Text
                      style={[
                        S.tablaCelda,
                        {
                          width: anchos.tablero,
                          fontWeight: 700,
                          backgroundColor: C.papel,
                          textAlign: "center",
                        },
                      ]}
                    >
                      {cuadro.designacion}
                    </Text>
                  ) : cuadro.columnaTablero ? (
                    <Text
                      style={[
                        S.tablaCelda,
                        { width: anchos.tablero, backgroundColor: C.papel, color: "transparent" },
                      ]}
                    >
                      {" "}
                    </Text>
                  ) : null}
                  {columnas.map((colId) => (
                    <Text
                      key={colId}
                      style={[
                        S.tablaCelda,
                        {
                          width: anchos[colId],
                          textAlign: colId === "ubicacion" ? "left" : "center",
                        },
                      ]}
                    >
                      {f.celdas[colId] ?? ""}
                    </Text>
                  ))}
                </View>
              ))}

              {/* Fila Total */}
              <View wrap={false} style={S.tablaFilaTotal}>
                {cuadro.columnaTablero ? (
                  <Text style={[S.tablaCeldaTotal, { width: anchos.tablero, textAlign: "center" }]}>
                    TOTAL
                  </Text>
                ) : null}
                {columnas.map((colId, cIdx) => (
                  <Text
                    key={colId}
                    style={[
                      S.tablaCeldaTotal,
                      {
                        width: anchos[colId],
                        textAlign: colId === "ubicacion" ? "left" : "center",
                      },
                    ]}
                  >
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

      {/* Figura 18.4.4 — Cuadro Resumen de Cargas (agrupado en filas de hasta 3 bloques) */}
      <View wrap style={{ marginVertical: 6 }}>
        <View wrap={false}>
          <Text style={S.tituloNivel2}>
            CUADRO RESUMEN DE CARGAS (FIGURA 18.4.4)
          </Text>
          {!resumen.exigible ? (
            <Text style={S.nota}>
              RIC N°18 6.3.17 lo exige cuando hay más de un cuadro de carga; aquí se incluye como
              referencia.
            </Text>
          ) : null}
          {filasBloques[0] ? renderTablaBloques(filasBloques[0], 0) : null}
        </View>
        {filasBloques.slice(1).map((grupoBloques, gIdx) => renderTablaBloques(grupoBloques, gIdx + 1))}
        <Text style={[S.tituloNivel2, { marginTop: 4 }]}>
          {`POTENCIA TOTAL: ${resumen.potenciaTotalKw.toFixed(2)} kW`}
        </Text>
      </View>

      {/* Figura 18.4.5 — Cuadro de Resumen de Alimentadores */}
      <View wrap={false} minPresenceAhead={70} style={{ marginVertical: 6 }}>
        <Text minPresenceAhead={60} style={S.tituloNivel2}>
          CUADRO DE RESUMEN DE ALIMENTADORES (FIGURA 18.4.5)
        </Text>
        {alimentadores.filas.length === 0 ? (
          <Text style={S.parrafo}>
            No se declaró el alimentador: declarar su largo y secciones para completar este cuadro.
          </Text>
        ) : (
          <View style={S.tabla} wrap>
            <View fixed style={S.tablaCabeceraDosFilas}>
              {alimentadores.encabezados.map((e, idx) => {
                if (e.tipo === "simple") {
                  return (
                    <View
                      key={e.id}
                      style={[S.tablaCeldaCabeceraSimple, { width: ANCHOS_1845[e.id] }]}
                    >
                      <Text style={S.tablaTextoCabecera}>{` ${e.titulo} `}</Text>
                    </View>
                  );
                }
                const anchoGrupo = e.hijos.reduce(
                  (sum, h) => sum + (ANCHOS_1845[h.id] ?? 0),
                  0,
                );
                return (
                  <View key={idx} style={[S.tablaColumnaGrupo, { width: anchoGrupo }]}>
                    <View style={[S.tablaCeldaGrupoPadre, { width: anchoGrupo }]}>
                      <Text style={S.tablaTextoCabecera}>{` ${e.titulo} `}</Text>
                    </View>
                    <View style={[S.tablaFilaGrupoHijos, { width: anchoGrupo }]}>
                      {e.hijos.map((h) => (
                        <View
                          key={h.id}
                          style={[S.tablaCeldaGrupoHijo, { width: ANCHOS_1845[h.id] }]}
                        >
                          <Text style={S.tablaTextoCabecera}>{` ${h.titulo} `}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
            {alimentadores.filas.map((f, rIdx) => (
              <View key={rIdx} wrap={false} style={S.tablaFila}>
                {ids(alimentadores.encabezados).map((colId) => (
                  <Text
                    key={colId}
                    style={[S.tablaCelda, { width: ANCHOS_1845[colId], textAlign: "center" }]}
                  >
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
