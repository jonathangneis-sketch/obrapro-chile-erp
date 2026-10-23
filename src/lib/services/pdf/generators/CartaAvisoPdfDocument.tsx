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
 *     incluye automáticamente en las causales que obligan a ella (159 N°4, 5 y
 *     6, 160 y 161).
 */
import React from "react";
import { View, Text } from "@react-pdf/renderer";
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

/**
 * Causales que obligan a informar el estado de pago de las cotizaciones
 * (Art. 162 inc. 5°): las de los incisos precedentes, es decir 159 N°4, 5 y 6,
 * 160 y 161. Antes solo se consideraban 160 y 161 y la carta por vencimiento
 * de plazo, fin de obra o fuerza mayor salía sin la declaración.
 */
const REQUIERE_DECLARACION_COTI = /^(159_4|159_5|159_6|160|161|163_bis)/;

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
  const plazoEntrega = carta.causal === "159_6" ? "6 días hábiles" : "3 días hábiles";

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
          {/* react-pdf no entiende <strong>: sin <Text> la causal no se imprimía. */}
          <Text style={{ fontWeight: 700 }}>{causalLabel}.</Text>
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

      {/* ── Finiquito y reserva de derechos (modelo DT) ───────────────────────── */}
      <Seccion titulo="Finiquito y reserva de derechos">
        <Parrafo>
          Su finiquito se otorgará y pagará de forma presencial ante ministro de fe o por vía electrónica en el sitio de la
          Dirección del Trabajo (con Clave Única), a elección suya; en este último caso el pago se realiza por la Tesorería
          General de la República. En el finiquito usted podrá formular reserva de derechos conforme al Art. 162 del Código del
          Trabajo, sin que ello impida recibir los montos ya acordados.
        </Parrafo>
      </Seccion>

      {/* ── Instrucciones legales ─────────────────────────────────────────────── */}
      <Aviso titulo="Obligaciones legales (Art. 162 CT)">
        Esta carta debe entregarse al trabajador en el día del despido o dentro
        de los {plazoEntrega} siguientes (se cuenta el sábado como día hábil), o
        enviarse por correo certificado al último domicilio registrado en el
        contrato. Una copia debe remitirse a la Inspección del Trabajo dentro del
        mismo plazo. Si la causal es del Art. 161, el aviso debe darse con al menos
        30 días de anticipación.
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
