/**
 * OBRAPRO CHILE — Anexo de Contrato de Trabajo (PDF)
 *
 * SERVER-ONLY. Renderizado con @react-pdf/renderer vía `renderToBuffer()` en
 * Node desde `anexoContratoPdfService.ts`.
 *
 * Fundamento legal: Art. 5° inc. 3° CT — "Las modificaciones al contrato de
 * trabajo se consignarán por escrito y serán firmadas por ambas partes".
 * Si el trabajador no firma dentro de 5 días hábiles, puede reclamar ante
 * la Inspección del Trabajo (Art. 9° CT).
 *
 * Cubre las modificaciones más frecuentes en construcción:
 *   - Cambio de cargo / funciones
 *   - Cambio de lugar de prestación de servicios (Art. 12 CT)
 *   - Modificación de remuneración
 *   - Modificación de jornada
 *   - Extensión de plazo fijo (Art. 159 N°4 CT)
 *   - Cambio de obra o faena (Art. 10 N°3 CT)
 *   - Cláusulas adicionales libres
 */
import React from "react";
import { View, Text } from "@react-pdf/renderer";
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

/** Tipos de modificación soportados. Cada uno activa su sección en el PDF. */
export type TipoAnexo =
  "cargo" | "remuneracion" | "jornada" | "lugar" | "plazo" | "faena" | "otro";

export const TIPO_ANEXO_LABELS: Record<TipoAnexo, string> = {
  cargo: "Modificación de cargo y funciones",
  remuneracion: "Modificación de remuneración",
  jornada: "Modificación de jornada",
  lugar: "Cambio de lugar de trabajo (Art. 12 CT)",
  plazo: "Extensión de plazo fijo (Art. 159 N°4 CT)",
  faena: "Cambio de obra o faena (Art. 10 N°3 CT)",
  otro: "Modificación contractual",
};

export interface AnexoContrato {
  id: string;
  organizationId: string;
  trabajadorId: string;
  contratoId: string;
  tipo: TipoAnexo;
  /** Fecha de la modificación (desde cuándo rige). */
  fechaModificacion: unknown;
  /** Número del contrato que se modifica. */
  numeroContratoOriginal?: string;

  // Cargo
  cargoAnterior?: string;
  cargoNuevo?: string;
  funcionesNuevas?: string;

  // Remuneración
  sueldoBaseAnterior?: number;
  sueldoBaseNuevo?: number;
  bonoColacionAnterior?: number;
  bonoColacionNuevo?: number;
  bonoMovilizacionAnterior?: number;
  bonoMovilizacionNuevo?: number;

  // Jornada
  jornadaAnterior?: string;
  jornadaNueva?: string;
  horasSemanalesAnterior?: number;
  horasSemanalesNuevo?: number;
  horarioNuevo?: string;

  // Lugar / faena
  lugarAnterior?: string;
  lugarNuevo?: string;
  obraId?: string;
  obraNombre?: string;

  // Plazo fijo
  fechaTerminoAnterior?: unknown;
  fechaTerminoNuevo?: unknown;

  // Libre
  clausulaLibre?: string;

  // Control
  firmado: boolean;
  firmadaEn?: string;
  firmaIp?: string;
  creadoEn?: unknown;
}

export interface AnexoContratoPdfProps {
  anexo: AnexoContrato;
  trabajador: {
    nombres: string;
    apellidos: string;
    rut: string;
    cargo?: string;
  };
  empresa: EmpresaDocumento;
  codigoVerificacion: string;
  verificationUrl: string;
  numeroDocumento: string;
}

const BLANCO = "____________________";

