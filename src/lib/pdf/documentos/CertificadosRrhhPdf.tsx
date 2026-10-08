/**
 * OBRAPRO CHILE — Certificados de RRHH (PDF, se generan en el navegador)
 *
 * Antes eran texto plano con jsPDF, sin membrete ni logo y cada uno con un
 * color distinto. Ahora usan los componentes de documento ObraPro y el logo
 * de la empresa, igual que la liquidación y el contrato.
 *
 * Certificado de cotizaciones: decía "EFECTIVAMENTE PAGADAS", pero el sistema
 * solo sabe lo que se DESCONTÓ en cada liquidación emitida, no lo que se pagó
 * en Previred. Un certificado que se presenta para un subsidio habitacional no
 * puede afirmar algo que la empresa no acredita con él: ahora dice
 * "descontadas" y remite a los certificados de las instituciones.
 */
import React from "react";
import { View } from "@react-pdf/renderer";
import { DocumentoObraPro, Seccion, Datos, Parrafo, Tabla, Firmas, Aviso } from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { fmtCLP, fechaLarga, periodoEnPalabras } from "@/lib/pdf/marca/tokens";
import type { ResumenCotizacionesTrabajador } from "@/lib/domain/hr/cotizacionesPagadas";

interface TrabajadorCertificado {
  nombre: string;
  rut: string;
  cargo: string;
  tipoContrato: string;
  fechaIngreso: string;
  antiguedad: string;
}

function firmaEmpresa(empresa: EmpresaDocumento) {
  return {
    nombre: empresa.representante ?? "Firma y timbre del empleador",
    detalle: [
      empresa.representante && empresa.cargoRepresentante ? empresa.cargoRepresentante : undefined,
      empresa.rutRepresentante ? `RUT ${empresa.rutRepresentante}` : undefined,
      `p.p. ${empresa.nombre}`,
    ],
  };
}

export function CertificadoAntiguedadPdf({
  empresa,
  trabajador,
  numero,
}: {
  empresa: EmpresaDocumento;
  trabajador: TrabajadorCertificado;
  numero: string;
}) {
  return (
    <DocumentoObraPro tipo="Certificado laboral" titulo="Certificado de antigüedad laboral" subtitulo={fechaLarga(new Date())} numero={numero} empresa={empresa}>
      <Seccion numero="01" titulo="Trabajador">
        <Datos
          columnas={3}
          items={[
            { etiqueta: "Nombre", valor: trabajador.nombre },
            { etiqueta: "RUT", valor: trabajador.rut },
            { etiqueta: "Cargo", valor: trabajador.cargo },
            { etiqueta: "Contrato", valor: trabajador.tipoContrato },
            { etiqueta: "Fecha de ingreso", valor: trabajador.fechaIngreso },
            { etiqueta: "Antigüedad", valor: trabajador.antiguedad },
          ]}
        />
      </Seccion>
      <Seccion numero="02" titulo="Certificación">
        <Parrafo style={{ fontSize: 9.5, lineHeight: 1.7 }}>
          {empresa.representante ?? "Quien suscribe"}, en representación de {empresa.nombre}
          {empresa.rut ? `, RUT ${empresa.rut}` : ""}, certifica que don(ña) {trabajador.nombre}, cédula de identidad N°{" "}
          {trabajador.rut}, se desempeña en esta empresa como {trabajador.cargo}, con contrato {trabajador.tipoContrato.toLowerCase()},
          desde el {trabajador.fechaIngreso}, y a la fecha registra una antigüedad de {trabajador.antiguedad}.
        </Parrafo>
        <Parrafo style={{ fontSize: 9.5, lineHeight: 1.7 }}>
          Se extiende el presente certificado a solicitud del interesado, para los fines que estime convenientes.
        </Parrafo>
      </Seccion>
      <Firmas style={{ marginTop: 60, width: "50%" }} firmas={[firmaEmpresa(empresa)]} />
    </DocumentoObraPro>
  );
}

export function CertificadoCotizacionesPdf({
  empresa,
  trabajador,
  resumen,
  periodoDesde,
  periodoHasta,
  numero,
}: {
  empresa: EmpresaDocumento;
  trabajador: Pick<TrabajadorCertificado, "nombre" | "rut" | "cargo">;
  resumen: ResumenCotizacionesTrabajador;
  periodoDesde: string;
  periodoHasta: string;
  numero: string;
}) {
  return (
    <DocumentoObraPro
      tipo="Certificado previsional"
      titulo="Certificado de cotizaciones previsionales"
      subtitulo={`${periodoEnPalabras(periodoDesde)} a ${periodoEnPalabras(periodoHasta)}`}
      numero={numero}
      empresa={empresa}
    >
      <Seccion numero="01" titulo="Trabajador">
        <Datos
          columnas={3}
          items={[
            { etiqueta: "Nombre", valor: trabajador.nombre },
            { etiqueta: "RUT", valor: trabajador.rut },
            { etiqueta: "Cargo", valor: trabajador.cargo },
          ]}
        />
      </Seccion>
      <Parrafo>
        {empresa.representante ?? "Quien suscribe"}, en representación de {empresa.nombre}
        {empresa.rut ? `, RUT ${empresa.rut}` : ""}, certifica que al trabajador individualizado se le descontaron y declararon las
        siguientes cotizaciones de AFP, salud y seguro de cesantía, según las liquidaciones de sueldo emitidas entre{" "}
        {periodoEnPalabras(periodoDesde)} y {periodoEnPalabras(periodoHasta)}:
      </Parrafo>
      <Seccion numero="02" titulo="Detalle por período" nota={`${resumen.cantidadPeriodos} período(s)`}>
        <Tabla
          columnas={[
            { titulo: "Período", ancho: 1.2 },
            { titulo: "AFP", ancho: 1.2 },
            { titulo: "Monto AFP", ancho: 1.1, alinear: "right", mono: true },
            { titulo: "Salud", ancho: 1 },
            { titulo: "Monto salud", ancho: 1.1, alinear: "right", mono: true },
            { titulo: "Cesantía", ancho: 1, alinear: "right", mono: true },
            { titulo: "Total", ancho: 1.1, alinear: "right", mono: true },
          ]}
          filas={resumen.filas.map((f) => [
            periodoEnPalabras(f.periodo),
            f.afpInstitucion,
            fmtCLP(f.afpMonto),
            f.saludInstitucion,
            fmtCLP(f.saludMonto),
            fmtCLP(f.afcMonto),
            fmtCLP(f.totalPeriodo),
          ])}
          pie={["Total", "", fmtCLP(resumen.totales.afp), "", fmtCLP(resumen.totales.salud), fmtCLP(resumen.totales.afc), fmtCLP(resumen.totales.total)]}
        />
      </Seccion>
      <Aviso titulo="Alcance del certificado">
        Informa las cotizaciones descontadas en las remuneraciones del trabajador. El pago efectivo en cada institución se acredita con
        el certificado de la AFP, de Fonasa o la Isapre, de la AFC o de Previred.
      </Aviso>
      <Parrafo>Se extiende el presente certificado a solicitud del interesado, para los fines que estime convenientes.</Parrafo>
      <View style={{ width: "50%" }}>
        <Firmas firmas={[firmaEmpresa(empresa)]} />
      </View>
    </DocumentoObraPro>
  );
}
