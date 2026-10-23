/**
 * OBRAPRO CHILE — Contrato de Trabajo (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer via `renderToBuffer()` en
 * Node desde `contratoPdfService.ts`.
 *
 * Rediseñado 2026-10-08 (0.20.0): identidad ObraPro, logo de la empresa y
 * redacción en cláusulas, como se firma un contrato en Chile. Cubre las
 * menciones del Art. 10 CT:
 *   N°1 lugar y fecha · N°2 individualización de las partes (nacionalidad,
 *   fecha de nacimiento, domicilio) · N°3 naturaleza de los servicios y lugar
 *   · N°4 remuneración, forma y período de pago · N°5 jornada · N°6 plazo ·
 *   N°7 beneficios adicionales (cláusulas especiales).
 * Lo que no fue pactado se imprime como línea en blanco para completar a mano,
 * nunca con un valor inventado.
 */
import React from "react";
import { View, Text } from "@react-pdf/renderer";
import type { ContratoTrabajo } from "@/types/rrhh";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  Parrafo,
  Tabla,
  Firmas,
  SelloVerificacion,
  Aviso,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { fmtCLP, fmtFechaDoc, fechaLarga } from "@/lib/pdf/marca/tokens";

const TIPO_LABEL: Record<string, string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo fijo",
  por_faena: "Por obra o faena",
  subcontrato: "Régimen de subcontratación",
};

const DISTRIBUCION_LABEL: Record<string, string> = {
  lunes_a_viernes: "cinco días, de lunes a viernes",
  lunes_a_sabado: "seis días, de lunes a sábado",
  turnos: "un sistema de turnos (Art. 38 CT)",
};

const PERIODO_PAGO_LABEL: Record<string, string> = {
  mensual: "mensual",
  quincenal: "quincenal",
  semanal: "semanal",
};

const BLANCO = "____________________";

export interface ContratoPdfProps {
  contrato: ContratoTrabajo;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    direccion?: string;
    comuna?: string;
    nacionalidad?: string;
    estadoCivil?: string;
    fechaNacimiento?: unknown;
    afp?: string;
    prevision?: string;
    correo?: string;
  };
  empresa: EmpresaDocumento;
  /** Código de verificación del contenido del documento. */
  codigoVerificacion: string;
  /** URL del portal de verificación. */
  verificationUrl: string;
  /** Número de documento (ej. "CONTRATO-2026-08-ABCDEF"). */
  numeroDocumento: string;
}