export function AnexoContratoPdfDocument({
  anexo,
  trabajador,
  empresa,
  codigoVerificacion,
  verificationUrl,
  numeroDocumento,
}: AnexoContratoPdfProps) {
  const nombre = `${trabajador.nombres} ${trabajador.apellidos}`.trim();
  const firmado = Boolean(anexo.firmado && anexo.firmadaEn);
  const tipoLabel = TIPO_ANEXO_LABELS[anexo.tipo] ?? "Modificación contractual";
  const fecha = fmtFechaDoc(anexo.fechaModificacion);

  return (
    <DocumentoObraPro
      tipo="Art. 5° inc. 3° Código del Trabajo"
      titulo="Anexo de contrato"
      subtitulo={tipoLabel}
      numero={numeroDocumento}
      empresa={empresa}
      codigo={codigoVerificacion}
    >
      {/* Encabezado narrativo */}
      <Parrafo>
        En {empresa.comuna || BLANCO}, a {fechaLarga(anexo.fechaModificacion)},
        entre {empresa.nombre}, RUT {empresa.rut || BLANCO}, representada por{" "}
        {empresa.representante ?? BLANCO}
        {empresa.rutRepresentante ? `, RUT ${empresa.rutRepresentante}` : ""},
        en adelante el empleador, y {nombre}, RUT {trabajador.rut}, en adelante
        el trabajador, acuerdan modificar el contrato de trabajo
        {anexo.numeroContratoOriginal
          ? ` N° ${anexo.numeroContratoOriginal}`
          : ""}{" "}
        en los siguientes términos, de conformidad con el Art. 5° inc. 3° del
        Código del Trabajo.
      </Parrafo>

      {/* ── Identificación de las partes ─────────────────────────────────────── */}
      <Seccion titulo="Antecedentes">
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
            { etiqueta: "Cargo actual", valor: trabajador.cargo ?? BLANCO },
            { etiqueta: "Tipo de modificación", valor: tipoLabel, span: 2 },
            { etiqueta: "Rige desde", valor: fecha },
          ]}
        />
      </Seccion>

      {/* ── Modificación de cargo ─────────────────────────────────────────────── */}
      {anexo.tipo === "cargo" && (
        <Seccion titulo="Modificación de cargo y funciones">
          <Tabla
            columnas={[
              { titulo: "Ítem", ancho: 2 },
              { titulo: "Antes", ancho: 3 },
              { titulo: "Desde el " + fecha, ancho: 3 },
            ]}
            filas={[
              [
                "Cargo",
                anexo.cargoAnterior ?? BLANCO,
                anexo.cargoNuevo ?? BLANCO,
              ],
              ...(anexo.funcionesNuevas
                ? [
                    [
                      "Funciones",
                      "Según contrato original",
                      anexo.funcionesNuevas,
                    ],
                  ]
                : []),
            ]}
          />
          <Parrafo>
            Se conservan inalteradas todas las demás cláusulas del contrato de
            trabajo.
          </Parrafo>
        </Seccion>
      )}

      {/* ── Modificación de remuneración ──────────────────────────────────────── */}
      {anexo.tipo === "remuneracion" && (
        <Seccion titulo="Modificación de remuneración">
          <Tabla
            columnas={[
              { titulo: "Concepto", ancho: 3 },
              {
                titulo: "Monto anterior",
                ancho: 2,
                alinear: "right",
                mono: true,
              },
              { titulo: "Nuevo monto", ancho: 2, alinear: "right", mono: true },
            ]}
            filas={[
              [
                "Sueldo base (imponible)",
                anexo.sueldoBaseAnterior != null
                  ? fmtCLP(anexo.sueldoBaseAnterior)
                  : BLANCO,
                anexo.sueldoBaseNuevo != null
                  ? fmtCLP(anexo.sueldoBaseNuevo)
                  : BLANCO,
              ],
              ...(anexo.bonoColacionNuevo != null
                ? [
                    [
                      "Asignación de colación (no imponible)",
                      anexo.bonoColacionAnterior != null
                        ? fmtCLP(anexo.bonoColacionAnterior)
                        : BLANCO,
                      fmtCLP(anexo.bonoColacionNuevo),
                    ],
                  ]
                : []),
              ...(anexo.bonoMovilizacionNuevo != null
                ? [
                    [
                      "Asignación de movilización (no imponible)",
                      anexo.bonoMovilizacionAnterior != null
                        ? fmtCLP(anexo.bonoMovilizacionAnterior)
                        : BLANCO,
                      fmtCLP(anexo.bonoMovilizacionNuevo),
                    ],
                  ]
                : []),
            ]}
          />
          <Parrafo>
            La modificación rige a partir del {fecha}. Se conservan inalteradas
            todas las demás cláusulas del contrato de trabajo.
          </Parrafo>
        </Seccion>
      )}

      {/* ── Modificación de jornada ───────────────────────────────────────────── */}
      {anexo.tipo === "jornada" && (
        <Seccion titulo="Modificación de jornada">
          <Tabla
            columnas={[
              { titulo: "Ítem", ancho: 2 },
              { titulo: "Antes", ancho: 3 },
              { titulo: "Desde el " + fecha, ancho: 3 },
            ]}
            filas={[
              [
                "Horas semanales",
                anexo.horasSemanalesAnterior != null
                  ? String(anexo.horasSemanalesAnterior) + " h"
                  : BLANCO,
                anexo.horasSemanalesNuevo != null
                  ? String(anexo.horasSemanalesNuevo) + " h"
                  : BLANCO,
              ],
              [
                "Distribución",
                anexo.jornadaAnterior ?? BLANCO,
                anexo.jornadaNueva ?? BLANCO,
              ],
              ...(anexo.horarioNuevo
                ? [["Horario", BLANCO, anexo.horarioNuevo]]
                : []),
            ]}
          />
          <Parrafo>
            Se conservan inalteradas todas las demás cláusulas del contrato de
            trabajo.
          </Parrafo>
        </Seccion>
      )}

      {/* ── Cambio de lugar (Art. 12) ─────────────────────────────────────────── */}
      {(anexo.tipo === "lugar" || anexo.tipo === "faena") && (
        <Seccion
          titulo={
            anexo.tipo === "faena"
              ? "Cambio de obra o faena"
              : "Cambio de lugar de trabajo"
          }
        >
          <Tabla
            columnas={[
              { titulo: "Ítem", ancho: 2 },
              { titulo: "Antes", ancho: 3 },
              { titulo: "Desde el " + fecha, ancho: 3 },
            ]}
            filas={[
              [
                "Lugar de trabajo",
                anexo.lugarAnterior ?? BLANCO,
                anexo.obraNombre ?? anexo.lugarNuevo ?? BLANCO,
              ],
            ]}
          />
          {anexo.tipo === "faena" ? (
            <Parrafo>
              El presente cambio de faena se realiza de conformidad con el Art.
              10 N°3 del Código del Trabajo. Las demás condiciones del contrato
              permanecen inalteradas.
            </Parrafo>
          ) : (
            <Parrafo>
              El trabajador ha sido informado de este cambio según el Art. 12
              del Código del Trabajo. Las demás condiciones del contrato
              permanecen inalteradas.
            </Parrafo>
          )}
        </Seccion>
      )}

      {/* ── Extensión de plazo fijo ───────────────────────────────────────────── */}
      {anexo.tipo === "plazo" && (
        <Seccion titulo="Extensión de plazo fijo">
          <Tabla
            columnas={[
              { titulo: "Ítem", ancho: 2 },
              { titulo: "Antes", ancho: 3 },
              { titulo: "Nuevo", ancho: 3 },
            ]}
            filas={[
              [
                "Fecha de término",
                anexo.fechaTerminoAnterior
                  ? fmtFechaDoc(anexo.fechaTerminoAnterior)
                  : BLANCO,
                anexo.fechaTerminoNuevo
                  ? fmtFechaDoc(anexo.fechaTerminoNuevo)
                  : BLANCO,
              ],
            ]}
          />
          <Aviso titulo="Tope legal (Art. 159 N°4 CT)">
            Un contrato a plazo fijo no puede exceder de un año en general, ni
            de dos años cuando el trabajador sea gerente o tenga título
            profesional o técnico otorgado por institución de educación superior
            del Estado o reconocida por éste.
          </Aviso>
        </Seccion>
      )}

      {/* ── Cláusula libre ───────────────────────────────────────────────────── */}
      {(anexo.tipo === "otro" || anexo.clausulaLibre) && (
        <Seccion titulo="Modificación convenida">
          <Parrafo>{anexo.clausulaLibre || BLANCO}</Parrafo>
          <Parrafo>
            Se conservan inalteradas todas las demás cláusulas del contrato de
            trabajo.
          </Parrafo>
        </Seccion>
      )}

      {/* ── Aviso de pendiente ────────────────────────────────────────────────── */}
      {!firmado && (
        <Aviso>
          Pendiente de firma. El trabajador debe firmar este anexo dentro de 5
          días hábiles desde su entrega. Sin firma de ambas partes, la
          modificación no es oponible al trabajador (Art. 5° inc. 3° CT).
        </Aviso>
      )}

      {/* ── Firmas ───────────────────────────────────────────────────────────── */}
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
          { nombre, detalle: [`RUT ${trabajador.rut}`, "TRABAJADOR"] },
        ]}
      />

      {/* ── Sello de verificación ─────────────────────────────────────────────── */}
      <View style={{ marginTop: 16 }}>
        <SelloVerificacion
          titulo="Verificación del documento"
          estado={
            firmado
              ? `Firmado electrónicamente por el trabajador el ${fmtFechaDoc(anexo.firmadaEn)}`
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
