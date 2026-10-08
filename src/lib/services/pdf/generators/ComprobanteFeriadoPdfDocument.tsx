/**
 * OBRAPRO CHILE — Comprobante de Feriado Legal (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer.
 *
 * Rediseñado 2026-10-08 (0.20.0) con los componentes ObraPro y el logo de la
 * empresa. Corrección legal: el texto decía que los días hábiles se cuentan
 * "de lunes a sábado"; para el feriado el sábado es SIEMPRE inhábil (Art. 69
 * CT), se cuentan de lunes a viernes sin festivos. Fechas en DD-MM-AAAA.
 */
import React from "react";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  Destacado,
  Parrafo,
  Firmas,
  SelloVerificacion,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { fmtFechaDoc } from "@/lib/pdf/marca/tokens";
import { View } from "@react-pdf/renderer";

export interface ComprobanteFeriadoProps {
  solicitudId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  cargoId: string;
  /** Membrete de la empresa con su logo. Si falta se arma con `empresaNombre`/`empresaRut`. */
  empresa?: EmpresaDocumento;
  empresaNombre: string;
  empresaRut: string;
  aprobadoPorNombre: string;
  fechaInicio: string;
  fechaFin: string;
  diasHabiles: number;
  saldoAnterior: number;
  saldoRestante: number;
  aprobadoEn: string;
  codigoVerificacion: string;
}

const dias = (n: number) => `${n.toLocaleString("es-CL")} día${n === 1 ? "" : "s"} hábil${n === 1 ? "" : "es"}`;

export function ComprobanteFeriadoPdfDocument({
  solicitudId,
  trabajadorNombre,
  trabajadorRut,
  cargoId,
  empresa,
  empresaNombre,
  empresaRut,
  aprobadoPorNombre,
  fechaInicio,
  fechaFin,
  diasHabiles,
  saldoAnterior,
  saldoRestante,
  aprobadoEn,
  codigoVerificacion,
}: ComprobanteFeriadoProps) {
  const emp: EmpresaDocumento = empresa ?? { nombre: empresaNombre, rut: empresaRut };
  return (
    <DocumentoObraPro
      tipo="Feriado anual · Arts. 67 a 76 Código del Trabajo"
      titulo="Comprobante de feriado legal"
      subtitulo={`${fmtFechaDoc(fechaInicio)} al ${fmtFechaDoc(fechaFin)}`}
      numero={solicitudId.toUpperCase().slice(0, 12)}
      empresa={emp}
      codigo={codigoVerificacion}
    >
      <Seccion numero="01" titulo="Trabajador">
        <Datos
          columnas={3}
          items={[
            { etiqueta: "Nombre", valor: trabajadorNombre },
            { etiqueta: "RUT", valor: trabajadorRut },
            { etiqueta: "Cargo", valor: cargoId },
          ]}
        />
      </Seccion>

      <Seccion numero="02" titulo="Feriado aprobado">
        <View style={{ flexDirection: "row", gap: 14 }}>
          <View style={{ flex: 1.4 }}>
            <Datos
              columnas={2}
              items={[
                { etiqueta: "Desde", valor: fmtFechaDoc(fechaInicio) },
                { etiqueta: "Hasta (inclusive)", valor: fmtFechaDoc(fechaFin) },
                { etiqueta: "Días hábiles", valor: dias(diasHabiles) },
                { etiqueta: "Saldo antes de esta solicitud", valor: dias(saldoAnterior) },
                { etiqueta: "Aprobado por", valor: aprobadoPorNombre },
                { etiqueta: "Fecha de aprobación", valor: fmtFechaDoc(aprobadoEn) },
              ]}
            />
          </View>
          <Destacado style={{ flex: 1 }} etiqueta="Saldo disponible" valor={dias(saldoRestante)} nota="Después de descontar este feriado." />
        </View>
      </Seccion>

      <Seccion numero="03" titulo="Base legal">
        <Parrafo>
          El trabajador con más de un año de servicio tiene derecho a 15 días hábiles de feriado anual con remuneración íntegra (Art.
          67 CT), más un día por cada tres nuevos años trabajados sobre diez años de servicio (feriado progresivo, Art. 68). Para el
          feriado, el sábado se considera siempre inhábil (Art. 69): los días se cuentan de lunes a viernes, sin festivos. El
          feriado puede fraccionarse de común acuerdo, siempre que una fracción sea de al menos diez días hábiles continuos (Art.
          70).
        </Parrafo>
      </Seccion>

      <Firmas
        firmas={[
          { nombre: aprobadoPorNombre, detalle: [`p.p. ${emp.nombre}`, "EMPLEADOR"] },
          { nombre: trabajadorNombre, detalle: [`RUT ${trabajadorRut}`, "TRABAJADOR"] },
        ]}
      />

      <View style={{ marginTop: 16 }}>
        <SelloVerificacion
          titulo="Aprobación electrónica"
          estado={`Aprobado en ObraPro el ${fmtFechaDoc(aprobadoEn)}`}
          texto="Comprobante de respaldo para el trabajador y para fiscalización de la Dirección del Trabajo."
          codigo={codigoVerificacion}
        />
      </View>
    </DocumentoObraPro>
  );
}
