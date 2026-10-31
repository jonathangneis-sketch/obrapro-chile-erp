/**
 * Diagrama unilineal, cajetín, simbología, criterio del PE y firmas (RIC N°18 6.3 / N°06).
 */
import React from "react";
import { View, Text, Image, Svg, Rect, Line, Circle, G } from "@/lib/pdf/marca/componentes";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { ESTILOS_MEMORIA as S } from "./estilos";
import { BloqueSeccion } from "./componentesPdf";
import type { ElectricalMemoPayload } from "../ElectricalMemoGenerator";
import { camposCajetin } from "@/lib/electrico/cajetin";
import {
  FUENTE_SIMBOLOGIA,
  NOTA_SIMBOLOGIA,
  simbologiaUsada,
} from "@/lib/electrico/simbologia";
import { criterioPE, FUENTE_PE, NOTA_CRITERIO_PE } from "@/lib/electrico/criterioPE";
import { entradaUnilinealDesdeAuditoria } from "@/lib/electrico/unilineal";

export function SeccionUnilineal({ data }: { data: ElectricalMemoPayload }) {
  const audit = data.auditResult;
  const circuits = audit?.computedTablero.circuits ?? [];
  const entrada = audit ? entradaUnilinealDesdeAuditoria(audit, {}) : null;

  const campos = camposCajetin({
    proyecto: data.projectName,
    propietario: data.propietario?.nombre,
    profesional: data.profesional?.nombre,
    registro: data.profesional?.reg,
    fecha: data.date,
  });

  return (
    <View wrap>
      {/* 1. Diagrama Unilineal */}
      <BloqueSeccion titulo="Diagrama unilineal (RIC N°18 6.3.15)">
        {data.unilinealDataUri ? (
          <View style={{ marginVertical: 6, alignItems: "center" }}>
            <Image
              src={data.unilinealDataUri}
              style={{ width: 480, height: 180, objectFit: "contain" }}
            />
          </View>
        ) : circuits.length > 0 ? (
          <View wrap={false} style={{ marginVertical: 8, padding: 8, borderWidth: 0.6, borderColor: C.linea }}>
            <Text style={{ fontFamily: "Sora", fontWeight: 700, fontSize: 8.5, textAlign: "center", marginBottom: 6 }}>
              Anexo 18.5: diagrama unilineal (generado automáticamente)
            </Text>
            {/* Esquema SVG */}
            <Svg width="480" height="150" viewBox="0 0 480 150">
              {/* Empalme */}
              <Rect x="190" y="5" width="100" height="35" stroke={C.tinta} strokeWidth="0.8" fill={C.papel} />
              {/* Medidor */}
              <Rect x="235" y="15" width="12" height="12" stroke={C.tinta} strokeWidth="0.8" fill={C.blanco} />
              <Line x1="241" y1="27" x2="241" y2="40" stroke={C.tinta} strokeWidth="0.8" />
              <Circle cx="241" cy="44" r="2.5" stroke={C.tinta} strokeWidth="0.8" fill={C.blanco} />
              {/* Alimentador a TDA */}
              <Line x1="241" y1="47" x2="241" y2="65" stroke={C.tinta} strokeWidth="1" />
              {/* TDA Caja */}
              <Rect x="10" y="65" width="460" height="75" stroke={C.tinta} strokeWidth="1" fill={C.papel} />
              {/* Barra de distribucion */}
              <Line x1="25" y1="85" x2="455" y2="85" stroke={C.tinta} strokeWidth="2" />
              {/* Bajadas de circuitos */}
              {circuits.slice(0, 8).map((c, idx) => {
                const x = 40 + idx * 52;
                return (
                  <G key={c.id}>
                    <Line x1={x} y1="85" x2={x} y2="98" stroke={C.tinta} strokeWidth="0.8" />
                    <Circle cx={x} cy="102" r="2" stroke={C.tinta} strokeWidth="0.8" fill={C.blanco} />
                    <Line x1={x} y1="104" x2={x} y2="118" stroke={C.tinta} strokeWidth="0.8" />
                    <Circle cx={x} cy="122" r="2" stroke={C.tinta} strokeWidth="0.8" fill={C.tinta} />
                  </G>
                );
              })}
            </Svg>
            <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: 4 }}>
              {circuits.slice(0, 8).map((c) => (
                <View key={c.id} style={{ width: 52, alignItems: "center" }}>
                  <Text style={{ fontSize: 5.8, fontWeight: 700 }}>{c.name || c.id}</Text>
                  <Text style={{ fontSize: 5.5, color: C.gris }}>{`${c.disyuntorAmp}A · ${c.type}`}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </BloqueSeccion>

      {/* 2. Cajetín del Unilineal */}
      <View wrap={false} style={{ marginVertical: 6 }}>
        <Text style={S.subseccionTitulo}>Cajetín de rotulación de lámina</Text>
        <View style={[S.tabla, { flexDirection: "row", flexWrap: "wrap" }]}>
          {campos.map((c, i) => (
            <View
              key={i}
              style={{
                width: "50%",
                flexDirection: "row",
                borderRightWidth: 0.6,
                borderBottomWidth: 0.6,
                borderColor: C.linea,
                padding: 3,
              }}
            >
              <Text style={{ fontFamily: "JetBrains Mono", fontSize: 6.2, fontWeight: 700, width: 75 }}>
                {`${c.etiqueta}: `}
              </Text>
              <Text style={{ fontSize: 6.8, flex: 1 }}>{c.valor || "Sin registro"}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 3. Simbología del unilineal */}
      {entrada ? (
        <View wrap={false} style={{ marginVertical: 6 }}>
          <Text style={S.subseccionTitulo}>
            {`Simbología del esquema unilineal (${FUENTE_SIMBOLOGIA})`}
          </Text>
          <View style={S.tabla}>
            <View style={S.tablaCabecera}>
              <Text style={[S.tablaCeldaCabecera, { width: 30 }]}>#</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 140 }]}>REPRESENTACIÓN</Text>
              <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>SIGNIFICADO</Text>
            </View>
            {simbologiaUsada(entrada).map((sm, i) => (
              <View key={i} style={S.tablaFila}>
                <Text style={[S.tablaCelda, { width: 30 }]}>{String(i + 1)}</Text>
                <Text style={[S.tablaCelda, { width: 140, fontFamily: "JetBrains Mono" }]}>
                  {sm.representacion}
                </Text>
                <Text style={[S.tablaCelda, { flex: 1 }]}>{sm.significado}</Text>
              </View>
            ))}
          </View>
          <Text style={S.nota}>{NOTA_SIMBOLOGIA}</Text>
        </View>
      ) : null}

      {/* 4. Conductor de protección (PE) por circuito */}
      {circuits.length > 0 ? (
        <View wrap style={{ marginVertical: 6 }}>
          <Text minPresenceAhead={40} style={S.subseccionTitulo}>
            {`Conductor de protección (PE) por circuito (${FUENTE_PE})`}
          </Text>
          <View style={S.tabla} wrap>
            <View fixed style={S.tablaCabecera}>
              <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>CIRCUITO</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 70 }]}>FASE (MM²)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 70 }]}>PE (MM²)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 130 }]}>CRITERIO</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 70 }]}>ESTADO</Text>
            </View>
            {circuits.map((c) => {
              const k = criterioPE(c.sectionMm2);
              return (
                <View key={c.id} wrap={false} style={S.tablaFila}>
                  <Text style={[S.tablaCelda, { flex: 1 }]}>{c.name || c.id}</Text>
                  <Text style={[S.tablaCelda, { width: 70 }]}>{String(k.faseMm2)}</Text>
                  <Text style={[S.tablaCelda, { width: 70 }]}>{String(k.peMm2)}</Text>
                  <Text style={[S.tablaCelda, { width: 130 }]}>
                    {k.regla.replace(/≤/g, "<=")}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 70, fontWeight: 700 }]}>VERIFICAR</Text>
                </View>
              );
            })}
          </View>
          <Text style={S.nota}>{NOTA_CRITERIO_PE.replace(/≤/g, "<=")}</Text>
        </View>
      ) : null}

      {/* 5. Firma del instalador y propietario */}
      <View wrap={false} style={{ marginVertical: 8 }}>
        <Text style={S.subseccionTitulo}>Firma del instalador y propietario</Text>
        <Text style={S.parrafo}>
          El instalador autorizado que suscribe declara que el diseño, los cálculos matemáticos
          y las especificaciones técnicas presentadas en esta memoria explicativa se ajustan
          estrictamente a las exigencias normativas vigentes en el territorio nacional.
        </Text>
        <View style={{ flexDirection: "row", gap: 30, marginTop: 32 }}>
          {/* Instalador */}
          <View style={{ flex: 1, borderTopWidth: 0.8, borderTopColor: C.tinta, paddingTop: 4, alignItems: "center" }}>
            <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 8 }}>
              {data.profesional?.nombre || "Sin registro"}
            </Text>
            <Text style={{ fontSize: 6.8, color: C.gris, marginTop: 1 }}>
              Instalador Eléctrico Autorizado SEC
            </Text>
            <Text style={{ fontSize: 6.8, color: C.gris }}>
              {`Licencia Clase y N°: ${data.profesional?.reg || "Sin registro"}`}
            </Text>
            <Text style={{ fontSize: 6.8, color: C.gris }}>
              {`RUT: ${data.profesional?.rut || "Sin registro"}`}
            </Text>
          </View>
          {/* Propietario */}
          <View style={{ flex: 1, borderTopWidth: 0.8, borderTopColor: C.tinta, paddingTop: 4, alignItems: "center" }}>
            <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 8 }}>
              {data.propietario?.nombre || "Sin registro"}
            </Text>
            <Text style={{ fontSize: 6.8, color: C.gris, marginTop: 1 }}>
              Propietario / Mandante
            </Text>
            <Text style={{ fontSize: 6.8, color: C.gris }}>
              {`RUT: ${data.propietario?.rut || "Sin registro"}`}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
