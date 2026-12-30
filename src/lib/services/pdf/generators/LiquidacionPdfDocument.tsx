/**
 * OBRAPRO CHILE — Liquidación de sueldo (PDF)
 *
 * Diseño del 30-dic-2026 (pedido del dueño: «está horrible el formato» y
 * «quítale ese cuadro negro grande»). Reemplaza al del 25-dic:
 *
 *   - Arriba el logo de la empresa, el título, el mes y el N° de documento.
 *   - Dos fichas claras lado a lado: Empleador (razón social, RUT, domicilio)
 *     y Trabajador (nombre, RUT, cargo, contrato, ingreso, obra, días).
 *   - Haberes y descuentos en UNA columna, con letra más grande (se lee
 *     mejor en el celular y se imprime igual de bien): imponibles y no
 *     imponibles con su total; descuentos legales y otros descuentos.
 *   - El líquido a pagar en un resumen sobre papel, con la cifra en letras.
 *     Ya no hay bloque negro.
 *   - Los descuentos no se pintan de rojo: son normales en una liquidación.
 *
 * Se mantiene lo que el dueño ya había decidido: sin QR ni código de
 * verificación impresos (el servicio los sigue generando y guardando), sin
 * costo empleador, y con la firma «recibí conforme» del trabajador.
 *
 * Los cálculos no viven aquí: el documento solo muestra lo guardado en la
 * liquidación. Si cambia este diseño, subir `VERSION_FORMATO_LIQUIDACION`
 * (liquidacionPdfService) para que los PDF ya emitidos se rehagan.
 */
import React from "react";
import { View, Text, StyleSheet } from "@react-pdf/renderer";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { resolverItemsNoImponibles, resolverItemsDescuentos } from "@/lib/domain/hr/itemsLiquidacion";
import { DocumentoObraPro, Firmas, type FilaMonto } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C, FUENTE as F, fmtCLP, fmtFechaDoc, montoEnPalabras, periodoEnPalabras } from "@/lib/pdf/marca/tokens";

export interface LiquidacionPdfProps {
  liquidacion: LiquidacionSueldo;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    proyectoNombre?: string;
    fechaIngreso?: unknown;
  };
  empresa: EmpresaDocumento;
  /**
   * El código y el QR de verificación son internos: el servicio los sigue
   * generando y guardando, pero el ejemplar que recibe el trabajador ya no los
   * muestra (decisión del dueño, 2026-12-25). Se aceptan por compatibilidad.
   */
  qrMatriz?: readonly (readonly boolean[])[];
  verificationUrl?: string;
  codigoVerificacion?: string;
  /** Se mantiene por compatibilidad; el diseño 0.20.0 ya no dibuja el gráfico histórico. */
  historico?: { periodo: string; monto: number }[];
  numeroDocumento: string;
}

const TIPO_CONTRATO: Record<string, string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo fijo",
  por_faena: "Obra o faena",
  subcontrato: "Subcontrato",
};

const pct = (n: number) => `${n.toLocaleString("es-CL", { maximumFractionDigits: 2 })}%`;

