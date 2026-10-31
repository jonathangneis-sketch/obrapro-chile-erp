/**
 * OBRAPRO CHILE — Memoria Explicativa de Instalación Eléctrica (RIC N°18 6.2).
 *
 * Implementado con @react-pdf/renderer sobre el sistema de diseño ObraPro
 * (fuentes Sora/Inter/JetBrains Mono, C.tinta, C.naranja, líneas firmes).
 *
 * Contenido normativo:
 *   - Portada e Índice formal con aviso de borrador / no e-Declarador.
 *   - 6.2.2 Descripción de la obra (objetivo, alcance, destino, empalme, potencias).
 *   - 6.2.3 Cálculos justificativos (alimentador, caída, protecciones, Icc, puesta a tierra).
 *   - 6.2.4 Especificaciones técnicas (normativa, materiales, montaje, pruebas).
 *   - 6.2.3.2.1 Análisis de cargas — Cuadros del Anexo 18.4 (Figuras 18.4.1 a 18.4.5).
 *   - 6.2.5 Cubicación de materiales (cubicarTablero / BOM).
 *   - Diagrama unilineal (RIC N°18 6.3.15), cajetín, simbología, criterio PE y firmas.
 *   - Verificación de diseño contra los pliegos RIC (exigencias verificadas).
 *   - 6.2.6 Informe de verificación inicial (nota de adjunto por separado, RIC N°19).
 *   - Anexos: cálculos complementarios.
 */
import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import type { ElectricalMemoPayload } from "./ElectricalMemoGenerator";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { AVISO_BORRADOR_CORTO, AVISO_BORRADOR_LARGO } from "@/lib/electrico/avisoBorrador";
import { cubicarTablero, FUENTE_CUBICACION } from "@/lib/electrico/cubicacion";
import { ESTILOS_MEMORIA as S } from "./memoriaElectrica/estilos";
import {
  EncabezadoMemoria,
  PieMemoria,
  BloqueSeccion,
  TablaClaveValor,
} from "./memoriaElectrica/componentesPdf";
import { SeccionCalculos } from "./memoriaElectrica/seccionCalculos";
import { SeccionAnexo184 } from "./memoriaElectrica/seccionAnexo184";
import { SeccionUnilineal } from "./memoriaElectrica/seccionUnilineal";

export interface MemoriaElectricaPdfProps {
  data: ElectricalMemoPayload;
  empresa?: EmpresaDocumento;
}

