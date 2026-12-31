/**
 * Registro de prevención firmado (PDF, servidor). Dos usos con la misma pieza:
 *  - el registro completo, que se sella con su huella al cerrar;
 *  - la constancia de una persona (`soloRut`), que se le envía por correo y no
 *    muestra el RUT ni la firma de los demás.
 */
import React from "react";
import {
  Aviso, Datos, DocumentoObraPro, Path, Seccion, SelloVerificacion, Svg, Tabla, Text, View,
} from "@/lib/pdf/marca/componentes";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC, FUENTE, fmtFechaDoc } from "@/lib/pdf/marca/tokens";
import { formatearRut } from "@/lib/rut";
import { formatFechaHoraChile } from "@/lib/formato";
import {
  ALTO_TRAZO, ANCHO_TRAZO, trazoARutaSvg, type Trazo,
} from "@/lib/domain/prevencion/firma/reglas";
import {
  ETIQUETA_TIPO_SESION, type CierreSesion, type RegistroFirma, type SesionFirma,
} from "@/lib/domain/prevencion/firma/tipos";

export interface RegistroFirmadoPdfProps {
  empresa: EmpresaDocumento;
  sesion: SesionFirma;
  registros: RegistroFirma[];
  cierre: Pick<CierreSesion, "en" | "porNombre" | "motivoFaltantes" | "faltantes" | "contenidoHash" | "consentimiento">;
  codigo: string;
  url: string;
  qrMatriz: boolean[][];
  /** Constancia individual: solo la firma de esta persona. */
  soloRut?: string;
}

/** Una dirección web larga no trae espacios: sin cortarla se sale de la hoja. */
const partirLargas = (t: string) => t.replace(/\S{70}(?=\S)/g, "$&\n");

const chico = { fontSize: 6.8, color: COLOR_DOC.gris, lineHeight: 1.4 } as const;