export function LiquidacionPdfDocument({
  liquidacion: liq,
  trabajador,
  empresa,
  numeroDocumento,
}: LiquidacionPdfProps) {
  const itemsImponibles = liq.itemsHaberesImponibles ?? [];
  const itemsNoImponibles = resolverItemsNoImponibles(liq).filter((i) => i.monto > 0);
  const itemsDescuentos = resolverItemsDescuentos(liq).filter((i) => i.monto > 0);
  const hayNoImponibles = itemsNoImponibles.length > 0;
  const dias = liq.diasTrabajados ?? 30;
  // Licencia y permiso sin goce: días que el empleador no remunera (Art. 54 y DFL 44).
  const ausencias = [
    (liq.diasLicencia ?? 0) > 0 ? `${liq.diasLicencia} de licencia médica` : "",
    (liq.diasPermisoSinGoce ?? 0) > 0 ? `${liq.diasPermisoSinGoce} de permiso sin goce` : "",
  ].filter(Boolean);
  const detalleAusencias = ausencias.length ? ` · ${ausencias.join(", ")}` : "";

  // `sueldoBase` guarda el sueldo PACTADO; lo efectivamente pagado sale del
  // total imponible menos los demás haberes imponibles (mismo cálculo del motor).
  const sumaImponiblesAdicionales = itemsImponibles.reduce((s, i) => s + Math.max(0, i.monto || 0), 0);
  const sueldoEfectivo = Math.max(
    0,
    liq.totalImponible - (liq.horasExtrasMonto || 0) - (liq.gratificacionLegal || 0) - sumaImponiblesAdicionales,
  );

  // Orden del diseño: sueldo, gratificación, horas extras y demás haberes.
  const imponibles: FilaMonto[] = [
    {
      concepto: "Sueldo base",
      detalle:
        Math.round(sueldoEfectivo) !== Math.round(liq.sueldoBase)
          ? `${dias} de 30 días · pactado ${fmtCLP(liq.sueldoBase)}${detalleAusencias}`
          : `${dias} días trabajados${detalleAusencias}`,
      monto: sueldoEfectivo,
    },
  ];
  if ((liq.gratificacionLegal || 0) > 0) {
    imponibles.push({ concepto: "Gratificación legal", detalle: "Art. 50 CT · 25% con tope de 4,75 IMM anual", monto: liq.gratificacionLegal });
  }
  if ((liq.horasExtrasMonto || 0) > 0) {
    imponibles.push({
      concepto: "Horas extras",
      detalle:
        liq.horasExtrasHoras && liq.valorHoraExtra
          ? `${liq.horasExtrasHoras.toLocaleString("es-CL")} h × ${fmtCLP(liq.valorHoraExtra)} (recargo 50%, Art. 32)`
          : "Recargo 50%, Art. 32 CT",
      monto: liq.horasExtrasMonto,
    });
  }
  for (const i of itemsImponibles) imponibles.push({ concepto: i.concepto, detalle: "Imponible", monto: i.monto });

  const salud = liq.descuentoSalud;
  const institucionSalud = (salud.institucion || "Fonasa").replace(/^fonasa$/i, "Fonasa").replace(/^isapre$/i, "Isapre");
  // El campo de institución es texto libre ("Colmena", "Cruz Blanca"...): solo Fonasa
  // explícito imprime la base exacta; ante la duda no se inventa una cifra.
  const esIsapre = !/fonasa/i.test(institucionSalud);
  const legales: FilaMonto[] = [
    {
      concepto: `AFP ${liq.descuentoAFP.institucion ?? ""}`.trim(),
      detalle: `${pct(liq.descuentoAFP.porcentaje)} de la renta imponible (incluye comisión)`,
      monto: liq.descuentoAFP.monto,
      resta: true,
    },
    {
      concepto: `Salud ${institucionSalud}`,
      detalle: esIsapre ? "Plan pactado (mínimo 7% legal)" : "7% de la renta imponible",
      monto: salud.monto,
      resta: true,
    },
  ];
  if (liq.descuentoSeguroCesantia > 0) {
    legales.push({ concepto: "Seguro de cesantía", detalle: "Aporte del trabajador (Ley 19.728)", monto: liq.descuentoSeguroCesantia, resta: true });
  }
  if ((liq.impuestoUnico ?? 0) > 0) {
    legales.push({
      concepto: "Impuesto único de segunda categoría",
      detalle: detalleImpuestoUnico(liq, esIsapre),
      monto: liq.impuestoUnico ?? 0,
      resta: true,
    });
  }
  const otros: FilaMonto[] = itemsDescuentos.map((i) => ({ concepto: i.concepto, monto: i.monto, resta: true }));

  const firmada = Boolean(liq.firmadaEn);
  const nombreCompleto = `${trabajador.nombres} ${trabajador.apellidos}`.trim();
  const domicilio = [empresa.direccion, empresa.comuna].filter(Boolean).join(", ");

  return (
    <DocumentoObraPro
      tipo="Remuneraciones · Art. 54 Código del Trabajo"
      titulo="Liquidación de sueldo"
      subtitulo={periodoEnPalabras(liq.periodo)}
      numero={numeroDocumento}
      empresa={empresa}
      membrete="marca"
    >
      <View style={L.fichas} wrap={false}>
        <Ficha
          titulo="Empleador"
          pares={[
            ["Razón social", empresa.nombre],
            ["RUT", empresa.rut],
            ["Domicilio", domicilio],
          ]}
        />
        <Ficha
          titulo="Trabajador"
          pares={[
            ["Nombre", nombreCompleto],
            ["RUT", trabajador.rut],
            ["Cargo", trabajador.cargo],
            ["Contrato", TIPO_CONTRATO[liq.tipoContrato] ?? liq.tipoContrato],
            ["Ingreso", trabajador.fechaIngreso ? fmtFechaDoc(trabajador.fechaIngreso) : undefined],
            ["Obra", trabajador.proyectoNombre],
            ["Días trabajados", `${dias}${detalleAusencias}`],
          ]}
        />
      </View>

      <Bloque titulo="Haberes">
        {hayNoImponibles ? <Subtitulo>Imponibles</Subtitulo> : null}
        <Filas filas={imponibles} />
        {hayNoImponibles ? (
          <>
            <Subtotal etiqueta="Total imponible" monto={liq.totalImponible} />
            <Subtitulo nota="Art. 41 inc. 2° CT">No imponibles</Subtitulo>
            <Filas filas={itemsNoImponibles.map((i) => ({ concepto: i.concepto, monto: i.monto }))} />
            <Subtotal etiqueta="Total no imponible" monto={liq.totalNoImponible} />
          </>
        ) : null}
        <Total etiqueta="Total haberes" monto={liq.totalHaberes} />
      </Bloque>

      <Bloque titulo="Descuentos">
        {otros.length > 0 ? <Subtitulo>Legales</Subtitulo> : null}
        <Filas filas={legales} />
        {otros.length > 0 ? (
          <>
            <Subtitulo nota="Art. 58 CT">Otros descuentos</Subtitulo>
            <Filas filas={otros} />
          </>
        ) : null}
        <Total etiqueta="Total descuentos" monto={liq.totalDescuentos} />
      </Bloque>

      <Resumen haberes={liq.totalHaberes} descuentos={liq.totalDescuentos} liquido={liq.alcanceLiquido} />

      <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 14 }} wrap={false}>
        <View style={{ width: "50%" }}>
          <Firmas
            style={{ marginTop: 0 }}
            firmas={[
              {
                nombre: nombreCompleto,
                detalle: [
                  `RUT ${trabajador.rut}`,
                  "Recibí conforme el líquido indicado, sin cargos ni reparos que formular.",
                  firmada ? `Firmada electrónicamente por el trabajador el ${fmtFechaDoc(liq.firmadaEn)}` : "",
                ],
              },
            ]}
          />
        </View>
      </View>
    </DocumentoObraPro>
  );
}