export function MemoriaElectricaPdfDocument({
  data,
  empresa,
}: MemoriaElectricaPdfProps) {
  const sr = "Sin registro";
  const audit = data.auditResult;
  const pti = audit ? (audit.potenciaTotalWatts / 1000).toFixed(2) : "0.00";
  const pmd = audit ? (audit.potenciaDemandadaWatts / 1000).toFixed(2) : "0.00";
  const fases =
    audit?.computedTablero.phases === 3 ? "Trifásico (380 V)" : "Monofásico (220 V)";

  const antecedentesGenerales = [
    { etiqueta: "Antecedentes generales", valor: "", esTitulo: true },
    { etiqueta: "Emplazamiento y ubicación", valor: "", esTitulo: true },
    { etiqueta: "Dirección", valor: data.emplazamiento?.calle || data.location.address || sr },
    {
      etiqueta: "Comuna / Región",
      valor: `${data.emplazamiento?.comuna || sr} / ${data.emplazamiento?.region || sr}`,
    },
    {
      etiqueta: "Coordenadas (WGS84)",
      valor: `Latitud ${data.location.lat} · Longitud ${data.location.lng}`,
    },
    { etiqueta: "Propietario", valor: "", esTitulo: true },
    { etiqueta: "Nombre o razón social", valor: data.propietario?.nombre || sr },
    { etiqueta: "RUT", valor: data.propietario?.rut || sr },
    {
      etiqueta: "Contacto",
      valor: `${data.propietario?.email || sr} · ${data.propietario?.telefono || sr}`,
    },
    { etiqueta: "Instalador eléctrico autorizado", valor: "", esTitulo: true },
    { etiqueta: "Nombre", valor: data.profesional?.nombre || sr },
    { etiqueta: "RUT", valor: data.profesional?.rut || sr },
    { etiqueta: "Clase y N° de licencia SEC", valor: data.profesional?.reg || sr },
  ];

  const cubicacion = audit && audit.computedTablero.circuits.length > 0 ? cubicarTablero(audit) : null;
  const hallazgos = data.hallazgosRIC ?? [];

  return (
    <Document
      title={`Memoria Explicativa SEC — ${data.projectName}`}
      author={data.profesional?.nombre || empresa?.nombre || "ObraPro Chile"}
      creator="ObraPro"
      producer="ObraPro"
    >
      {/* ── PÁGINA 1: PORTADA ── */}
      <Page size="LETTER" style={S.page}>
        <EncabezadoMemoria projectName={data.projectName} />
        <View style={S.portadaContenedor}>
          {data.empresaData?.logo ? (
            <Image src={data.empresaData.logo} style={S.portadaLogoEmpresa} />
          ) : null}
          <Text style={S.portadaTitulo}>Memoria explicativa</Text>
          <Text style={S.portadaSubtitulo}>Instalación eléctrica</Text>
          <View style={S.portadaSeparador} />
          <Text style={S.portadaProyecto}>{data.projectName}</Text>
          <Text style={S.portadaTramite}>
            Trámite: declaración de instalación eléctrica interior (SEC TE-1)
          </Text>
          {data.empresaData?.razonSocial ? (
            <Text style={S.portadaElaborador}>
              {`Elaborado por: ${data.empresaData.razonSocial}`}
            </Text>
          ) : null}

          <View style={S.portadaAvisoBox}>
            <Text style={S.portadaAvisoTexto}>{AVISO_BORRADOR_CORTO}</Text>
          </View>

          <TablaClaveValor filas={antecedentesGenerales} anchoEtiqueta={130} />
        </View>
        <PieMemoria />
      </Page>

      {/* ── PÁGINA 2: ÍNDICE ── */}
      <Page size="LETTER" style={S.page}>
        <EncabezadoMemoria projectName={data.projectName} />
        <View style={{ flexGrow: 1, paddingVertical: 12 }}>
          <Text style={S.indiceTitulo}>Índice</Text>
          <Text style={S.indiceTexto}>
            {`6.2.2 Descripción de la obra
    a) Objetivo · b) Alcance · c) Destino · d) Suministro y empalme · e) Potencias

6.2.3 Cálculos justificativos
    6.2.3.2.3 Alimentadores y conductores
    6.2.3.2.5 Caídas de tensión de alimentadores y circuitos finales
    6.2.3.2.2 Intensidades de corriente y protecciones
    6.2.3.2.4 Canalizaciones
    6.2.3.2.7 Cortocircuito (nivel informado por la distribuidora)
    Puesta a tierra (RIC N°06; 6.2.3.2.8 si P > 20 kW o empalme MT)

6.2.4 Especificaciones técnicas
    a) Normativa · b) Materiales · c) Montaje · d) Ensayos

6.2.3.2.1 Análisis de cargas — cuadros del Anexo 18.4
    Figuras 18.4.1 a 18.4.5 (alumbrado, fuerza, calefacción, resumen de cargas y de alimentadores)

6.2.5 Cubicación de materiales

Diagrama unilineal (RIC N°18 6.3.15) · Firma del instalador

Verificación de diseño contra los pliegos RIC

6.2.6 Informe de verificación inicial (se adjunta por separado, RIC N°19)`}
          </Text>

          <View style={S.indiceAvisoBox}>
            <Text style={S.indiceAvisoTexto}>{AVISO_BORRADOR_LARGO}</Text>
          </View>
        </View>
        <PieMemoria />
      </Page>

      {/* ── PÁGINAS 3+: CUERPO DEL EXPEDIENTE TÉCNICO ── */}
      <Page size="LETTER" wrap style={S.page}>
        <EncabezadoMemoria projectName={data.projectName} />

        {/* 6.2.2 Descripción de la obra */}
        <BloqueSeccion titulo="6.2.2 Descripción de la obra (RIC N°18 6.2.2)">
          <BloqueSeccion titulo="6.2.2 a) Objetivo del Proyecto" esSubseccion>
            <Text style={S.parrafo}>
              El presente documento tiene por objeto describir y justificar matemáticamente el
              diseño y montaje de la instalación eléctrica para obtener la autorización SEC TE-1
              correspondiente a las obras del proyecto.
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.2 b) Alcance de los Trabajos" esSubseccion>
            <Text style={S.parrafo}>
              El proyecto comprende la ejecución de la instalación eléctrica de consumo en baja
              tensión, desde el punto de empalme hasta el último de los circuitos derivados de
              alumbrado y fuerza, abarcando todas las áreas correspondientes a la obra proyectada.
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.2 c) Destino de las Instalaciones" esSubseccion>
            <Text style={S.parrafo}>
              {`El inmueble se clasifica según lo establecido en el Pliego Técnico Normativo RIC N°10, correspondiendo al destino definido en los antecedentes del proyecto (${data.dom?.destinoEdificacion || "Residencial/Comercial"}).`}
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.2 d) Descripción del Suministro y Empalme" esSubseccion>
            <Text style={S.parrafo}>
              {`El suministro será provisto desde la red de distribución pública en baja tensión.
• Tensión y Fases: Sistema ${fases} a una frecuencia de 50 Hz.
• Ubicación del Medidor: Se proyecta ubicado en la línea oficial de cierre para asegurar el libre acceso de la empresa distribuidora.`}
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.2 e) Cuadro de Potencias" esSubseccion>
            <Text style={S.parrafo}>
              {`De acuerdo al cuadro de cargas normativo, el proyecto presenta:
• Potencia Total Instalada (PTI): ${pti} kW.
• Potencia Máxima Demandada (PMD): ${pmd} kW (Considerando factores de diversidad/simultaneidad aplicados).`}
            </Text>
          </BloqueSeccion>
        </BloqueSeccion>

        {/* 6.2.3 Cálculos justificativos */}
        <SeccionCalculos data={data} />

        {/* 6.2.4 Especificaciones técnicas */}
        <BloqueSeccion titulo="6.2.4 Especificaciones técnicas (RIC N°18 6.2.4)">
          <BloqueSeccion titulo="6.2.4 a) Normativa y Reglamentación" esSubseccion>
            <Text style={S.parrafo}>
              {`Toda la ejecución de las obras eléctricas se regirá estrictamente por:
• Decreto Supremo N°8/2019: Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica.
• Pliegos Técnicos Normativos RIC 01 al 19 (Tableros, Alimentadores, Conductores, Puesta a Tierra, etc.).`}
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.4 b) Características de los Materiales" esSubseccion>
            <Text style={S.parrafo}>
              {`Todos los materiales contarán obligatoriamente con certificación vigente y Sello QR de la SEC.
• Conductores: De cobre electrolítico, aislación tipo RZ1-K/H07Z1-K (libre de halógenos), retardantes a la llama y baja emisión de humos tóxicos.
• Canalizaciones: Tuberías Conduit de PVC Rígido Clase IV (autoextinguibles) para zonas embutidas u ocultas.
• Tableros: Gabinetes autoextinguibles IP41 (interior) o IP65 (exterior), con mandil protector y tarjeteros de identificación.
• Artefactos: Enchufes con alveolos protegidos (mecanismo infantil) y bornes de conexión seguros.`}
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.4 c) Criterios de Montaje y Ejecución" esSubseccion>
            <Text style={S.parrafo}>
              {`Las canalizaciones ocultas irán por losas o muros sin debilitar la estructura. Las cajas de derivación quedarán accesibles.
Los empalmes de cables en cajas de derivación se realizarán exclusivamente mediante conectores de torsión aislados (tipo resorte) o regletas; se prohíbe el uso de cinta aisladora como único medio de unión.`}
            </Text>
          </BloqueSeccion>

          <BloqueSeccion titulo="6.2.4 d) Pruebas y Ensayos de Puesta en Servicio" esSubseccion>
            <Text style={S.parrafo}>
              {`Antes de solicitar la energización y cerrar el TE-1, el instalador registrará las pruebas del Pliego RIC N°19:
1. Continuidad Eléctrica: 100% de los conductores de tierra de protección.
2. Resistencia de Aislamiento: Megóhmetro a 500V DC (mínimo 0,5 MΩ).
3. Prueba de Diferenciales: Verificación instrumental de tiempo de disparo (< 30 ms) ante fuga de 30mA.`}
            </Text>
          </BloqueSeccion>
        </BloqueSeccion>
        <PieMemoria />
      </Page>

      {/* ── PÁGINAS HORIZONTALES: 6.2.3.2.1 ANÁLISIS DE CARGAS (ANEXO 18.4) ── */}
      <Page size="LETTER" orientation="landscape" wrap style={S.pageLandscape}>
        <EncabezadoMemoria projectName={data.projectName} />
        <SeccionAnexo184 data={data} />
        <PieMemoria />
      </Page>

      {/* ── PÁGINAS VERTICALES POST-ANEXO: CUBICACIÓN, UNILINEAL Y VERIFICACIÓN ── */}
      <Page size="LETTER" wrap style={S.page}>
        <EncabezadoMemoria projectName={data.projectName} />

        {/* 6.2.5 Cubicación de materiales */}
        <BloqueSeccion titulo="6.2.5 Cubicación de materiales (RIC N°18 6.2.5)">
          {cubicacion ? (
            <View wrap={false} style={{ marginVertical: 4 }}>
              <View style={S.tabla}>
                <View style={S.tablaCabecera}>
                  <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>MATERIAL</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 45 }]}>UNIDAD</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 55 }]}>CANTIDAD</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 140 }]}>FUENTE / ESTADO</Text>
                </View>
                {cubicacion.general ? (
                  <View style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>
                      {`Disyuntor general: ${cubicacion.general.descripcion}`}
                    </Text>
                    <Text style={[S.tablaCelda, { width: 45 }]}>un</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>1</Text>
                    <Text style={[S.tablaCelda, { width: 140 }]}>Cuadro de cargas</Text>
                  </View>
                ) : null}
                {cubicacion.diferenciales.map((d, i) => (
                  <View key={i} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>{d.descripcion}</Text>
                    <Text style={[S.tablaCelda, { width: 45 }]}>un</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>{String(d.cantidad)}</Text>
                    <Text style={[S.tablaCelda, { width: 140 }]}>Cuadro de cargas</Text>
                  </View>
                ))}
                {cubicacion.disyuntores.map((d, i) => (
                  <View key={i} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>{d.descripcion}</Text>
                    <Text style={[S.tablaCelda, { width: 45 }]}>un</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>{String(d.cantidad)}</Text>
                    <Text style={[S.tablaCelda, { width: 140 }]}>Cuadro de cargas</Text>
                  </View>
                ))}
                {cubicacion.conductores.map((c, i) => (
                  <View key={i} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>
                      {`Conductor ${c.seccionMm2} mm² ${c.funcion === "fase-neutro" ? "fase y neutro" : "protección (PE)"}`}
                    </Text>
                    <Text style={[S.tablaCelda, { width: 45 }]}>m</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>{c.metros.toFixed(1)}</Text>
                    <Text style={[S.tablaCelda, { width: 140 }]}>
                      {c.funcion === "proteccion" ? "RIC N°06 Anexo 6.7" : "Cuadro de cargas"}
                    </Text>
                  </View>
                ))}
                {cubicacion.ductos.map((d, i) => (
                  <View key={i} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>
                      {d.diametroMm === null
                        ? "Ducto sin diámetro tabulado"
                        : `Tubería PVC Ø ${d.diametroMm} mm`}
                    </Text>
                    <Text style={[S.tablaCelda, { width: 45 }]}>m</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>{d.metros.toFixed(1)}</Text>
                    <Text style={[S.tablaCelda, { width: 140 }]}>
                      {d.estado === "verificar"
                        ? `VERIFICAR · ${d.nota ?? d.fuente}`
                        : `${d.fuente} · TABLA N°4.17`}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={S.nota}>
                {`${FUENTE_CUBICACION}: cantidades sumadas desde los circuitos del cuadro de cargas, con los largos declarados y sin mermas. ${cubicacion.pendientes.join(" ")}`}
              </Text>
            </View>
          ) : data.bomData && data.bomData.length > 0 ? (
            <View wrap={false} style={{ marginVertical: 4 }}>
              <View style={S.tabla}>
                <View style={S.tablaCabecera}>
                  <Text style={[S.tablaCeldaCabecera, { width: 35 }]}>ÍTEM</Text>
                  <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>DESCRIPCIÓN DEL MATERIAL</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 50 }]}>UNIDAD</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 60 }]}>CANTIDAD</Text>
                </View>
                {data.bomData.map((item, idx) => (
                  <View key={idx} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { width: 35 }]}>{String(idx + 1)}</Text>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>{String(item.description)}</Text>
                    <Text style={[S.tablaCelda, { width: 50 }]}>{String(item.unit)}</Text>
                    <Text style={[S.tablaCelda, { width: 60 }]}>{String(item.quantity)}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={S.parrafo}>No se registraron materiales en el proyecto.</Text>
          )}
        </BloqueSeccion>

        {/* Diagrama unilineal, Cajetín, Simbología, PE, Firmas */}
        <SeccionUnilineal data={data} />

        {/* Verificación contra pliegos RIC */}
        <BloqueSeccion titulo="Verificación contra los pliegos RIC (diseño)">
          <Text style={S.parrafo}>
            {`Se presentan ${hallazgos.length} exigencia(s) verificada(s) contra los pliegos RIC, cada una con su pliego y numeral. Las exigencias que no cumplen se muestran: quedan observaciones abiertas que deben resolverse antes de la declaración. Las marcadas «verificar» no tienen datos declarados y no cuentan como cumplidas. Esta verificación de diseño no reemplaza el informe de verificacion inicial de RIC N°18 6.2.6, que contiene los resultados de los ensayos de RIC N°19 y se adjunta por separado.`}
          </Text>

          {hallazgos.length > 0 ? (
            <View wrap={false} style={{ marginVertical: 4 }}>
              <View style={S.tabla}>
                <View style={S.tablaCabecera}>
                  <Text style={[S.tablaCeldaCabecera, { width: 60 }]}>Pliego</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 55 }]}>Numeral</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 120 }]}>Exigencia</Text>
                  <Text style={[S.tablaCeldaCabecera, { flex: 1 }]}>Detalle</Text>
                  <Text style={[S.tablaCeldaCabecera, { width: 65 }]}>Estado</Text>
                </View>
                {hallazgos.map((h, idx) => (
                  <View key={idx} style={S.tablaFila}>
                    <Text style={[S.tablaCelda, { width: 60, fontWeight: 700 }]}>{h.pliego}</Text>
                    <Text style={[S.tablaCelda, { width: 55 }]}>{h.numeral}</Text>
                    <Text style={[S.tablaCelda, { width: 120 }]}>{h.exigencia}</Text>
                    <Text style={[S.tablaCelda, { flex: 1 }]}>{h.detalle}</Text>
                    <Text
                      style={[
                        S.tablaCelda,
                        {
                          width: 65,
                          fontWeight: 700,
                          color:
                            h.estado === "cumple"
                              ? C.positivo
                              : h.estado === "incumple"
                                ? C.negativo
                                : C.gris,
                        },
                      ]}
                    >
                      {h.estado === "cumple"
                        ? "CUMPLE"
                        : h.estado === "incumple"
                          ? "NO CUMPLE"
                          : h.estado === "verificar"
                            ? "VERIFICAR"
                            : "NO APLICA"}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={[S.parrafo, { color: C.gris }]}>
              No se registró una verificación contra los pliegos RIC en este proyecto. Este documento
              no afirma cumplimiento normativo: la verificación contra los pliegos es un paso previo
              y obligatorio, y su resultado forma parte de esta memoria.
            </Text>
          )}
        </BloqueSeccion>

        {/* 6.2.6 Informe de verificación inicial */}
        <BloqueSeccion titulo="6.2.6 Informe de verificación inicial (se adjunta por separado, RIC N°19)">
          <Text style={S.parrafo}>
            De conformidad con lo dispuesto en el Pliego Técnico Normativo RIC N°18 6.2.6, los
            resultados cuantitativos de las pruebas y ensayos reglamentarios exigidos por el
            Pliego RIC N°19 (continuidad de conductores de protección, resistencia de aislamiento
            bajo tensión, tiempo y corriente de disparo instrumental de protecciones diferenciales,
            y medición de resistencia del sistema de puesta a tierra) forman parte del informe de
            verificación inicial emitido por el instalador eléctrico autorizado, el cual se adjunta
            por separado al presente expediente para su ingreso en la plataforma e-Declarador de la SEC.
          </Text>
        </BloqueSeccion>

        {/* Anexos: Cálculos complementarios */}
        {data.conductorData || data.caidaData || data.ilumData || data.bpcData || data.ipData ? (
          <BloqueSeccion titulo="Anexos: cálculos complementarios">
            <Text style={S.parrafo}>
              Cálculos auxiliares adjuntos de las memorias de cálculo individual de la plataforma.
            </Text>

            {data.conductorData ? (
              <View wrap={false} style={{ marginVertical: 4 }}>
                <Text style={S.subseccionTitulo}>A.1 Conductor individual — RIC N°4</Text>
                <TablaClaveValor
                  filas={[
                    { etiqueta: "Descripción", valor: data.conductorData.nombre },
                    { etiqueta: "Sección seleccionada", valor: `${data.conductorData.seccionMm2} mm²` },
                    { etiqueta: "Iz corregida", valor: `${data.conductorData.izCorregidaA.toFixed(0)} A` },
                    { etiqueta: "Disjuntor", valor: `${data.conductorData.disyuntorAmp} A` },
                    { etiqueta: "Estado", valor: data.conductorData.cumple ? "CUMPLE" : "NO CUMPLE" },
                  ]}
                />
              </View>
            ) : null}

            {data.caidaData ? (
              <View wrap={false} style={{ marginVertical: 4 }}>
                <Text style={S.subseccionTitulo}>A.2 Caída de tensión — RIC N°3</Text>
                <TablaClaveValor
                  filas={[
                    { etiqueta: "Sección", valor: `${data.caidaData.seccionMm2} mm²` },
                    { etiqueta: "ΔV absoluta", valor: `${data.caidaData.vDrop.toFixed(4)} V` },
                    { etiqueta: "ΔV%", valor: `${data.caidaData.pct.toFixed(2)}%` },
                    {
                      etiqueta: "Diagnóstico",
                      valor: data.caidaData.cumpleTotal ? "Válido" : "INFRACCIÓN",
                    },
                  ]}
                />
              </View>
            ) : null}

            {data.ilumData ? (
              <View wrap={false} style={{ marginVertical: 4 }}>
                <Text style={S.subseccionTitulo}>A.3 Iluminación — DS 594 MINSAL</Text>
                <TablaClaveValor
                  filas={[
                    { etiqueta: "Recinto", valor: data.ilumData.tipoRecinto },
                    { etiqueta: "Superficie", valor: `${data.ilumData.area.toFixed(1)} m²` },
                    {
                      etiqueta: "Iluminancia mínima",
                      valor: `${data.ilumData.luxMin} lux  (${data.ilumData.norma})`,
                    },
                    { etiqueta: "Artefactos calculados", valor: `${data.ilumData.n} unidades` },
                    { etiqueta: "Iluminancia real", valor: `${data.ilumData.luxReal.toFixed(0)} lux` },
                    {
                      etiqueta: "Estado",
                      valor: data.ilumData.cumple
                        ? `CUMPLE — ${data.ilumData.luxReal.toFixed(0)} lux ≥ ${data.ilumData.luxMin} lux mínimo`
                        : `NO CUMPLE — ${data.ilumData.luxReal.toFixed(0)} lux < ${data.ilumData.luxMin} lux requeridos`,
                    },
                  ]}
                />
              </View>
            ) : null}

            {data.bpcData ? (
              <View wrap={false} style={{ marginVertical: 4 }}>
                <Text style={S.subseccionTitulo}>
                  A.4 Bandeja portaconductores (BPC) — RIC N°4
                </Text>
                <Text style={S.parrafo}>
                  {`Dimensiones: ${data.bpcData.anchoBandejaMm} × ${data.bpcData.altoBandejaMm} mm   (Área transversal: ${data.bpcData.areaTransversalMm2.toFixed(0)} mm²)\nÁrea ocupada por conductores: ${data.bpcData.areaTotalMm2.toFixed(0)} mm²\nOcupación: ${data.bpcData.ocupacionPct.toFixed(1)}%  (Límite: ≤40%)   →  ${data.bpcData.cumple ? "CUMPLE" : "NO CUMPLE"}`}
                </Text>
              </View>
            ) : null}

            {data.ipData ? (
              <View wrap={false} style={{ marginVertical: 4 }}>
                <Text style={S.subseccionTitulo}>A.5 Grado de protección IP — IEC 60529</Text>
                <TablaClaveValor
                  filas={[
                    { etiqueta: "Código IP", valor: data.ipData.codigo },
                    { etiqueta: "Descripción", valor: data.ipData.descripcion },
                  ]}
                />
              </View>
            ) : null}
          </BloqueSeccion>
        ) : null}

        <PieMemoria />
      </Page>
    </Document>
  );
}
