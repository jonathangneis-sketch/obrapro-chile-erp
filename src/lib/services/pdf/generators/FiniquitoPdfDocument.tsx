/**
 * OBRAPRO CHILE — Finiquito de contrato de trabajo (PDF)
 *
 * Rediseñado 2026-10-08 (0.20.0) con los componentes ObraPro y el logo de la
 * empresa. Contenido revisado contra el Código del Trabajo:
 *
 *   - Período trabajado y base de cálculo (última remuneración, UF del tope
 *     del Art. 172): sin ellos el trabajador no puede revisar las cifras.
 *   - Declaración del Art. 162 inc. 5° (cotizaciones pagadas hasta el mes
 *     anterior al término) y consulta al Registro Nacional de Deudores de
 *     Pensiones de Alimentos (Ley 21.389), con casillas para completar.
 *   - Ratificación: el Art. 177 exige que TODO finiquito sea ratificado ante
 *     ministro de fe (o firmado en el portal de la Dirección del Trabajo) para
 *     que el empleador pueda invocarlo. El texto anterior decía que solo
 *     hacía falta cuando había indemnización por años de servicio.
 *   - Espacio para la reserva de derechos del trabajador.
 */
import React from "react";
import { View, Text } from "@react-pdf/renderer";
import type { Finiquito } from "@/types/rrhh";
import { CAUSAL_FINIQUITO_LABELS } from "@/lib/domain/hr/finiquitoCalculos";
import {
  DocumentoObraPro,
  Seccion,
  Datos,
  TablaMontos,
  Destacado,
  Parrafo,
  Aviso,
  Firmas,
  SelloVerificacion,
  estilosDoc,
  type FilaMonto,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import {
  COLOR_DOC,
  fmtCLP,
  fmtFechaDoc,
  fechaLarga,
  montoEnPalabras,
} from "@/lib/pdf/marca/tokens";

export interface FiniquitoPdfProps {
  finiquito: Finiquito;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
    fechaIngreso?: unknown;
  };
  empresa: EmpresaDocumento;
  numeroDocumento: string;
}

function antiguedad(
  desde: string | undefined,
  hasta: string,
): string | undefined {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(desde ?? "");
  const b = /^(\d{2})-(\d{2})-(\d{4})$/.exec(hasta);
  if (!a || !b) return undefined;
  let meses =
    (Number(b[3]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2]));
  if (Number(b[1]) < Number(a[3])) meses -= 1;
  if (meses < 0) return undefined;
  const anios = Math.floor(meses / 12);
  const m = meses % 12;
  return (
    [
      anios ? `${anios} año${anios === 1 ? "" : "s"}` : "",
      m ? `${m} mes${m === 1 ? "" : "es"}` : "",
    ]
      .filter(Boolean)
      .join(" y ") || "Menos de un mes"
  );
}

/** Causales en que el empleador pone término: aplica la declaración de cotizaciones del Art. 162 inc. 5°. */
const DESPIDO = /^(159_4|159_5|159_6|160|161)/;

