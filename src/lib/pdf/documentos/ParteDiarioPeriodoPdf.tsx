import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import {
  ParteDiarioPagina,
  type ParteDiarioPdfSnapshot,
} from "./ParteDiarioPdf";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";

export function ParteDiarioPeriodoPdf({
  partes,
  empresa,
  desde,
  hasta,
}: {
  partes: ParteDiarioPdfSnapshot[];
  empresa: EmpresaDocumento;
  desde: string;
  hasta: string;
}) {
  const diasTrabajados = partes.filter(
    (p) => p.asistencia.length > 0 || p.avance.length > 0,
  ).length;
  const paralizaciones = partes.filter((p) =>
    Boolean(
      (p as ParteDiarioPdfSnapshot & { horasPerdidas?: number }).horasPerdidas,
    ),
  ).length;
  const horasPerdidas = partes.reduce(
    (s, p) =>
      s +
      ((p as ParteDiarioPdfSnapshot & { horasPerdidas?: number })
        .horasPerdidas ?? 0),
    0,
  );
  const avance = new Map<
    string,
    { cantidad: number; unidad: string; nombre: string }
  >();
  for (const parte of partes)
    for (const linea of parte.avance) {
      const clave = linea.partidaId ?? linea.nombre;
      const actual = avance.get(clave) ?? {
        cantidad: 0,
        unidad: linea.unidad,
        nombre: linea.nombre,
      };
      actual.cantidad += linea.cantidadHoy;
      avance.set(clave, actual);
    }
  return (
    <Document
      title={`RDO ${desde} a ${hasta}`}
      author="ObraPro Chile"
      creator="ObraPro"
      creationDate={new Date(`${desde}T12:00:00.000Z`)}
      modificationDate={new Date(`${desde}T12:00:00.000Z`)}
    >
      <Page
        size="A4"
        style={{
          padding: 40,
          fontFamily: F.texto,
          fontSize: 9,
          color: C.tinta,
        }}
      >
        <Text style={{ fontFamily: F.titulo, fontSize: 18, fontWeight: 800 }}>
          CONSOLIDADO DE REPORTES DIARIOS
        </Text>
        <Text style={{ marginTop: 8 }}>
          {empresa.nombre} · RUT {empresa.rut || "Sin registro"}
        </Text>
        <Text style={{ marginTop: 5 }}>
          Período {desde} a {hasta}
        </Text>
        <View
          style={{
            marginTop: 24,
            borderBottomWidth: 1,
            borderBottomColor: C.tinta,
            paddingBottom: 5,
          }}
        >
          <Text style={{ fontFamily: F.titulo, fontSize: 10 }}>ÍNDICE</Text>
        </View>
        {partes.map((p) => (
          <Text key={`${p.fecha}-${p.numero}`} style={{ marginTop: 6 }}>
            {p.fecha} · RDO-{String(p.numero).padStart(5, "0")} ·{" "}
            {p.borrador ? "Borrador" : "Cerrado"}
          </Text>
        ))}
        <View
          style={{
            marginTop: 24,
            borderBottomWidth: 1,
            borderBottomColor: C.tinta,
            paddingBottom: 5,
          }}
        >
          <Text style={{ fontFamily: F.titulo, fontSize: 10 }}>
            RESUMEN DEL PERÍODO
          </Text>
        </View>
        <Text style={{ marginTop: 8 }}>
          Días trabajados: {diasTrabajados} · Días con paralización:{" "}
          {paralizaciones} · Horas perdidas registradas: {horasPerdidas}
        </Text>
        <Text style={{ marginTop: 5 }}>
          Horas-hombre: Sin registro (no se informaron horas de jornada).
        </Text>
        <Text style={{ marginTop: 10, fontWeight: 700 }}>
          Avance informado por partida
        </Text>
        {avance.size ? (
          [...avance.entries()].map(([id, data]) => (
            <Text key={id} style={{ marginTop: 4 }}>
              {data.nombre}: {data.cantidad} {data.unidad}
            </Text>
          ))
        ) : (
          <Text style={{ marginTop: 4 }}>Sin registro</Text>
        )}
        <Text
          fixed
          style={{
            position: "absolute",
            bottom: 24,
            left: 40,
            right: 40,
            borderTopWidth: 0.7,
            borderTopColor: C.linea,
            paddingTop: 5,
            fontSize: 7,
            color: C.gris,
          }}
          render={({ pageNumber, totalPages }) =>
            `OBRAPRO · CONSOLIDADO ${desde}–${hasta} · Pág. ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
      {partes.map((parte) => (
        <ParteDiarioPagina
          key={`${parte.fecha}-${parte.numero}`}
          parte={parte}
          empresa={empresa}
        />
      ))}
    </Document>
  );
}
