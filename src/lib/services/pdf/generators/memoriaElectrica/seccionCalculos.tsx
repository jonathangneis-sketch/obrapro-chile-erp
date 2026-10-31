/**
 * Capítulo 6.2.3 Cálculos justificativos (RIC N°18 6.2.3).
 * Alimentador, caída de tensión, protecciones e Icu, canalizaciones, puesta a tierra.
 */
import React from "react";
import { View, Text } from "@/lib/pdf/marca/componentes";
import { ESTILOS_MEMORIA as S } from "./estilos";
import { BloqueSeccion } from "./componentesPdf";
import type { ElectricalMemoPayload } from "../ElectricalMemoGenerator";
import {
  LIMITE_CAIDA_TOTAL_PCT,
  LIMITE_CAIDA_TRAMO_PCT,
  verificarCaidaAcumulada,
} from "@/lib/electrico/pliegos/caidaTension";
import {
  etiquetaIcu,
  etiquetaMarcaModelo,
  normalizarProteccion,
  POR_DECLARAR,
  type ProteccionDeclarada,
} from "@/lib/electrico/protecciones";
import { contrastarIcu } from "@/lib/electrico/iccTablero";

export function textoPoderDeCorte(data: ElectricalMemoPayload): string {
  const g = data.proteccionGeneral;
  const declaradas = Object.values(data.protecciones ?? {}).filter(
    (p): p is ProteccionDeclarada => !!p && etiquetaIcu(p) !== `Icu ${POR_DECLARAR}`,
  ).length;
  const total = data.auditResult?.computedTablero.circuits.length ?? 0;
  const lineaG = g
    ? `• Interruptor general: ${etiquetaMarcaModelo(g)}, ${etiquetaIcu(g)}.`
    : `• Interruptor general: marca, modelo e Icu ${POR_DECLARAR}.`;
  const icc = data.icc;
  const lineaIcc = !icc
    ? "• Icc en el empalme: por declarar. La informa la empresa distribuidora; sin ella esta memoria no estima la Icc en el tablero."
    : `• ${icc.descripcion}`;
  let contraste = "";
  if (icc && data.auditResult) {
    const filas = [
      { nombre: "General", proteccion: g ?? normalizarProteccion(undefined, false) },
      ...data.auditResult.computedTablero.circuits.map((c) => ({
        nombre: c.name || c.id,
        proteccion:
          data.protecciones?.[c.id] ??
          normalizarProteccion(undefined, c.type === "ALUMBRADO"),
      })),
    ];
    const malas = contrastarIcu(icc, filas).filter((x) => x.estado === "insuficiente");
    if (malas.length > 0) {
      contraste = `\n• Icu insuficiente según la estimación en: ${malas.map((m) => m.nombre).join(", ")}. Reespecificar o coordinar con la protección aguas arriba (filiación) antes de tramitar el TE-1.`;
    } else if (icc.iccTableroKA !== null) {
      contraste = "\n• Los Icu declarados no son menores que la Icc estimada; es una estimación de apoyo: verificar con la Icc que informe la distribuidora.";
    }
  }
  return `El poder de corte (Icu) de cada protección lo declara el proyectista según el equipo que se instalará; esta memoria NO lo supone.
${lineaG}
• Protecciones de circuitos con Icu declarado: ${declaradas} de ${total}.
${lineaIcc}${contraste}
La Icc oficial en el punto de empalme la informa la empresa distribuidora; si es mayor que el Icu declarado de cualquier protección, esa protección debe reespecificarse antes de tramitar el TE-1.`;
}

