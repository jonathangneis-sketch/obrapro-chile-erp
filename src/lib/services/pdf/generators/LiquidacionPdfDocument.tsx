/**
 * OBRAPRO CHILE — Liquidación de Sueldo (PDF)
 *
 * Rediseñado 2026-10-08 (0.20.0) sobre los componentes de documento ObraPro
 * (`@/lib/pdf/marca`): membrete con el logo de la empresa, tipografías y
 * colores de ObraPro, y contenido de liquidación chilena completo:
 *
 *   - Haberes imponibles y no imponibles separados, cada uno con su total
 *     (antes había un solo "Total haberes" que mezclaba ambos).
 *   - Días trabajados, horas extra en horas y valor hora, base de cada
 *     cotización y base tributable del impuesto único.
 *   - Período en palabras y líquido en palabras.
 *   - SIN el costo empleador: es información interna de la empresa y este es
 *     el ejemplar que recibe el trabajador.
 *
 * ── Sobre el sello de verificación ──────────────────────────────────────────
 * No dice "verificado SII" ni "verificado DT": el QR apunta a la página de
 * verificación de ObraPro (/portal/verificar/[id]) y el texto lo aclara.
 * El código se deriva del contenido de la liquidación, no del archivo (ver
 * domain/hr/liquidacionVerificacion.ts).
 */