export function FiniquitoPdfDocument({
  finiquito,
  trabajador,
  empresa,
  numeroDocumento,
}: FiniquitoPdfProps) {
  const nombre =
    finiquito.trabajadorNombre ??
    `${trabajador.nombres} ${trabajador.apellidos}`.trim();
  const rut = finiquito.trabajadorRut ?? trabajador.rut;
  const termino = fmtFechaDoc(finiquito.fechaTermino);
  const ingresoISO =
    finiquito.fechaIngresoSnapshot ??
    (trabajador.fechaIngreso
      ? fmtFechaDoc(trabajador.fechaIngreso).split("-").reverse().join("-")
      : undefined);
  const causal = CAUSAL_FINIQUITO_LABELS[finiquito.causal] ?? finiquito.causal;

  const filas: FilaMonto[] = [];
  if ((finiquito.indemnizacion || 0) > 0) {
    filas.push({
      concepto: "Indemnización por años de servicio",
      detalle: "Art. 163 CT · 30 días por año, tope 11 años y 90 UF (Art. 172)",
      monto: finiquito.indemnizacion,
    });
  }
  if ((finiquito.indemnizacionObraFaena || 0) > 0) {
    filas.push({
      concepto: "Indemnización por término de obra o faena",
      detalle: "Art. 163 inc. 3° CT, Ley 21.122 · 2,5 días por mes",
      monto: finiquito.indemnizacionObraFaena ?? 0,
    });
  }
  if ((finiquito.aviso || 0) > 0) {
    filas.push({
      concepto: "Indemnización sustitutiva del aviso previo",
      detalle: "Art. 161 y 162 inc. 4° CT · una remuneración mensual",
      monto: finiquito.aviso,
    });
  }
  if ((finiquito.feriado || 0) > 0) {
    filas.push({
      concepto: "Feriado legal y proporcional",
      detalle: "Art. 73 CT",
      monto: finiquito.feriado,
    });
  }
  for (const pago of finiquito.pagosPendientes ?? []) {
    if (pago.concepto.trim() && pago.monto > 0) {
      filas.push({
        concepto: pago.concepto,
        detalle:
          "Suma devengada pendiente al otorgar el finiquito · Arts. 63 bis y 177 inc. 3° CT",
        monto: pago.monto,
      });
    }
  }
  if ((finiquito.montoCompensacionHorasExtraPendientes ?? 0) > 0) {
    filas.push({
      concepto: `Compensación de ${finiquito.diasCompensacionHorasExtraPendientes ?? 0} días adicionales por horas extraordinarias pendientes`,
      detalle: "Arts. 32 inc. 4° y 73 CT",
      monto: finiquito.montoCompensacionHorasExtraPendientes ?? 0,
    });
  }

  const reservaDerechos = (finiquito.reservaDerechos ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
  const haySumasPendientes = filas.some(
    (fila) =>
      fila.detalle?.includes("pendiente al otorgar") ||
      fila.detalle?.includes("horas extraordinarias pendientes"),
  );

  const firmado = Boolean(finiquito.firmado && finiquito.firmadaEn);
  const lugar = empresa.comuna ?? "__________________";

  return (
    <DocumentoObraPro
      tipo="Término de contrato · Art. 177 Código del Trabajo"
      titulo="Finiquito de contrato de trabajo"
      subtitulo={`Término el ${termino}`}
      numero={numeroDocumento}
      empresa={empresa}
    >
      <Parrafo>
        En {lugar}, a {fechaLarga(new Date())}, entre {empresa.nombre}, RUT{" "}
        {empresa.rut || "__________"}, representada por{" "}
        {empresa.representante ?? "__________________"}
        {empresa.rutRepresentante ? `, RUT ${empresa.rutRepresentante}` : ""},
        en adelante el empleador, y don(ña) {nombre}, RUT {rut}, en adelante el
        trabajador, se deja constancia del siguiente finiquito.
      </Parrafo>

      <Seccion numero="01" titulo="Relación laboral">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Trabajador", valor: nombre, span: 2 },
            { etiqueta: "RUT", valor: rut },
            { etiqueta: "Cargo", valor: trabajador.cargo },
            {
              etiqueta: "Fecha de ingreso",
              valor: ingresoISO ? fmtFechaDoc(ingresoISO) : undefined,
            },
            { etiqueta: "Fecha de término", valor: termino },
            { etiqueta: "Antigüedad", valor: antiguedad(ingresoISO, termino) },
            {
              etiqueta: "Última remuneración",
              valor: finiquito.sueldoBaseSnapshot
                ? fmtCLP(finiquito.sueldoBaseSnapshot)
                : undefined,
            },
          ]}
        />
      </Seccion>

      <Seccion numero="02" titulo="Causal de término">
        <View
          style={{
            borderLeftWidth: 2.5,
            borderLeftColor: COLOR_DOC.tinta,
            paddingLeft: 8,
            paddingVertical: 3,
          }}
        >
          <Text style={{ fontWeight: 700, fontSize: 9.5 }}>{causal}</Text>
        </View>
      </Seccion>

      <Seccion
        numero="03"
        titulo="Montos a pagar"
        nota={
          finiquito.valorUFSnapshot
            ? `UF utilizada: ${fmtCLP(finiquito.valorUFSnapshot)}`
            : undefined
        }
      >
        {filas.length > 0 ? (
          <TablaMontos filas={filas} />
        ) : (
          <View style={estilosDoc.fila}>
            <Text style={estilosDoc.filaConcepto}>
              La causal invocada no da derecho a indemnizaciones.
            </Text>
            <Text style={estilosDoc.filaMonto}>{fmtCLP(0)}</Text>
          </View>
        )}
        <Destacado
          style={{ marginTop: 8 }}
          etiqueta="Total a pagar al trabajador"
          valor={fmtCLP(finiquito.total)}
          nota={`Son ${montoEnPalabras(finiquito.total)}.`}
        />
      </Seccion>

      <Seccion numero="04" titulo="Declaraciones">
        {DESPIDO.test(finiquito.causal) ? (
          <Parrafo>
            El empleador declara que las cotizaciones previsionales del
            trabajador se encuentran íntegramente pagadas hasta el último día
            del mes anterior al del término, lo que acredita con los
            certificados de las instituciones previsionales correspondientes
            (Art. 162 inc. 5° CT).
          </Parrafo>
        ) : null}
        <Parrafo>
          Registro Nacional de Deudores de Pensiones de Alimentos (Ley 21.389):
          consultado el ____/____/________.
          {"  "}[ ] No registra deuda.{"  "}[ ] Registra deuda: se retiene y
          paga al alimentario $______________.
        </Parrafo>
        {haySumasPendientes ? (
          <Parrafo>
            Las sumas aún pendientes de pago al otorgar este finiquito se
            individualizan en la sección de montos. La reserva formulada por el
            trabajador, si existe, se transcribe a continuación; el pago de las
            sumas no disputadas no queda impedido por esa reserva (Arts. 63 bis
            y 177 inc. 3° CT).
          </Parrafo>
        ) : (
          <Parrafo>
            El trabajador declara recibir a su entera satisfacción la suma
            indicada y que nada se le adeuda por remuneraciones, horas
            extraordinarias, feriados, indemnizaciones ni otro concepto derivado
            de la relación laboral, salvo lo que expresamente se reserve a
            continuación. Se firma en tres ejemplares del mismo tenor, uno para
            cada parte y otro para el ministro de fe.
          </Parrafo>
        )}
        <View
          style={{
            borderWidth: 0.6,
            borderColor: COLOR_DOC.linea,
            padding: 6,
            minHeight: 34,
            marginBottom: 8,
          }}
        >
          <Text
            style={{ fontSize: 7.5, color: COLOR_DOC.gris, marginBottom: 3 }}
          >
            RESERVA DE DERECHOS FORMULADA POR EL TRABAJADOR (Art. 177 CT)
          </Text>
          {reservaDerechos.length > 0 ? (
            reservaDerechos.map((concepto, i) => (
              <Text key={i} style={{ fontSize: 9, marginTop: 2 }}>
                • {concepto}
              </Text>
            ))
          ) : (
            <Text style={{ fontSize: 8, color: COLOR_DOC.gris }}>
              Sin reserva de derechos declarada.
            </Text>
          )}
        </View>
        <Parrafo>
          Reserva de derechos (Art. 162 inc. 8° CT): los conceptos reservados
          podrán reclamarse administrativamente ante la Dirección del Trabajo,
          mediante conciliación individual, o ante los tribunales con
          competencia laboral o de cobranza laboral y previsional. La reserva no
          impide recibir los montos ya acordados.
        </Parrafo>
        <Aviso titulo="Ratificación obligatoria (Art. 177 CT)">
          Para que el empleador pueda invocar este finiquito, el trabajador debe
          firmarlo y ratificarlo ante un ministro de fe (inspector del trabajo,
          notario, oficial del Registro Civil o secretario municipal) o firmarlo
          electrónicamente en el portal de la Dirección del Trabajo. La firma en
          ObraPro deja constancia de que el trabajador revisó las cifras, pero
          no reemplaza esa ratificación.
        </Aviso>
      </Seccion>

      {firmado ? (
        <SelloVerificacion
          titulo="Revisión del trabajador"
          estado={`Aceptado electrónicamente el ${fmtFechaDoc(finiquito.firmadaEn)}`}
          texto={`Registro en ObraPro${finiquito.firmaIp ? ` desde la IP ${finiquito.firmaIp}` : ""} · documento ${numeroDocumento}.`}
        />
      ) : null}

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
          { nombre, detalle: [`RUT ${rut}`, "TRABAJADOR"] },
          {
            nombre: "Ministro de fe",
            detalle: ["Nombre, firma y timbre", "RATIFICACIÓN"],
          },
        ]}
      />
    </DocumentoObraPro>
  );
}
