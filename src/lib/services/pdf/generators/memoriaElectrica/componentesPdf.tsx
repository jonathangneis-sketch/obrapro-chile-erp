/**
 * Componentes reutilizables para la Memoria Explicativa Eléctrica (RIC N°18).
 */
import React from "react";
import {
  View,
  Text,
  Image,
  LOGO_OBRAPRO_PNG,
} from "@/lib/pdf/marca/componentes";
import { AVISO_BORRADOR_CORTO } from "@/lib/electrico/avisoBorrador";
import { COLOR_DOC as C } from "@/lib/pdf/marca/tokens";
import { ESTILOS_MEMORIA as S } from "./estilos";

export function EncabezadoMemoria({ projectName }: { projectName: string }) {
  return (
    <View fixed style={S.headerFijo}>
      <View style={S.headerBarraNaranja} />
      <View style={S.headerFilaSuperior}>
        <View style={S.headerMarca}>
          <Text style={S.headerObraPro}>ObraPro</Text>
          <Text style={S.headerTituloDoc}>Memoria explicativa · Instalación eléctrica</Text>
        </View>
        <Text
          style={S.headerPagina}
          render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} de ${totalPages}`}
        />
      </View>
      <View style={S.headerSubRow}>
        <Text style={S.headerSubtitulo}>
          {`Proyecto: ${projectName.substring(0, 70)}  |  Trámite: declaración SEC TE-1`}
        </Text>
      </View>
      <View style={S.headerRegla} />
      <Text style={S.headerAvisoBorrador}>{AVISO_BORRADOR_CORTO}</Text>
    </View>
  );
}

import { leyendaNormativaEspecialidad } from "@/lib/normativa/registroVigencias";

export function PieMemoria() {
  const leyenda = leyendaNormativaEspecialidad("electrica");
  return (
    <View fixed style={S.pieFijo}>
      <Image src={LOGO_OBRAPRO_PNG} style={S.pieLogo} />
      <Text style={S.pieTexto}>
        Documento emitido con ObraPro · Memoria explicativa SEC TE-1 · {leyenda}
      </Text>
      <Text
        style={S.piePagina}
        render={({ pageNumber, totalPages }) => `Pág. ${pageNumber} de ${totalPages}`}
      />
    </View>
  );
}

export function BloqueSeccion({
  titulo,
  children,
  esSubseccion = false,
  wrap = true,
}: {
  titulo: string;
  children?: React.ReactNode;
  esSubseccion?: boolean;
  wrap?: boolean;
}) {
  return (
    <View style={S.seccion} wrap={wrap}>
      <Text
        minPresenceAhead={30}
        style={esSubseccion ? S.tituloNivel2 : S.tituloNivel1}
      >
        {titulo}
      </Text>
      {children}
    </View>
  );
}

export function TablaClaveValor({
  filas,
  anchoEtiqueta = 140,
}: {
  filas: { etiqueta: string; valor: string | undefined | null; esTitulo?: boolean }[];
  anchoEtiqueta?: number;
}) {
  return (
    <View style={S.tabla} wrap={false}>
      {filas.map((f, i) =>
        f.esTitulo ? (
          <View key={i} style={[S.tablaFila, { backgroundColor: C.papel }]}>
            <Text
              style={[
                S.tablaCelda,
                { flex: 1, fontWeight: 700, fontSize: 7, textTransform: "uppercase" },
              ]}
            >
              {f.etiqueta}
            </Text>
          </View>
        ) : (
          <View key={i} style={S.tablaFila}>
            <Text
              style={[
                S.tablaCelda,
                { width: anchoEtiqueta, color: C.gris, fontWeight: 600 },
              ]}
            >
              {f.etiqueta}
            </Text>
            <Text style={[S.tablaCelda, { flex: 1 }]}>
              {f.valor?.trim() || "Sin registro"}
            </Text>
          </View>
        ),
      )}
    </View>
  );
}
