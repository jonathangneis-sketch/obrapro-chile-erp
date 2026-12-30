/**
 * OBRAPRO CHILE — Liquidación de sueldo (PDF)
 *
 * Diseño del 30-dic-2026 (pedido del dueño: «está horrible el formato» y
 * «quítale ese cuadro negro grande»). Reemplaza al del 25-dic:
 *
 *   - Arriba el logo de la empresa, el título, el mes y el N° de documento.
 *   - Dos fichas claras lado a lado: Empleador (razón social, RUT, domicilio)
 *     y Trabajador (nombre, RUT, cargo, contrato con fecha de ingreso, obra).
 *   - Haberes y descuentos en UNA columna, con letra más grande (se lee
 *     mejor en el celular y se imprime igual de bien): imponibles y no
 *     imponibles con su total; descuentos legales y otros descuentos.
 *   - Al pie, la firma de recibo a la izquierda y el resumen a la derecha:
 *     total haberes, total descuentos y el líquido con la cifra en letras.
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
import { View } from "@react-pdf/renderer";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { resolverItemsNoImponibles, resolverItemsDescuentos } from "@/lib/domain/hr/itemsLiquidacion";
import { DocumentoObraPro, Firmas, type FilaMonto } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { fmtCLP, fmtFechaDoc, periodoEnPalabras } from "@/lib/pdf/marca/tokens";
import { Bloque, Ficha, Filas, Resumen, Subtitulo, Subtotal, Total, estilosLiquidacion as L } from "./LiquidacionPdfPiezas";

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
  // Tipo de contrato y fecha de ingreso en una línea. Los días trabajados y las
  // ausencias ya van en el detalle del sueldo base.
  const tipo = TIPO_CONTRATO[liq.tipoContrato] ?? liq.tipoContrato;
  const contrato = trabajador.fechaIngreso ? `${tipo}, desde ${fmtFechaDoc(trabajador.fechaIngreso)}` : tipo;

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
            ["Contrato", contrato],
            ["Obra", trabajador.proyectoNombre],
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

      {/* Al pie: la firma de recibo a la izquierda y el resumen con el líquido a la derecha. */}
      <View style={L.cierre} wrap={false}>
        <View style={L.cierreFirma}>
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
        <Resumen haberes={liq.totalHaberes} descuentos={liq.totalDescuentos} liquido={liq.alcanceLiquido} />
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