function Firma({ r }: { r: RegistroFirma }) {
  return (
    <View wrap={false} style={{ width: "50%", padding: 4 }}>
      <View style={{ borderWidth: 0.5, borderColor: COLOR_DOC.linea, padding: 6 }}>
        <Svg viewBox={`0 0 ${ANCHO_TRAZO} ${ALTO_TRAZO}`} style={{ width: "100%", height: 62 }}>
          <Path d={trazoARutaSvg(JSON.parse(r.trazo) as Trazo)} stroke={COLOR_DOC.tinta} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={{ borderTopWidth: 0.5, borderTopColor: COLOR_DOC.linea, paddingTop: 3 }}>
          <Text style={{ fontSize: 8.2, fontWeight: 700 }}>{partirLargas(r.nombre)}</Text>
          <Text style={{ fontSize: 7.4, fontFamily: FUENTE.mono }}>{formatearRut(r.rut)}</Text>
          <Text style={chico}>
            {[r.empresa, `Firmó el ${formatFechaHoraChile(r.en)}`, r.fueraDeCuadrilla ? "No estaba en la lista esperada" : null]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function RegistroFirmadoPdf({ empresa, sesion, registros, cierre, codigo, url, qrMatriz, soloRut }: RegistroFirmadoPdfProps) {
  const deQuien = soloRut ? registros.filter((r) => r.rut === soloRut) : registros;
  const firmas = deQuien.filter((r) => r.clase === "firma");
  const desconocidas = deQuien.filter((r) => r.clase === "desconoce");
  const negativas = deQuien.filter((r) => r.clase === "negativa");
  let n = 0;
  const num = () => String(++n).padStart(2, "0");

  return (
    <DocumentoObraPro
      tipo={soloRut ? "Constancia de firma" : "Registro de prevención"}
      titulo={ETIQUETA_TIPO_SESION[sesion.tipo]}
      subtitulo={sesion.titulo}
      empresa={empresa}
      codigo={codigo}
    >
      <Seccion numero={num()} titulo="Actividad">
        <Datos
          columnas={4}
          items={[
            { etiqueta: "Obra", valor: sesion.proyectoNombre, span: 2 },
            { etiqueta: "Fecha", valor: fmtFechaDoc(sesion.fecha) },
            { etiqueta: "Duración", valor: sesion.duracionMin ? `${sesion.duracionMin} min` : "Sin registro" },
            { etiqueta: "Dicta o entrega", valor: sesion.relator, span: 2 },
            { etiqueta: "Lugar", valor: sesion.lugar || "Sin registro", span: 2 },
            ...(sesion.tarea ? [{ etiqueta: "Tarea del plan semanal", valor: sesion.tarea.nombre, span: 4 }] : []),
          ]}
        />
      </Seccion>

      {sesion.contenido || sesion.documento ? (
        <Seccion numero={num()} titulo="Contenido que se firmó">
          {sesion.contenido ? <Text style={{ fontSize: 8.2, lineHeight: 1.5 }}>{partirLargas(sesion.contenido)}</Text> : null}
          {sesion.documento ? (
            <Text style={[chico, { marginTop: 4 }]}>
              Documento adjunto: {sesion.documento.nombre}. SHA-256: {sesion.documento.sha256}
            </Text>
          ) : null}
        </Seccion>
      ) : null}

      {sesion.epp.length > 0 ? (
        <Seccion numero={num()} titulo="Elementos entregados a cada persona">
          <Tabla
            columnas={[{ titulo: "Elemento", ancho: 5 }, { titulo: "Cantidad", ancho: 1, alinear: "right" }, { titulo: "Unidad", ancho: 1 }]}
            filas={sesion.epp.map((e) => [e.nombre, String(e.cantidadPorPersona).replace(".", ","), e.unidad])}
          />
        </Seccion>
      ) : null}

      {firmas.length > 0 ? (
        <Seccion numero={num()} titulo={soloRut ? "Firma" : "Firmas"} nota={soloRut ? undefined : `${firmas.length}`}>
          <Text style={[chico, { marginBottom: 4 }]}>Texto aceptado al firmar: «{cierre.consentimiento}»</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 }}>
            {firmas.map((r) => <Firma key={r.id} r={r} />)}
          </View>
        </Seccion>
      ) : null}

      {negativas.length > 0 ? (
        <Seccion numero={num()} titulo="Personas que no quisieron firmar" nota={soloRut ? undefined : `${negativas.length}`}>
          <Tabla
            columnas={[{ titulo: "Nombre", ancho: 3 }, { titulo: "RUT", ancho: 2, mono: true }, { titulo: "Motivo", ancho: 4 }, { titulo: "Registro", ancho: 3 }]}
            filas={negativas.map((r) => [
              r.nombre,
              formatearRut(r.rut),
              r.motivo || "No indicó motivo",
              [formatFechaHoraChile(r.en), r.testigo ? `Testigo: ${r.testigo}` : null, r.registradaPor ? null : "Lo registró en su teléfono"].filter(Boolean).join(" · "),
            ])}
          />
        </Seccion>
      ) : null}

      {desconocidas.length > 0 ? (
        <Seccion numero={num()} titulo="Personas que dicen no haber firmado" nota={soloRut ? undefined : `${desconocidas.length}`}>
          <Text style={{ fontSize: 8, marginBottom: 4 }}>Al escanear encontraron una firma a su nombre y declararon que no es suya.</Text>
          <Tabla
            columnas={[{ titulo: "Nombre", ancho: 3 }, { titulo: "RUT", ancho: 2, mono: true }, { titulo: "Lo avisó", ancho: 3 }]}
            filas={desconocidas.map((r) => [r.nombre, formatearRut(r.rut), formatFechaHoraChile(r.en)])}
          />
        </Seccion>
      ) : null}

      {!soloRut && cierre.faltantes.length > 0 ? (
        <Seccion numero={num()} titulo="Personas esperadas que no firmaron" nota={`${cierre.faltantes.length}`}>
          <Text style={{ fontSize: 8, marginBottom: 4 }}>Motivo anotado al cerrar: {cierre.motivoFaltantes}</Text>
          <Tabla
            columnas={[{ titulo: "Nombre", ancho: 3 }, { titulo: "RUT", ancho: 2, mono: true }, { titulo: "Empresa", ancho: 3 }]}
            filas={cierre.faltantes.map((p) => [p.nombre, formatearRut(p.rut), p.empresa ?? empresa.nombre])}
          />
        </Seccion>
      ) : null}

      <Aviso titulo="Cómo se identificó cada persona">
        Escribió su RUT y firmó con el dedo en un teléfono, sin cuenta ni clave. {cierre.porNombre} cerró el registro el{" "}
        {formatFechaHoraChile(cierre.en)} y declaró que las personas que firmaron estaban presentes. Es una firma electrónica
        simple; las horas son del servidor.
      </Aviso>

      <SelloVerificacion
        titulo="Verifica este registro"
        codigo={codigo}
        url={url}
        qrMatriz={qrMatriz}
        texto={
          soloRut
            ? "Escanea el código para comprobar que el registro original existe y no ha cambiado."
            : `Escanea el código para comprobar que este PDF no fue alterado. Huella SHA-256 del registro: ${cierre.contenidoHash}`
        }
      />
    </DocumentoObraPro>
  );
}