/**
 * Detalle del impuesto único. Con Fonasa la base tributable se puede
 * reconstruir exacta desde lo guardado (imponible − AFP − salud − cesantía),
 * igual que el motor. Con Isapre depende del tope en UF del período, que la
 * liquidación no guarda: no se inventa una base y se deja solo la referencia.
 */
export function detalleImpuestoUnico(liq: LiquidacionSueldo, esIsapre: boolean): string {
  const referencia = "Art. 42 N°1 LIR";
  if (esIsapre) return `${referencia} · tabla del período`;
  const base = Math.max(0, liq.totalImponible - liq.descuentoAFP.monto - liq.descuentoSalud.monto - liq.descuentoSeguroCesantia);
  return `${referencia} · sobre total tributable ${fmtCLP(base)}`;
}

// ─── Piezas propias de la liquidación ────────────────────────────────────────
// Más grandes y calmadas que las genéricas de `@/lib/pdf/marca`: este documento
// lo abre el trabajador en el celular, a menudo en la obra.

const L = StyleSheet.create({
  fichas: { flexDirection: "row", gap: 10, marginBottom: 14 },
  ficha: {
    flex: 1,
    backgroundColor: C.papel,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  fichaTitulo: {
    fontFamily: F.texto,
    fontWeight: 700,
    fontSize: 7,
    color: C.gris,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  par: { flexDirection: "row", marginTop: 2.2 },
  parEtiqueta: { width: 72, fontSize: 8, color: C.gris },
  parValor: { flex: 1, fontSize: 8.8, fontWeight: 600 },
  bloque: { marginBottom: 12 },
  bloqueCab: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: C.tinta,
    paddingBottom: 4,
  },
  bloqueTitulo: { flex: 1, fontFamily: F.titulo, fontWeight: 700, fontSize: 11 },
  bloqueMonto: { fontSize: 7, color: C.gris, letterSpacing: 0.8, textTransform: "uppercase" },
  subtitulo: { flexDirection: "row", marginTop: 7, marginBottom: 1 },
  subtituloTexto: {
    flex: 1,
    fontWeight: 700,
    fontSize: 7.2,
    color: C.gris,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  subtituloNota: { fontSize: 7, color: C.grisClaro },
  fila: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 3.8,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  concepto: { flex: 1, paddingRight: 12, fontSize: 9.5, lineHeight: 1.3 },
  detalle: { fontSize: 7.6, color: C.gris },
  monto: { width: 92, textAlign: "right", fontSize: 9.5 },
  subtotal: { flexDirection: "row", paddingVertical: 4 },
  subtotalTexto: { flex: 1, fontSize: 8.6, fontWeight: 600, color: C.gris },
  subtotalMonto: { width: 92, textAlign: "right", fontSize: 9, fontWeight: 600, color: C.gris },
  total: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 6,
    marginTop: 3,
    backgroundColor: C.papel,
    borderRadius: 3,
  },
  totalTexto: { flex: 1, fontSize: 9.5, fontWeight: 700 },
  totalMonto: { width: 92, textAlign: "right", fontSize: 10, fontWeight: 700 },
  resumen: { flexDirection: "row", justifyContent: "flex-end", marginTop: 2 },
  resumenCaja: { width: 270 },
  resumenFila: { flexDirection: "row", paddingVertical: 2.5 },
  resumenEtiqueta: { flex: 1, fontSize: 9, color: C.gris },
  resumenValor: { fontSize: 9.5, textAlign: "right" },
  liquido: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 5,
    paddingTop: 7,
    borderTopWidth: 1.5,
    borderTopColor: C.tinta,
  },
  liquidoEtiqueta: { flex: 1, fontFamily: F.titulo, fontWeight: 700, fontSize: 11 },
  liquidoValor: { fontFamily: F.titulo, fontWeight: 800, fontSize: 19, textAlign: "right" },
  palabras: { fontSize: 8, color: C.gris, textAlign: "right", marginTop: 4, lineHeight: 1.4 },
});

