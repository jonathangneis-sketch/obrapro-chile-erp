/**
 * OBRAPRO CHILE — Carta de Aviso de Término (Art. 162 CT) — PDF
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer vía `renderToBuffer()`.
 *
 * La carta del Art. 162 es el documento que el EMPLEADOR envía al trabajador
 * para poner término al contrato por causales del Art. 159 N°4, 5 y 6, y por
 * los Arts. 160 y 161. Sin ella, el despido es nulo aunque la causal exista.
 *
 * Requisitos legales que este PDF cumple:
 *   — Debe entregarse al trabajador en el mismo día del despido o dentro de
 *     los 3 días hábiles siguientes (Art. 162 inc. 1° CT).
 *   — Debe indicar la causal y los hechos en que se funda (Art. 162 inc. 1°).
 *   — Si la causal es Art. 161 o 161 inc. 2°, debe incluir la oferta de
 *     indemnización o el aviso de 30 días (Art. 162 inc. 4°).
 *   — Copia obligatoria a la Inspección del Trabajo dentro del mismo plazo.
 *   — La declaración de cotizaciones pagadas al día (Art. 162 inc. 5°) se
 *     incluye automáticamente en las causales que obligan a ella (160, 161).
 */
import React from "react";
import { View } from "@react-pdf/renderer";
import type { CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { CAUSAL_FINIQUITO_LABELS } from "@/lib/domain/hr/finiquitoCalculos";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  Parrafo,
  Aviso,
  Firmas,
  SelloVerificacion,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { fmtCLP, fmtFechaDoc, fechaLarga } from "@/lib/pdf/marca/tokens";

/** Causales del Art. 160 o Art. 161 — obligan a declarar cotizaciones al día. */
const REQUIERE_DECLARACION_COTI = /^(160|161)/;

/** Causales que dan 30 días de aviso previo o la indemnización sustitutiva. */
const REQUIERE_AVISO_PREVIO = /^161/;

export interface CartaAviso162 {
  id: string;
  organizationId: string;
  trabajadorId: string;
  causal: CausalFiniquito;
  /** Descripción de los hechos en que se funda la causal (Art. 162 inc. 1°). */
  hechos: string;
  /** Fecha efectiva de término del contrato. */
  fechaTermino: unknown;
  /**
   * Cuando la causal es Art. 161, indica si se pagará la indemnización
   * sustitutiva del aviso (true) o se da el aviso previo de 30 días (false).
   */
  pagaIndemnizacionSustitutiva?: boolean;
  /**
   * Monto de la indemnización sustitutiva del aviso (una remuneración mensual,
   * Art. 162 inc. 4°). Solo relevante cuando `pagaIndemnizacionSustitutiva` es
   * true.
   */
  montoSustitutiva?: number;
  /**
   * La empresa declara que cotizaciones están pagadas al último día del mes
   * anterior — obligatorio verificar antes de emitir la carta.
   */
  cotizacionesPagadas: boolean;
  /** Número de copia enviada a la Inspección del Trabajo. */
  folioInspeccion?: string;

  // Control
  firmado: boolean;
  firmadaEn?: string;
  creadoEn?: unknown;
}

export interface CartaAviso162PdfProps {
  carta: CartaAviso162;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    fechaIngreso?: unknown;
  };
  empresa: EmpresaDocumento;
  codigoVerificacion: string;
  verificationUrl: string;
  numeroDocumento: string;
}

const BLANCO = "____________________";

