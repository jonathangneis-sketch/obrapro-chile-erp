/* eslint-disable jsx-a11y/alt-text -- react-pdf Image is a printed artifact, not an interactive DOM image. */
import { rutDeFicha } from "@/lib/rut";
import React from "react";
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";
import { LOGO_OBRAPRO_PNG } from "@/lib/pdf/marca/logoObraPro.generated";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { registrarFuentesObraPro } from "@/lib/pdf/marca/fuentes";
import { formatFechaHoraChile } from "@/lib/formato/fecha";
import {
  OPERATIVO_VACIO,
  type DatosOperativosRdo,
} from "@/lib/domain/obra/parteDiario";

registrarFuentesObraPro();

export interface ParteDiarioPdfSnapshot {
  numero: number;
  fecha: string;
  proyecto: {
    nombre: string;
    direccion?: string;
    mandante?: string;
    contrato?: string;
    fechaInicio?: string;
    fechaTermino?: string;
  };
  asistencia: Array<{
    trabajadorId?: string;
    nombre: string;
    rut: string;
    cargo: string;
    estado: string;
  }>;
  avance: Array<{
    partidaId?: string;
    nombre: string;
    unidad: string;
    cantidadHoy: number;
  }>;
  clima: {
    condicion?: string | null;
    novedades: Array<{ texto: string; tipo: string; hora: string }>;
    fotos: Array<{ src: string; nombre: string; tomadaEn?: string }>;
  };
  observaciones?: string;
  horasPerdidas?: number;
  cerradoPor?: {
    nombre: string;
    rut: string;
    cargo: string;
    cerradoEn: string;
  };
  creadoPor?: { nombre: string; rut?: string; cargo?: string };
  contenidoSha256?: string;
  operativo?: DatosOperativosRdo;
  borrador?: boolean;
  anotaciones?: Array<{
    texto: string;
    motivo: string;
    autor: { nombre: string; rut: string; cargo: string };
    fecha: string;
  }>;
}

const valor = (dato: unknown) =>
  typeof dato === "string" && dato.trim() ? dato : "Sin registro";
/** Fecha y hora guardadas en ISO (UTC) se imprimen en hora de Chile, no crudas. */
const fechaHoraChile = (dato: unknown) =>
  typeof dato === "string" && /^\d{4}-\d{2}-\d{2}T/.test(dato)
    ? formatFechaHoraChile(dato)
    : valor(dato);
const numero = (dato: number | undefined) =>
  Number.isFinite(dato) ? String(dato) : "Sin registro";