function Ficha({ titulo, pares }: { titulo: string; pares: [string, string | undefined][] }) {
  return (
    <View style={L.ficha}>
      <Text style={L.fichaTitulo}>{titulo}</Text>
      {pares.map(([etiqueta, valor]) => (
        <View key={etiqueta} style={L.par}>
          <Text style={L.parEtiqueta}>{etiqueta}</Text>
          <Text style={L.parValor}>{valor?.trim() ? valor : "Sin registro"}</Text>
        </View>
      ))}
    </View>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={L.bloque}>
      <View style={L.bloqueCab} minPresenceAhead={60}>
        <Text style={L.bloqueTitulo}>{titulo}</Text>
        <Text style={L.bloqueMonto}>Monto</Text>
      </View>
      {children}
    </View>
  );
}

function Subtitulo({ children, nota }: { children: string; nota?: string }) {
  return (
    <View style={L.subtitulo} minPresenceAhead={30}>
      <Text style={L.subtituloTexto}>{children}</Text>
      {nota ? <Text style={L.subtituloNota}>{nota}</Text> : null}
    </View>
  );
}

/** Concepto con su detalle en gris en la misma línea, y el monto a la derecha. */
function Filas({ filas }: { filas: FilaMonto[] }) {
  return (
    <>
      {filas.map((f, i) => (
        <View key={`${i}-${f.concepto}`} style={L.fila} wrap={false}>
          <Text style={L.concepto}>
            {f.concepto}
            {f.detalle ? <Text style={L.detalle}>{`   ${f.detalle}`}</Text> : null}
          </Text>
          <Text style={L.monto}>{fmtCLP(f.monto)}</Text>
        </View>
      ))}
    </>
  );
}

function Subtotal({ etiqueta, monto }: { etiqueta: string; monto: number }) {
  return (
    <View style={L.subtotal} wrap={false}>
      <Text style={L.subtotalTexto}>{etiqueta}</Text>
      <Text style={L.subtotalMonto}>{fmtCLP(monto)}</Text>
    </View>
  );
}

function Total({ etiqueta, monto }: { etiqueta: string; monto: number }) {
  return (
    <View style={L.total} wrap={false}>
      <Text style={L.totalTexto}>{etiqueta}</Text>
      <Text style={L.totalMonto}>{fmtCLP(monto)}</Text>
    </View>
  );
}

/** Resumen final: haberes menos descuentos y el líquido, sin bloque negro. */
function Resumen({ haberes, descuentos, liquido }: { haberes: number; descuentos: number; liquido: number }) {
  return (
    <View style={L.resumen} wrap={false}>
      <View style={L.resumenCaja}>
        <View style={L.resumenFila}>
          <Text style={L.resumenEtiqueta}>Total haberes</Text>
          <Text style={L.resumenValor}>{fmtCLP(haberes)}</Text>
        </View>
        <View style={L.resumenFila}>
          <Text style={L.resumenEtiqueta}>Total descuentos</Text>
          <Text style={L.resumenValor}>{`-${fmtCLP(descuentos)}`}</Text>
        </View>
        <View style={L.liquido}>
          <Text style={L.liquidoEtiqueta}>Líquido a pagar</Text>
          <Text style={L.liquidoValor}>{fmtCLP(liquido)}</Text>
        </View>
        <Text style={L.palabras}>{`Son ${montoEnPalabras(liquido)}.`}</Text>
      </View>
    </View>
  );
}
