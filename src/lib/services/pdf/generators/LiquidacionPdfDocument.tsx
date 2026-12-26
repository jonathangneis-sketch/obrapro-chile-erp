/**
 * OBRAPRO CHILE — Liquidación de Sueldo (PDF)
 *
 * Rediseñado 2026-10-08 (0.20.0) sobre los componentes de documento ObraPro
 * (`@/lib/pdf/marca`) y ajustado el 2026-12-25 al diseño operativo aprobado por
 * el dueño: logo arriba, ficha del trabajador con la empresa, haberes y
 * descuentos en dos columnas con su total, y el líquido a ancho completo.
 * El QR y el código de verificación son internos y no se imprimen (el servicio
 * los sigue generando y guardando). Contenido de liquidación chilena completo:
 *
 *   - Haberes imponibles y no imponibles separados, cada uno con su total
 *     (antes había un solo "Total haberes" que mezclaba ambos).
 *   - Días trabajados, horas extra en horas y valor hora, base de cada
 *     cotización y base tributable del impuesto único.
 *   - Período en palabras y líquido en palabras.
 *   - SIN el costo empleador: es información interna de la empresa y este es
 *     el ejemplar que recibe el trabajador.
 *
 * ── Sobre la verificación ───────────────────────────────────────────────────
 * El código y el QR (página /portal/verificar/[id]) son de uso interno: el
 * servicio de liquidaciones los genera y guarda con el documento, pero el
 * ejemplar del trabajador no los imprime. El código se deriva del contenido de
 * la liquidación, no del archivo (ver domain/hr/liquidacionVerificacion.ts).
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
  DosColumnas,
  Firmas,
  estilosDoc,
  type FilaMonto,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC, fmtCLP, fmtFechaDoc, montoEnPalabras, periodoEnPalabras } from "@/lib/pdf/marca/tokens";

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

/** Una sola línea con la empresa: razón social, RUT y domicilio. */
export function lineaEmpresa(empresa: EmpresaDocumento): string {
  const domicilio = [empresa.direccion, empresa.comuna].filter(Boolean).join(", ");
  return [empresa.nombre, empresa.rut ? `RUT ${empresa.rut}` : "", domicilio].filter(Boolean).join(" · ");
}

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
  const otros: FilaMonto[] = itemsDescuentos.map((i) => ({ concepto: i.concepto, detalle: "Art. 58 CT", monto: i.monto, resta: true }));

  const firmada = Boolean(liq.firmadaEn);
  const nombreCompleto = `${trabajador.nombres} ${trabajador.apellidos}`.trim();

  return (
    <DocumentoObraPro
      tipo="Remuneraciones · Art. 54 Código del Trabajo"
      titulo="Liquidación de sueldo"
      subtitulo={periodoEnPalabras(liq.periodo)}
      numero={numeroDocumento}
      empresa={empresa}
      membrete="marca"
    >
      <Seccion numero="01" titulo="Trabajador">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Nombre", valor: nombreCompleto, span: 2 },
            { etiqueta: "RUT", valor: trabajador.rut },
            { etiqueta: "Contrato", valor: TIPO_CONTRATO[liq.tipoContrato] ?? liq.tipoContrato },
            { etiqueta: "Cargo", valor: trabajador.cargo },
            { etiqueta: "Días trabajados", valor: String(dias) },
            { etiqueta: "Unidad de negocio", valor: trabajador.proyectoNombre },
            { etiqueta: "Fecha de ingreso", valor: trabajador.fechaIngreso ? fmtFechaDoc(trabajador.fechaIngreso) : undefined },
            { etiqueta: "Empresa", valor: lineaEmpresa(empresa), span: 4 },
          ]}
        />
      </Seccion>

      <DosColumnas
        izquierda={
          <>
            <Seccion numero="02" titulo="Haberes imponibles">
              <TablaMontos
                filas={imponibles}
                total={{ etiqueta: hayNoImponibles ? "Total imponible" : "Total haberes", monto: liq.totalImponible }}
              />
            </Seccion>
            {hayNoImponibles ? (
              <Seccion numero="03" titulo="Haberes no imponibles" nota="Art. 41 inc. 2° CT">
                <TablaMontos
                  filas={itemsNoImponibles.map((i) => ({ concepto: i.concepto, monto: i.monto }))}
                  total={{ etiqueta: "Total no imponible", monto: liq.totalNoImponible }}
                />
                <TablaMontos filas={[]} total={{ etiqueta: "Total haberes", monto: liq.totalHaberes }} />
              </Seccion>
            ) : null}
          </>
        }
        derecha={
          <Seccion numero={hayNoImponibles ? "04" : "03"} titulo="Descuentos">
            <TablaMontos
              filas={[...legales, ...otros]}
              total={{ etiqueta: "Total descuentos", monto: liq.totalDescuentos, resta: true }}
            />
          </Seccion>
        }
      />

      <LiquidoAPagar monto={liq.alcanceLiquido} />

      <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 26 }} wrap={false}>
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

/** Bloque negro con el líquido, a ancho completo, con la cifra en letras. */
function LiquidoAPagar({ monto }: { monto: number }) {
  return (
    <View
      style={{
        backgroundColor: COLOR_DOC.tinta,
        borderRadius: 4,
        paddingVertical: 13,
        paddingHorizontal: 16,
        marginTop: 2,
        marginBottom: 14,
      }}
      wrap={false}
    >
      <Text style={[estilosDoc.destacadoEtiqueta, { letterSpacing: 2 }]}>Líquido a pagar</Text>
      <Text style={[estilosDoc.destacadoValor, { fontSize: 30 }]}>{fmtCLP(monto)}</Text>
      <Text style={estilosDoc.destacadoNota}>{`Son ${montoEnPalabras(monto)}.`}</Text>
    </View>
  );
}