export function ContratoPdfDocument({
  contrato,
  trabajador,
  empresa,
  codigoVerificacion,
  verificationUrl,
  numeroDocumento,
}: ContratoPdfProps) {
  const nombre = `${trabajador.nombres} ${trabajador.apellidos}`.trim();
  const firmado = Boolean(contrato.firmadaEn || contrato.firmado);
  const exenta = contrato.jornadaTipo === "exenta";
  const lugarTrabajo = contrato.lugarTrabajo || contrato.proyectoNombre;
  const domicilioTrabajador = [trabajador.direccion, trabajador.comuna].filter(Boolean).join(", ");
  const distribucion =
    (contrato.distribucionJornada && DISTRIBUCION_LABEL[contrato.distribucionJornada]) ||
    (contrato.distribucionDias ? `${contrato.distribucionDias} días a la semana` : undefined);

  const clausulasEspeciales = (contrato.clausulas ?? "")
    .split("\n")
    .map((c) => c.replace(/^[-•]\s*/, "").trim())
    .filter(Boolean);

  const filasRemuneracion: [string, string, string][] = [["Sueldo base", "Imponible", fmtCLP(contrato.sueldoBase)]];
  if (contrato.bonoColacion) filasRemuneracion.push(["Asignación de colación", "No imponible", fmtCLP(contrato.bonoColacion)]);
  if (contrato.bonoMovilizacion) filasRemuneracion.push(["Asignación de movilización", "No imponible", fmtCLP(contrato.bonoMovilizacion)]);
  if (contrato.viaticos) filasRemuneracion.push(["Viáticos", "No imponible", fmtCLP(contrato.viaticos)]);

  const ORDINALES = ["PRIMERO", "SEGUNDO", "TERCERO", "CUARTO", "QUINTO", "SEXTO", "SÉPTIMO", "OCTAVO", "NOVENO", "DÉCIMO", "UNDÉCIMO"];
  let n = 0;
  const ord = () => ORDINALES[n++];

  const plazo =
    contrato.tipoContrato === "indefinido"
      ? "El presente contrato es de duración indefinida."
      : contrato.tipoContrato === "por_faena"
        ? `El presente contrato durará hasta la conclusión de la obra o faena para la que se contrata${
            contrato.proyectoNombre ? ` (${contrato.proyectoNombre})` : ""
          }${contrato.fechaTermino ? `, estimada para el ${fmtFechaDoc(contrato.fechaTermino)}` : ""} (Arts. 10 bis y 159 N°5 CT).`
        : `El presente contrato es a plazo fijo y vence el ${contrato.fechaTermino ? fmtFechaDoc(contrato.fechaTermino) : BLANCO} (Art. 159 N°4 CT).`;

  return (
    <DocumentoObraPro
      tipo="Art. 10 Código del Trabajo"
      titulo="Contrato de trabajo"
      subtitulo={TIPO_LABEL[contrato.tipoContrato ?? "indefinido"] ?? contrato.tipoContrato}
      numero={numeroDocumento}
      empresa={empresa}
      codigo={codigoVerificacion}
    >
      <Parrafo>
        En {contrato.lugarCelebracion || empresa.comuna || BLANCO}, a{" "}
        {contrato.fechaCelebracion ? fechaLarga(contrato.fechaCelebracion) : BLANCO}, entre las partes que se individualizan
        a continuación se celebra el siguiente contrato de trabajo.
      </Parrafo>

      <Seccion titulo="Partes">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Empleador", valor: empresa.nombre, span: 2 },
            { etiqueta: "RUT", valor: empresa.rut },
            { etiqueta: "Giro", valor: empresa.giro },
            { etiqueta: "Representado por", valor: empresa.representante ?? BLANCO, span: 2 },
            { etiqueta: "RUT representante", valor: empresa.rutRepresentante ?? BLANCO },
            { etiqueta: "Domicilio", valor: [empresa.direccion, empresa.comuna].filter(Boolean).join(", ") || BLANCO },
            { etiqueta: "Correo electrónico", valor: empresa.email ?? BLANCO, span: 2 },
            { etiqueta: "Trabajador", valor: nombre, span: 2 },
            { etiqueta: "RUT", valor: trabajador.rut },
            { etiqueta: "Nacionalidad", valor: trabajador.nacionalidad ?? BLANCO },
            { etiqueta: "Fecha de nacimiento", valor: trabajador.fechaNacimiento ? fmtFechaDoc(trabajador.fechaNacimiento) : BLANCO },
            { etiqueta: "Estado civil", valor: trabajador.estadoCivil ?? BLANCO },
            { etiqueta: "Domicilio", valor: domicilioTrabajador || BLANCO, span: 2 },
            { etiqueta: "Correo electrónico", valor: trabajador.correo ?? BLANCO, span: 2 },
          ]}
        />
      </Seccion>

      <Seccion titulo="Cláusulas">
        <Clausula titulo={`${ord()}: Naturaleza de los servicios`}>
          El trabajador se obliga a desempeñarse como {contrato.cargo || trabajador.cargo || BLANCO}, realizando las siguientes
          labores: {contrato.funciones || BLANCO}.
        </Clausula>
        <Clausula titulo={`${ord()}: Lugar de trabajo`}>
          Los servicios se prestarán en {lugarTrabajo || BLANCO}, sin perjuicio de que el empleador pueda destinar al trabajador
          a otro lugar o ciudad dentro de las condiciones del Art. 12 del Código del Trabajo.
        </Clausula>
        <Clausula titulo={`${ord()}: Jornada de trabajo`}>
          {exenta
            ? "El trabajador queda excluido de la limitación de jornada conforme al Art. 22 inciso 2° del Código del Trabajo."
            : `La jornada ordinaria será de ${contrato.jornadaHorasSemanales ?? BLANCO} horas semanales${
                contrato.jornadaTipo === "parcial" ? " (jornada parcial, Art. 40 bis CT)" : ""
              }, distribuidas en ${distribucion ?? BLANCO}, con el siguiente horario: ${contrato.horario || BLANCO}. Se otorgará un descanso de ${
                contrato.colacionMinutos ?? BLANCO
              } minutos para colación, que no se imputa a la jornada (Art. 34 CT). Las horas extraordinarias se pactarán por escrito y se pagarán con el recargo legal; las partes podrán acordar por escrito compensarlas con días adicionales de feriado (Art. 32 CT).`}
        </Clausula>
        <Clausula titulo={`${ord()}: Remuneración`}>El empleador pagará al trabajador la siguiente remuneración mensual:</Clausula>
        <View style={{ marginBottom: 6, marginLeft: 14 }} wrap={false}>
          <Tabla
            columnas={[
              { titulo: "Concepto", ancho: 3 },
              { titulo: "Tipo", ancho: 1.4 },
              { titulo: "Monto mensual", ancho: 1.4, alinear: "right", mono: true },
            ]}
            filas={filasRemuneracion}
          />
        </View>
        <Parrafo style={{ marginLeft: 14 }}>
          Además, se pagará la gratificación legal del Art. 50 del Código del Trabajo (25% de lo devengado, con tope anual de 4,75
          ingresos mínimos mensuales), anticipada mensualmente.
        </Parrafo>
        <Clausula titulo={`${ord()}: Forma y período de pago`}>
          La remuneración se pagará en forma {contrato.periodoPago ? PERIODO_PAGO_LABEL[contrato.periodoPago] : BLANCO}, mediante{" "}
          {(contrato.formaPago || BLANCO).toLowerCase()}, a más tardar el último día hábil de cada período (Arts. 44 y 55 CT). A solicitud del trabajador, el pago podrá
          hacerse con cheque, vale vista o transferencia electrónica a su cuenta, sin costo para él (Art. 54 inc. 2° CT). De ella se
          deducirán las cotizaciones previsionales, de salud, el seguro de cesantía, los impuestos y las demás deducciones que
          permite el Art. 58 CT.
        </Clausula>
        <Clausula titulo={`${ord()}: Duración`}>
          {plazo} El trabajador ingresa a prestar servicios el {fmtFechaDoc(contrato.fechaInicio)}.
        </Clausula>
        <Clausula titulo={`${ord()}: Obligaciones del trabajador`}>
          El trabajador se obliga a cumplir el Reglamento Interno de Orden, Higiene y Seguridad, cuya copia declara recibir (Art. 156
          CT), a usar los elementos de protección personal que se le entreguen y a respetar las medidas preventivas informadas
          conforme a la Ley 16.744 y al D.S. 44/2024.
        </Clausula>
        {clausulasEspeciales.length > 0 ? (
          <Clausula titulo={`${ord()}: Cláusulas especiales`}>{clausulasEspeciales.join(" ")}</Clausula>
        ) : null}
        <Clausula titulo={`${ord()}: Ejemplares`}>
          El presente contrato se firma en dos ejemplares, quedando uno en poder de cada parte. El trabajador declara haber recibido
          el suyo (Art. 9 CT). El empleador mantendrá en el lugar de trabajo un ejemplar firmado y registrará el contrato en el
          sitio electrónico de la Dirección del Trabajo dentro de los 15 días siguientes a su celebración (Art. 9 bis CT).
        </Clausula>
      </Seccion>

      {!firmado ? (
        <Aviso>
          Pendiente de firma. El empleador debe escriturar el contrato dentro de 15 días desde la incorporación del trabajador, o de 5
          días si es por obra o faena o dura menos de 30 días (Art. 9 CT). Debe además registrarlo en el sitio electrónico de la
          Dirección del Trabajo dentro de los 15 días siguientes a su celebración (Art. 9 bis CT).
        </Aviso>
      ) : null}

      <Firmas
        firmas={[
          {
            nombre: empresa.representante ?? empresa.nombre,
            detalle: [empresa.rutRepresentante ? `RUT ${empresa.rutRepresentante}` : undefined, `p.p. ${empresa.nombre}`, "EMPLEADOR"],
          },
          { nombre, detalle: [`RUT ${trabajador.rut}`, "TRABAJADOR"] },
        ]}
      />

      <View style={{ marginTop: 16 }}>
        <SelloVerificacion
          titulo="Verificación del documento"
          estado={firmado ? `Firmado electrónicamente por el trabajador el ${fmtFechaDoc(contrato.firmadaEn)}` : undefined}
          texto="Abra el enlace para comprobar que este ejemplar no fue alterado. Acredita la integridad del documento emitido con ObraPro."
          codigo={codigoVerificacion}
          url={verificationUrl}
        />
      </View>
    </DocumentoObraPro>
  );
}

function Clausula({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 6 }} wrap={false}>
      <Text style={{ fontWeight: 700, fontSize: 8.3, marginBottom: 1.5 }}>{titulo}</Text>
      <Parrafo style={{ marginBottom: 0 }}>{children}</Parrafo>
    </View>
  );
}