export function SeccionCalculos({ data }: { data: ElectricalMemoPayload }) {
  const alim = data.alimentadorData;
  const audit = data.auditResult;

  let textoAlim = "";
  let textoCaida = "";
  let textoProt = "";
  let textoCanal = "";

  if (alim) {
    const v = alim.fases === 3 ? 380 : 220;
    const formulaI =
      alim.fases === 3 ? "Ib = P / (raiz(3) × V × cos(fi))" : "Ib = P / (V × cos(fi))";
    const calcI =
      alim.fases === 3
        ? `Ib = ${alim.potenciaDemandadaW} / (1.732 × 380 × 0.93) = ${alim.corrienteA.toFixed(2)} A`
        : `Ib = ${alim.potenciaDemandadaW} / (220 × 0.93) = ${alim.corrienteA.toFixed(2)} A`;
    const formulaV =
      alim.fases === 3
        ? "Caída = (raíz(3) × L × I × rho × cos(fi)) / S"
        : "Caída = (2 × L × I × rho) / S";

    textoAlim = `Para el cálculo del alimentador principal, se consideran los siguientes datos de diseño:
• Potencia Demandada: ${(alim.potenciaDemandadaW / 1000).toFixed(2)} kW
• Voltaje Nominal: ${v} V
• Factor de Potencia (cosφ): 0,93

A) Determinación de la Corriente de Diseño (Ib)
Fórmula: ${formulaI}
${calcI}

B) Selección de la Sección del Conductor por Capacidad de Transporte
De acuerdo a la Tabla 4.4 del Pliego RIC N°04, se selecciona un conductor libre de halógenos de sección ${alim.seccionMm2} mm².
Aplicando los factores de corrección por temperatura${alim.factorTemperatura !== undefined ? ` (ft = ${alim.factorTemperatura.toFixed(2)}, Tabla 4.7)` : ""} y agrupamiento${alim.factorAgrupamiento !== undefined ? ` (fn = ${alim.factorAgrupamiento.toFixed(2)}, Tabla 4.6)` : ""}, se obtiene una capacidad corregida (Iz) de ${alim.izCorregidaA.toFixed(2)} A. Largo del alimentador declarado: ${data.alimentadorLargoM ?? "por declarar"} m. Condiciones del cálculo: ${data.alimentadorCondiciones ? `${data.alimentadorCondiciones.temperaturaAmbC} °C y ${data.alimentadorCondiciones.numCondDucto} conductores con carga en el ducto${data.alimentadorCondiciones.declaradas ? " (declarados por el proyectista)" : " (valores de partida: no se declararon; verificar)"}` : "por declarar"}.
Evaluación: Iz (${alim.izCorregidaA.toFixed(2)} A) ${alim.izCorregidaA >= alim.corrienteA ? ">=" : "<"} Ib (${alim.corrienteA.toFixed(2)} A) -> ${alim.izCorregidaA >= alim.corrienteA ? "CUMPLE" : "NO CUMPLE"}.`;

    const acumulada = verificarCaidaAcumulada({
      caidaAlimentadorPct: alim.voltageDropPct,
      circuitos: (audit?.circuitResults ?? []).map((r) => ({
        id:
          audit?.computedTablero.circuits.find((c) => c.id === r.circuitId)?.name ||
          r.circuitId,
        caidaPct: r.voltageDropPercent,
      })),
    });
    const peor = acumulada.peor;
    const textoTotal =
      peor && peor.totalPct !== null
        ? `• Punto más desfavorable: ${peor.id} — alimentador ${alim.voltageDropPct.toFixed(2)} % + circuito ${(peor.caidaCircuitoPct ?? 0).toFixed(2)} % = ${peor.totalPct.toFixed(2)} % (máx. ${LIMITE_CAIDA_TOTAL_PCT} %): ${acumulada.estadoTotal === "cumple" ? "CUMPLE" : "NO CUMPLE"}.`
        : "• Caída total en el punto más desfavorable: VERIFICAR (sin circuitos finales calculados).";

    textoCaida = `RIC N°03 5.1.3: cada tramo hasta ${LIMITE_CAIDA_TRAMO_PCT} % de la tensión nominal y caída total en el punto más desfavorable hasta ${LIMITE_CAIDA_TOTAL_PCT} %.
• Resistividad del cobre (rho): 0,021 ohm·mm²/m (valor de servicio del motor; fuente por verificar)
• Fórmula: ${formulaV}
• Caída del alimentador: ${alim.voltageDropPct.toFixed(2)} % (máx. ${LIMITE_CAIDA_TRAMO_PCT} %): ${alim.cumpleVDrop ? "CUMPLE" : "NO CUMPLE"}
${textoTotal}`;

    textoProt = `Para garantizar la protección del alimentador frente a sobrecargas y cortocircuitos, se dimensiona el Disyuntor General respetando la inecuación de coordinación normativa: Ib <= In <= Iz
• ${alim.corrienteA.toFixed(2)} A <= In <= ${alim.izCorregidaA.toFixed(2)} A
• Selección Comercial: Disyuntor Termomagnético de ${alim.disyuntorAmp} A.
• Verificación: ${alim.corrienteA.toFixed(2)} A <= ${alim.disyuntorAmp} A <= ${alim.izCorregidaA.toFixed(2)} A -> ${alim.corrienteA <= alim.disyuntorAmp && alim.disyuntorAmp <= alim.izCorregidaA ? "CUMPLE" : "NO CUMPLE"}.`;

    textoCanal =
      "Se proyecta canalizar el alimentador mediante tubería de PVC Conduit. Según RIC N°04 Tabla N°4.21 (7.16.1.14), los conductores no pueden ocupar más del 50 % de la sección interior con 1 conductor ni del 33 % con 2 o más; el diámetro de cada circuito se toma de la Tabla N°4.17 (ver 6.2.5). La ocupación del ducto del alimentador queda por verificar con su diámetro definitivo.";
  } else {
    textoAlim =
      "Datos de cálculo de alimentador no proporcionados en la memoria. Se utilizarán las fórmulas de la normativa RIC N°03 y RIC N°04 para justificar capacidad y caída de tensión en los planos adjuntos.";
  }

  const nombreCircuito = (id: string) =>
    audit?.computedTablero.circuits.find((c) => c.id === id)?.name || id;

  return (
    <View wrap>
      <BloqueSeccion titulo="6.2.3 Cálculos justificativos (RIC N°18 6.2.3)" />

      {alim ? (
        <>
          <BloqueSeccion titulo="6.2.3.2.3 Cálculo del Alimentador General" esSubseccion>
            <Text style={S.parrafo}>{textoAlim}</Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.3.2.5 Cálculo de Caída de Tensión" esSubseccion>
            <Text style={S.parrafo}>{textoCaida}</Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.3.2.2 Intensidades de Corriente y Protecciones" esSubseccion>
            <Text style={S.parrafo}>{textoProt}</Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.3.2.4 Canalizaciones" esSubseccion>
            <Text style={S.parrafo}>{textoCanal}</Text>
          </BloqueSeccion>
        </>
      ) : (
        <BloqueSeccion titulo="6.2.3.2.2 a 6.2.3.2.5 Cálculo de Alimentador" esSubseccion>
          <Text style={S.parrafo}>{textoAlim}</Text>
        </BloqueSeccion>
      )}

      <BloqueSeccion titulo="6.2.3.2.7 Poder de Corte de las Protecciones" esSubseccion>
        <Text style={S.parrafo}>{textoPoderDeCorte(data)}</Text>
      </BloqueSeccion>

      {/* Tablas de protecciones declaradas y ampacidad */}
      {audit && audit.computedTablero.circuits.length > 0 ? (
        <View wrap style={{ marginVertical: 6 }}>
          <Text minPresenceAhead={40} style={S.subseccionTitulo}>
            Protecciones declaradas por circuito (RIC N°18 6.3.15.3)
          </Text>
          <View style={S.tabla} wrap>
            <View fixed style={S.tablaCabecera}>
              <Text style={[S.tablaCeldaCabecera, { width: 75 }]}>CIRCUITO</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 40 }]}>POLOS</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 50 }]}>IN (A)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 45 }]}>CURVA</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 90 }]}>ICU</Text>
              <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>MARCA / MODELO</Text>
            </View>
            {/* General */}
            {(() => {
              const g = data.proteccionGeneral ?? normalizarProteccion(undefined, false);
              return (
                <View wrap={false} style={S.tablaFila}>
                  <Text style={[S.tablaCelda, { width: 75, fontWeight: 700 }]}>GENERAL</Text>
                  <Text style={[S.tablaCelda, { width: 40 }]}>
                    {audit.computedTablero.phases === 3 ? "4" : "2"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 50 }]}>
                    {String(audit.computedTablero.disyuntorGeneralAmp)}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 45 }]}>—</Text>
                  <Text style={[S.tablaCelda, { width: 90 }]}>
                    {etiquetaIcu(g).replace("Icu ", "")}
                  </Text>
                  <Text style={[S.tablaCelda, { flex: 1 }]}>{etiquetaMarcaModelo(g)}</Text>
                </View>
              );
            })()}
            {/* Circuitos */}
            {audit.computedTablero.circuits.map((c) => {
              const p =
                data.protecciones?.[c.id] ??
                normalizarProteccion(undefined, c.type === "ALUMBRADO");
              return (
                <View key={c.id} wrap={false} style={S.tablaFila}>
                  <Text style={[S.tablaCelda, { width: 75 }]}>{nombreCircuito(c.id)}</Text>
                  <Text style={[S.tablaCelda, { width: 40 }]}>
                    {c.phases === 3 ? "3" : "1"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 50 }]}>{String(c.disyuntorAmp)}</Text>
                  <Text style={[S.tablaCelda, { width: 45 }]}>{p.curva}</Text>
                  <Text style={[S.tablaCelda, { width: 90 }]}>
                    {etiquetaIcu(p).replace("Icu ", "")}
                  </Text>
                  <Text style={[S.tablaCelda, { flex: 1 }]}>{etiquetaMarcaModelo(p)}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Capacidad de transporte por circuito */}
      {audit && audit.circuitResults.length > 0 ? (
        <View wrap style={{ marginVertical: 6 }}>
          <Text minPresenceAhead={40} style={S.subseccionTitulo}>
            Capacidad de transporte por circuito — Iz = It × ft × fn (RIC N°04 6.2.6)
          </Text>
          <View style={S.tabla} wrap>
            <View fixed style={S.tablaCabecera}>
              <Text style={[S.tablaCeldaCabecera, { width: 85 }]}>CIRCUITO</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 90 }]}>MÉTODO / AISL.</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 40 }]}>T (°C)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 45 }]}>It (A)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 40 }]}>ft</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 70 }]}>fn (COND.)</Text>
              <Text style={[S.tablaCeldaCabecera, { width: 50 }]}>Iz (A)</Text>
              <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>ID&lt;IN&lt;=IZ</Text>
            </View>
            {audit.circuitResults.map((r) => {
              const k = r.condicionesAmpacidad;
              return (
                <View key={r.circuitId} wrap={false} style={S.tablaFila}>
                  <Text style={[S.tablaCelda, { width: 85 }]}>
                    {nombreCircuito(r.circuitId)}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 90 }]}>
                    {k
                      ? `${k.metodoInstalacion} / ${k.familiaAislacion === "70C" ? "70" : "90"} °C`
                      : "—"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 40 }]}>
                    {k ? String(k.temperaturaAmbC) : "—"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 45 }]}>
                    {k?.ampacidadTabuladaA == null
                      ? "VERIFICAR"
                      : String(k.ampacidadTabuladaA)}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 40 }]}>
                    {k ? k.factorTemperatura.toFixed(2) : "—"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 70 }]}>
                    {k ? `${k.factorAgrupamiento.toFixed(2)} (${k.conductoresActivos})` : "—"}
                  </Text>
                  <Text style={[S.tablaCelda, { width: 50 }]}>
                    {r.cableAmpacityCorregida.toFixed(1)}
                  </Text>
                  <Text style={[S.tablaCelda, { flex: 1, fontWeight: 700 }]}>
                    {r.reglaOroOk ? "CUMPLE" : "NO CUMPLE"}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={S.nota}>
            Hipótesis: las condiciones (temperatura, aislación, método y conductores con carga
            en el ducto) son las declaradas por el proyectista; si no se declararon se usó 25
            °C, AISLACIÓN 70 °C, MÉTODO B1 Y SOLO LOS CONDUCTORES DEL CIRCUITO. It SALE DE
            LAS TABLAS 4.4/4.5, ft DE LA 4.7 Y fn DE LA 4.6 DEL RIC N°04.
          </Text>
        </View>
      ) : null}

      {/* Puesta a tierra */}
      {data.sptData ? (
        <BloqueSeccion
          titulo="Puesta a Tierra (RIC N°06; 6.2.3.2.8 si P > 20 kW o MT)"
          esSubseccion
        >
          <Text style={S.parrafo}>
            {data.sptData.resistividad === undefined
              ? "La resistividad del terreno no se registró en la plataforma: debe medirse en terreno."
              : `Resistividad del terreno declarada: ${data.sptData.resistividad} ohm·m.`}
            {"\n"}
            {`Se proyecta un SPT del tipo "${data.sptData.tipo}".`}
            {"\n"}
            {`Valor de resistencia de puesta a tierra declarado por el proyectista: ${data.sptData.resistenciaEsperada} ohm (no es una medición verificada).`}
            {"\n"}
            {`Límite de la tierra de servicio: 20 ohm (RIC N°06 6.1); hasta 80 ohm solo con una excepción de 6.2 acreditada (6.2.1: potencia instalada hasta 10 kW, neutralización, general omnipolar con neutro, 300 mA en alimentadores y 30 mA o menos en circuitos). El resultado de esa verificación figura en la sección de verificación de diseño.`}
            {"\n"}
            Nota: El valor final quedará condicionado a la medición instrumental obligatoria
            en terreno mediante telurómetro, adjuntada en el protocolo de pruebas SEC.
          </Text>
        </BloqueSeccion>
      ) : (
        <BloqueSeccion titulo="Puesta a Tierra (RIC N°06) — PENDIENTE" esSubseccion>
          <Text style={S.parrafo}>
            No se registró un estudio de resistividad de terreno ni un cálculo de SPT para este
            proyecto en la plataforma.
            {"\n"}
            Esta memoria NO incluye una resistividad ni resistencia de electrodo estimada:
            presentar un valor sin datos reales del terreno induciría a error en una declaración
            ante la SEC.
            {"\n"}
            Antes de tramitar el TE-1 se debe: (1) efectuar la medición de resistividad de terreno,
            (2) dimensionar el electrodo/malla de tierra según el método correspondiente (ej.
            Dwight/Tagg) con ese dato real, y (3) adjuntar el protocolo de medición instrumental con
            telurómetro.
          </Text>
        </BloqueSeccion>
      )}
    </View>
  );
}