import React from "react";
import { View, Text } from "@react-pdf/renderer";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { resolverItemsNoImponibles, resolverItemsDescuentos } from "@/lib/domain/hr/itemsLiquidacion";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  TablaMontos,
  Destacado,
  DosColumnas,
  SelloVerificacion,
  Firmas,
  estilosDoc,
  type FilaMonto,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC, FUENTE, fmtCLP, fmtFechaDoc, montoEnPalabras, periodoEnPalabras } from "@/lib/pdf/marca/tokens";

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
  /** Matriz de módulos del QR (`@/lib/utils/qrMatrix`), dibujada como vectores. */
  qrMatriz?: readonly (readonly boolean[])[];
  verificationUrl: string;
  /** Código derivado del contenido de la liquidación (no del archivo). */
  codigoVerificacion: string;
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
  qrMatriz,
  verificationUrl,
  codigoVerificacion,
  numeroDocumento,
}: LiquidacionPdfProps) {
  const itemsImponibles = liq.itemsHaberesImponibles ?? [];
  const itemsNoImponibles = resolverItemsNoImponibles(liq).filter((i) => i.monto > 0);
  const itemsDescuentos = resolverItemsDescuentos(liq).filter((i) => i.monto > 0);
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
  if ((liq.horasExtrasMonto || 0) > 0) {
    imponibles.push({
      concepto: "Horas extraordinarias",
      detalle:
        liq.horasExtrasHoras && liq.valorHoraExtra
          ? `${liq.horasExtrasHoras.toLocaleString("es-CL")} h × ${fmtCLP(liq.valorHoraExtra)} (recargo 50%, Art. 32)`
          : "Recargo 50%, Art. 32 CT",
      monto: liq.horasExtrasMonto,
    });
  }
  if ((liq.gratificacionLegal || 0) > 0) {
    imponibles.push({ concepto: "Gratificación legal", detalle: "Art. 50 CT · 25% con tope de 4,75 IMM anual", monto: liq.gratificacionLegal });
  }
  for (const i of itemsImponibles) imponibles.push({ concepto: i.concepto, monto: i.monto });

  const salud = liq.descuentoSalud;
  const institucionSalud = (salud.institucion || "Fonasa").replace(/^fonasa$/i, "Fonasa").replace(/^isapre$/i, "Isapre");
  const legales: FilaMonto[] = [
    {
      concepto: `AFP ${liq.descuentoAFP.institucion ?? ""}`.trim(),
      detalle: `${pct(liq.descuentoAFP.porcentaje)} de la renta imponible (incluye comisión)`,
      monto: liq.descuentoAFP.monto,
      resta: true,
    },
    {
      concepto: `Salud ${institucionSalud}`,
      detalle: /isapre/i.test(institucionSalud) ? "Plan pactado (mínimo 7% legal)" : "7% de la renta imponible",
      monto: salud.monto,
      resta: true,
    },
  ];
  if (liq.descuentoSeguroCesantia > 0) {
    legales.push({ concepto: "Seguro de cesantía", detalle: "Aporte del trabajador (Ley 19.728)", monto: liq.descuentoSeguroCesantia, resta: true });
  }
  if ((liq.impuestoUnico ?? 0) > 0) {
    legales.push({ concepto: "Impuesto único de segunda categoría", detalle: "Art. 42 N°1 LIR · tabla del período", monto: liq.impuestoUnico ?? 0, resta: true });
  }
  const totalLegales = legales.reduce((s, f) => s + f.monto, 0);
  const otros: FilaMonto[] = itemsDescuentos.map((i) => ({ concepto: i.concepto, monto: i.monto, resta: true }));
  const totalOtros = otros.reduce((s, f) => s + f.monto, 0);

  const firmada = Boolean(liq.firmadaEn);

  return (
    <DocumentoObraPro
      tipo="Remuneraciones · Art. 54 Código del Trabajo"
      titulo="Liquidación de sueldo"
      subtitulo={periodoEnPalabras(liq.periodo)}
      numero={numeroDocumento}
      empresa={empresa}
      codigo={codigoVerificacion}
    >
      <Seccion numero="01" titulo="Trabajador">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Nombre", valor: `${trabajador.nombres} ${trabajador.apellidos}`.trim(), span: 2 },
            { etiqueta: "RUT", valor: trabajador.rut },
            { etiqueta: "Contrato", valor: TIPO_CONTRATO[liq.tipoContrato] ?? liq.tipoContrato },
            { etiqueta: "Cargo", valor: trabajador.cargo },
            { etiqueta: "Obra", valor: trabajador.proyectoNombre },
            { etiqueta: "Fecha de ingreso", valor: trabajador.fechaIngreso ? fmtFechaDoc(trabajador.fechaIngreso) : undefined },
            { etiqueta: "Días trabajados", valor: String(dias) },
          ]}
        />
      </Seccion>

      <DosColumnas
        izquierda={
          <>
            <Seccion numero="02" titulo="Haberes imponibles">
              <TablaMontos filas={imponibles} total={{ etiqueta: "Total imponible", monto: liq.totalImponible }} />
            </Seccion>
            {itemsNoImponibles.length > 0 ? (
              <Seccion numero="03" titulo="Haberes no imponibles" nota="Art. 41 inc. 2° CT">
                <TablaMontos
                  filas={itemsNoImponibles.map((i) => ({ concepto: i.concepto, monto: i.monto }))}
                  total={{ etiqueta: "Total no imponible", monto: liq.totalNoImponible }}
                />
              </Seccion>
            ) : null}
          </>
        }
        derecha={
          <>
            <Seccion numero={itemsNoImponibles.length > 0 ? "04" : "03"} titulo="Descuentos legales">
              <TablaMontos filas={legales} total={{ etiqueta: "Total descuentos legales", monto: totalLegales, resta: true }} />
            </Seccion>
            {otros.length > 0 ? (
              <Seccion numero={itemsNoImponibles.length > 0 ? "05" : "04"} titulo="Otros descuentos" nota="Art. 58 CT">
                <TablaMontos filas={otros} total={{ etiqueta: "Total otros descuentos", monto: totalOtros, resta: true }} />
              </Seccion>
            ) : null}
          </>
        }
      />

      <View style={{ flexDirection: "row", gap: 16, marginTop: 2, marginBottom: 14 }} wrap={false}>
        <View style={{ flex: 1 }}>
          <Resumen etiqueta="Total imponible" monto={liq.totalImponible} />
          <Resumen etiqueta="Total no imponible" monto={liq.totalNoImponible} />
          <Resumen etiqueta="Total haberes" monto={liq.totalHaberes} fuerte />
          <Resumen etiqueta="Total descuentos" monto={liq.totalDescuentos} resta fuerte />
        </View>
        <Destacado
          style={{ flex: 1 }}
          etiqueta="Líquido a pagar"
          valor={fmtCLP(liq.alcanceLiquido)}
          nota={`Son ${montoEnPalabras(liq.alcanceLiquido)}.`}
        />
      </View>

      <View style={{ flexDirection: "row", gap: 16 }} wrap={false}>
        <View style={{ flex: 1.25 }}>
          <SelloVerificacion
            titulo="Verificación del documento"
            estado={firmada ? `Firmada electrónicamente por el trabajador el ${fmtFechaDoc(liq.firmadaEn)}` : undefined}
            texto="Escanee el código o abra el enlace para comprobar que este ejemplar no fue alterado. Acredita la integridad del documento emitido con ObraPro; no es una validación del SII ni de la Dirección del Trabajo."
            codigo={codigoVerificacion}
            url={verificationUrl}
            qrMatriz={qrMatriz}
          />
        </View>
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Firmas
            style={{ marginTop: 0 }}
            firmas={[
              {
                nombre: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
                detalle: [`RUT ${trabajador.rut}`, "Recibí conforme el líquido indicado, sin cargos ni reparos que formular."],
              },
            ]}
          />
        </View>
      </View>
    </DocumentoObraPro>
  );
}

function Resumen({ etiqueta, monto, resta, fuerte }: { etiqueta: string; monto: number; resta?: boolean; fuerte?: boolean }) {
  return (
    <View style={[estilosDoc.fila, fuerte ? { borderBottomColor: COLOR_DOC.tinta } : {}]}>
      <Text style={[estilosDoc.filaConcepto, fuerte ? { fontWeight: 700 } : {}]}>{etiqueta}</Text>
      <Text
        style={[
          estilosDoc.filaMonto,
          { fontFamily: FUENTE.mono },
          fuerte ? { fontWeight: 700 } : {},
          resta ? { color: COLOR_DOC.negativo } : {},
        ]}
      >
        {resta ? `-${fmtCLP(monto)}` : fmtCLP(monto)}
      </Text>
    </View>
  );
}