export function ParteDiarioPagina({
  parte,
  empresa,
}: {
  parte: ParteDiarioPdfSnapshot;
  empresa: EmpresaDocumento;
}) {
  const op = parte.operativo ?? OPERATIVO_VACIO;
  const plazo = (() => {
    const inicio = parte.proyecto.fechaInicio;
    const termino = parte.proyecto.fechaTermino;
    if (
      !inicio ||
      !termino ||
      !Number.isFinite(Date.parse(`${inicio}T12:00:00Z`)) ||
      !Number.isFinite(Date.parse(`${termino}T12:00:00Z`))
    )
      return "Sin registro";
    const transcurrido = Math.max(
      0,
      Math.floor(
        (Date.parse(`${parte.fecha}T12:00:00Z`) -
          Date.parse(`${inicio}T12:00:00Z`)) /
          86_400_000,
      ) + 1,
    );
    const total = Math.max(
      0,
      Math.floor(
        (Date.parse(`${termino}T12:00:00Z`) -
          Date.parse(`${inicio}T12:00:00Z`)) /
          86_400_000,
      ) + 1,
    );
    return `${transcurrido} de ${total} días calendario`;
  })();
  const seccion = (n: string, titulo: string, children: React.ReactNode) => (
    <View style={{ marginBottom: 12 }}>
      <View
        style={{
          flexDirection: "row",
          borderBottomWidth: 1,
          borderBottomColor: C.tinta,
          paddingBottom: 4,
          marginBottom: 6,
        }}
      >
        <Text
          style={{
            fontFamily: F.mono,
            fontSize: 8,
            color: C.gris,
            marginRight: 7,
          }}
        >
          {n}
        </Text>
        <Text style={{ fontFamily: F.titulo, fontSize: 9, fontWeight: 700 }}>
          {titulo.toUpperCase()}
        </Text>
      </View>
      {children}
    </View>
  );
  return (
    <Page
      size="A4"
      style={{
        padding: 38,
        paddingBottom: 56,
        fontFamily: F.texto,
        fontSize: 9,
        color: C.tinta,
      }}
    >
      {parte.borrador ? (
        <Text
          fixed
          style={{
            position: "absolute",
            top: 320,
            left: 90,
            fontSize: 58,
            color: "#D6D6D0",
            opacity: 0.35,
            transform: "rotate(-35deg)",
          }}
        >
          BORRADOR
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          borderBottomWidth: 2,
          borderBottomColor: C.naranja,
          paddingBottom: 10,
          marginBottom: 14,
        }}
      >
        <View>
          <Image
            src={empresa.logo ?? LOGO_OBRAPRO_PNG}
            style={{ width: 110, height: 28, objectFit: "contain" }}
          />
          <Text style={{ marginTop: 5, fontSize: 8, fontWeight: 700 }}>
            {valor(empresa.nombre)}
          </Text>
          <Text style={{ fontSize: 7, color: C.gris }}>
            RUT {valor(empresa.rut)}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontFamily: F.titulo, fontSize: 15, fontWeight: 800 }}>
            REPORTE DIARIO DE OBRA
          </Text>
          <Text style={{ fontFamily: F.mono, fontSize: 8, marginTop: 4 }}>
            RDO-{String(parte.numero).padStart(5, "0")}
          </Text>
          <Text style={{ fontSize: 8, marginTop: 3 }}>{parte.fecha}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 8, color: C.gris, marginBottom: 12 }}>
        Reporte operativo; no reemplaza al Libro de Obras oficial.
      </Text>
      {parte.borrador ? (
        <Text style={{ fontSize: 8, marginBottom: 8 }}>
          Responsable del borrador: {valor(parte.creadoPor?.nombre)} · RUT{" "}
          {valor(parte.creadoPor?.rut)} · {valor(parte.creadoPor?.cargo)}
        </Text>
      ) : null}
      {seccion(
        "01",
        "Identificación",
        <View>
          <Text>Obra: {valor(parte.proyecto.nombre)}</Text>
          <Text>Mandante: {valor(parte.proyecto.mandante)}</Text>
          <Text>Contrato: {valor(parte.proyecto.contrato)}</Text>
          <Text>Dirección: {valor(parte.proyecto.direccion)}</Text>
          <Text>Plazo transcurrido sobre fechas registradas: {plazo}</Text>
        </View>,
      )}
      {seccion(
        "02",
        "Clima y novedades",
        <View>
          <Text>Condición general: {valor(parte.clima.condicion)}</Text>
          <Text>
            Mañana: {valor(op.condicionManana)} · Tarde:{" "}
            {valor(op.condicionTarde)}
          </Text>
          <Text>
            Inicio: {valor(op.horaInicio)} · Término: {valor(op.horaTermino)}
          </Text>
          <Text>
            Horas de paralización:{" "}
            {parte.horasPerdidas === undefined
              ? "Sin registro"
              : String(parte.horasPerdidas)}{" "}
            · Causa: {valor(op.causaParalizacion)}
          </Text>
          {parte.clima.novedades.length ? (
            parte.clima.novedades.map((n, i) => (
              <Text key={`${i}-${n.hora}`}>
                • {n.hora} · {n.tipo}: {n.texto}
              </Text>
            ))
          ) : (
            <Text>Sin registro</Text>
          )}
        </View>,
      )}
      {seccion(
        "03",
        "Dotación",
        parte.asistencia.length ? (
          <View>
            <Text>
              Personal propio informado:{" "}
              {parte.asistencia.filter((a) => a.estado === "presente").length}{" "}
              presente(s),{" "}
              {parte.asistencia.filter((a) => a.estado === "ausente").length}{" "}
              ausente(s),{" "}
              {parte.asistencia.filter((a) => a.estado === "licencia").length}{" "}
              con licencia.
            </Text>
            <Text>
              Horas-hombre: Sin registro (no se informaron horas por
              trabajador).
            </Text>
            {parte.asistencia.map((a, i) => (
              <Text key={`${a.trabajadorId ?? a.rut}-${i}`}>
                {a.nombre} · RUT {valor(rutDeFicha(a.rut, a.trabajadorId))} · {valor(a.cargo)} ·{" "}
                {valor(a.estado)}
              </Text>
            ))}
          </View>
        ) : (
          <Text>Sin registro</Text>
        ),
      )}
      {seccion(
        "04",
        "Avance físico",
        parte.avance.length ? (
          <View>
            {parte.avance.map((a, i) => (
              <Text key={`${a.nombre}-${i}`}>
                {a.nombre}: {numero(a.cantidadHoy)} {valor(a.unidad)}
              </Text>
            ))}
          </View>
        ) : (
          <Text>Sin registro</Text>
        ),
      )}
      {seccion(
        "05",
        "Actividades, frentes y restricciones",
        <View>
          <Text>Actividades: {valor(op.actividades)}</Text>
          <Text>Frentes: {valor(op.frentes)}</Text>
          <Text>Restricciones/interferencias: {valor(op.restricciones)}</Text>
        </View>,
      )}
      {seccion(
        "06",
        "Maquinaria y materiales",
        <View>
          <Text>Maquinaria/equipos: {valor(op.maquinaria)}</Text>
          <Text>Materiales recibidos: {valor(op.materiales)}</Text>
        </View>,
      )}
      {seccion(
        "07",
        "Seguridad y visitas",
        <View>
          <Text>
            Charla: {valor(op.charlaSeguridad)} · Asistentes:{" "}
            {valor(op.asistentesCharla)}
          </Text>
          <Text>Incidentes/casi incidentes: {valor(op.incidentes)}</Text>
          <Text>Visitas/instrucciones: {valor(op.visitasInstrucciones)}</Text>
        </View>,
      )}
      {seccion("08", "Subcontratos", <Text>{valor(op.subcontratos)}</Text>)}
      {seccion(
        "09",
        "Registro fotográfico",
        parte.clima.fotos.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {parte.clima.fotos.map((foto, i) => (
              <View
                key={`${i}-${foto.nombre}`}
                style={{ width: "48%", marginBottom: 8 }}
              >
                <Image
                  src={foto.src}
                  style={{ height: 150, objectFit: "cover" }}
                />
                <Text style={{ fontSize: 8, marginTop: 3 }}>
                  {valor(foto.nombre)} · {valor(foto.tomadaEn)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text>Sin registro</Text>
        ),
      )}
      {seccion(
        "10",
        "Observaciones",
        <Text>{valor(op.observaciones || parte.observaciones)}</Text>,
      )}
      {parte.anotaciones?.length
        ? seccion(
            "07",
            "Anotaciones de corrección",
            <View>
              {parte.anotaciones.map((a, i) => (
                <Text key={`${i}-${a.fecha}`}>
                  {fechaHoraChile(a.fecha)} · {a.motivo} · {a.texto} — {a.autor.nombre}, RUT{" "}
                  {a.autor.rut}, {a.autor.cargo}
                </Text>
              ))}
            </View>,
          )
        : null}
      {parte.borrador
        ? null
        : seccion(
            "11",
            "Cierre y firma",
            <View>
              <Text>
                Elaboró: {valor(parte.cerradoPor?.nombre)} · RUT{" "}
                {valor(parte.cerradoPor?.rut)} ·{" "}
                {valor(parte.cerradoPor?.cargo)}
              </Text>
              <Text>Fecha y hora: {fechaHoraChile(parte.cerradoPor?.cerradoEn)}</Text>
            </View>,
          )}
      {!parte.borrador ? (
        <Text style={{ fontSize: 7, fontFamily: F.mono, marginTop: 6 }}>
          SHA-256 contenido: {valor(parte.contenidoSha256)}
        </Text>
      ) : null}
      <Text
        fixed
        style={{
          position: "absolute",
          bottom: 20,
          left: 38,
          right: 38,
          borderTopWidth: 0.7,
          borderTopColor: C.linea,
          paddingTop: 5,
          fontSize: 7,
          color: C.gris,
        }}
        render={({ pageNumber, totalPages }) =>
          `OBRAPRO · RDO-${String(parte.numero).padStart(5, "0")} · SHA ${parte.contenidoSha256?.slice(0, 12) ?? "BORRADOR"} · Pág. ${pageNumber} de ${totalPages}`
        }
      />
    </Page>
  );
}

export function ParteDiarioPdf({
  parte,
  empresa,
}: {
  parte: ParteDiarioPdfSnapshot;
  empresa: EmpresaDocumento;
}) {
  const creado = parte.cerradoPor?.cerradoEn
    ? new Date(parte.cerradoPor.cerradoEn)
    : new Date(`${parte.fecha}T12:00:00.000Z`);
  return (
    <Document
      title={`RDO ${parte.numero} · ${parte.fecha}`}
      author="ObraPro Chile"
      creator="ObraPro"
      creationDate={creado}
      modificationDate={creado}
    >
      <ParteDiarioPagina parte={parte} empresa={empresa} />
    </Document>
  );
}