export function CartaAvisoPdfDocument({
  carta,
  trabajador,
  empresa,
  codigoVerificacion,
  verificationUrl,
  numeroDocumento,
}: CartaAviso162PdfProps) {
  const nombre = `${trabajador.nombres} ${trabajador.apellidos}`.trim();
  const firmado = Boolean(carta.firmado && carta.firmadaEn);
  const causalLabel = CAUSAL_FINIQUITO_LABELS[carta.causal] ?? carta.causal;
  const requiereCoti = REQUIERE_DECLARACION_COTI.test(carta.causal);
  const requiereAviso = REQUIERE_AVISO_PREVIO.test(carta.causal);
  const fechaTermino = fmtFechaDoc(carta.fechaTermino);
  const lugar = empresa.comuna ?? BLANCO;

  return (
    <DocumentoObraPro
      tipo="Art. 162 Código del Trabajo"
      titulo="Carta de aviso de término"
      subtitulo={`Término el ${fechaTermino}`}
      numero={numeroDocumento}
      empresa={empresa}
      codigo={codigoVerificacion}
    >
      {/* ── Destinatario ────────────────────────────────────────────────────── */}
      <Parrafo>
        {lugar}, {fechaLarga(new Date())}
      </Parrafo>
      <Parrafo>
        Señor(a){"\n"}
        {nombre}
        {"\n"}
        RUT {trabajador.rut}
        {"\n"}
        {trabajador.cargo ? `Cargo: ${trabajador.cargo}` : ""}
      </Parrafo>

      {/* ── Datos del trabajador y la relación laboral ──────────────────────── */}
      <Seccion numero="01" titulo="Relación laboral">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Empleador", valor: empresa.nombre, span: 2 },
            { etiqueta: "RUT empleador", valor: empresa.rut },
            {
              etiqueta: "Representante",
              valor: empresa.representante ?? BLANCO,
            },
            { etiqueta: "Trabajador", valor: nombre, span: 2 },
            { etiqueta: "RUT trabajador", valor: trabajador.rut },
            { etiqueta: "Cargo", valor: trabajador.cargo ?? BLANCO },
            {
              etiqueta: "Fecha de ingreso",
              valor: trabajador.fechaIngreso
                ? fmtFechaDoc(trabajador.fechaIngreso)
                : BLANCO,
            },
            { etiqueta: "Fecha de término", valor: fechaTermino, span: 2 },
          ]}
        />
      </Seccion>

      {/* ── Causal de término ───────────────────────────────────────────────── */}
      <Seccion numero="02" titulo="Causal de término">
        <Parrafo>
          Por medio de la presente carta, y de conformidad con lo dispuesto en
          el Art. 162 del Código del Trabajo, comunico a usted que la empresa
          pone término a su contrato de trabajo a contar del {fechaTermino},
          invocando la siguiente causal:
        </Parrafo>
        <Parrafo>
          <strong>{causalLabel}.</strong>
        </Parrafo>
      </Seccion>

      {/* ── Hechos que fundan la causal ──────────────────────────────────────── */}
      <Seccion numero="03" titulo="Hechos en que se funda la causal">
        <Parrafo>{carta.hechos || BLANCO}</Parrafo>
      </Seccion>

      {/* ── Aviso previo / indemnización sustitutiva (Art. 161 / 162 inc. 4°) ─ */}
      {requiereAviso && (
        <Seccion
          numero="04"
          titulo={
            carta.pagaIndemnizacionSustitutiva
              ? "Indemnización sustitutiva del aviso previo"
              : "Aviso previo (Art. 161 CT)"
          }
        >
          {carta.pagaIndemnizacionSustitutiva ? (
            <Parrafo>
              La empresa opta por pagar la indemnización sustitutiva del aviso
              previo equivalente a una remuneración mensual (Art. 162 inc. 4°
              CT), por un monto de{" "}
              {carta.montoSustitutiva != null
                ? fmtCLP(carta.montoSustitutiva)
                : BLANCO}
              , suma que se incluirá en el finiquito.
            </Parrafo>
          ) : (
            <Parrafo>
              En cumplimiento del Art. 161 del Código del Trabajo, la empresa
              otorga al trabajador el aviso previo de 30 días, contados desde la
              fecha de esta carta. La fecha de término efectiva del contrato
              será el {fechaTermino}.
            </Parrafo>
          )}
        </Seccion>
      )}

      {/* ── Declaración de cotizaciones al día (Art. 162 inc. 5°) ──────────── */}
      {requiereCoti && (
        <Seccion
          numero={requiereAviso ? "05" : "04"}
          titulo="Declaración de cotizaciones (Art. 162 inc. 5° CT)"
        >
          {carta.cotizacionesPagadas ? (
            <Parrafo>
              La empresa declara que las cotizaciones previsionales y de salud
              del trabajador se encuentran íntegramente pagadas hasta el último
              día del mes anterior a la fecha de término, lo que acredita con
              los certificados de las instituciones previsionales
              correspondientes, en cumplimiento del Art. 162 inc. 5° del Código
              del Trabajo.
            </Parrafo>
          ) : (
            <Aviso titulo="⚠ Cotizaciones pendientes">
              La empresa declara que existen cotizaciones adeudadas. El despido
              no producirá el efecto de poner término al contrato hasta que se
              acredite el pago de las cotizaciones morosas (Art. 162 inc. 5°
              CT). Se adjuntan los certificados correspondientes.
            </Aviso>
          )}
        </Seccion>
      )}

      {/* ── Instrucciones legales ─────────────────────────────────────────────── */}
      <Aviso titulo="Obligaciones legales (Art. 162 CT)">
        Esta carta debe entregarse al trabajador en el día del despido o dentro
        de los 3 días hábiles siguientes. Una copia debe enviarse a la
        Inspección del Trabajo dentro del mismo plazo.
        {carta.folioInspeccion ? `  Folio IT: ${carta.folioInspeccion}.` : ""}
      </Aviso>

      {/* ── Firmas ─────────────────────────────────────────────────────────────── */}
      <Firmas
        firmas={[
          {
            nombre: empresa.representante ?? empresa.nombre,
            detalle: [
              empresa.rutRepresentante
                ? `RUT ${empresa.rutRepresentante}`
                : undefined,
              `p.p. ${empresa.nombre}`,
              "EMPLEADOR",
            ],
          },
          {
            nombre,
            detalle: [
              `RUT ${trabajador.rut}`,
              "RECIBÍ CONFORME",
              "Fecha: _______________",
            ],
          },
        ]}
      />

      {/* ── Sello de verificación ─────────────────────────────────────────────── */}
      <View style={{ marginTop: 16 }}>
        <SelloVerificacion
          titulo="Verificación del documento"
          estado={
            firmado
              ? `Registrado electrónicamente el ${fmtFechaDoc(carta.firmadaEn)}`
              : undefined
          }
          texto="Abra el enlace para comprobar que este ejemplar no fue alterado. Acredita la integridad del documento emitido con ObraPro."
          codigo={codigoVerificacion}
          url={verificationUrl}
        />
      </View>
    </DocumentoObraPro>
  );
}
