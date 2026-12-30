/**
 * Piezas del PDF de la liquidación de sueldo (diseño del 30-dic-2026).
 *
 * Más grandes y calmadas que las genéricas de `@/lib/pdf/marca`: este documento
 * lo abre el trabajador en el celular, a menudo en la obra. Solo muestran lo
 * que reciben; no calculan nada.
 */
import React from "react";
import { View, Text, StyleSheet, type FilaMonto } from "@/lib/pdf/marca/componentes";
import { COLOR_DOC as C, FUENTE as F, fmtCLP, montoEnPalabras } from "@/lib/pdf/marca/tokens";

const L = StyleSheet.create({
  fichas: { flexDirection: "row", gap: 10, marginBottom: 14 },
  ficha: {
    flex: 1,
    backgroundColor: C.papel,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  fichaTitulo: {
    fontFamily: F.texto,
    fontWeight: 700,
    fontSize: 7,
    color: C.gris,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  par: { flexDirection: "row", marginTop: 2.2 },
  parEtiqueta: { width: 72, fontSize: 8, color: C.gris },
  parValor: { flex: 1, fontSize: 8.8, fontWeight: 600 },
  bloque: { marginBottom: 12 },
  bloqueCab: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: C.tinta,
    paddingBottom: 4,
  },
  bloqueTitulo: { flex: 1, fontFamily: F.titulo, fontWeight: 700, fontSize: 11 },
  bloqueMonto: { fontSize: 7, color: C.gris, letterSpacing: 0.8, textTransform: "uppercase" },
  subtitulo: { flexDirection: "row", marginTop: 7, marginBottom: 1 },
  subtituloTexto: {
    flex: 1,
    fontWeight: 700,
    fontSize: 7.2,
    color: C.gris,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  subtituloNota: { fontSize: 7, color: C.grisClaro },
  fila: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 3.8,
    borderBottomWidth: 0.5,
    borderBottomColor: C.linea,
  },
  concepto: { flex: 1, paddingRight: 12, fontSize: 9.5, lineHeight: 1.3 },
  detalle: { fontSize: 7.6, color: C.gris },
  monto: { width: 92, textAlign: "right", fontSize: 9.5 },
  subtotal: { flexDirection: "row", paddingVertical: 4 },
  subtotalTexto: { flex: 1, fontSize: 8.6, fontWeight: 600, color: C.gris },
  subtotalMonto: { width: 92, textAlign: "right", fontSize: 9, fontWeight: 600, color: C.gris },
  total: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 6,
    marginTop: 3,
    backgroundColor: C.papel,
    borderRadius: 3,
  },
  totalTexto: { flex: 1, fontSize: 9.5, fontWeight: 700 },
  totalMonto: { width: 92, textAlign: "right", fontSize: 10, fontWeight: 700 },
  resumen: { flexDirection: "row", justifyContent: "flex-end", marginTop: 2 },
  resumenCaja: { width: 270 },
  resumenFila: { flexDirection: "row", paddingVertical: 2.5 },
  resumenEtiqueta: { flex: 1, fontSize: 9, color: C.gris },
  resumenValor: { fontSize: 9.5, textAlign: "right" },
  liquido: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 5,
    paddingTop: 7,
    borderTopWidth: 1.5,
    borderTopColor: C.tinta,
  },
  liquidoEtiqueta: { flex: 1, fontFamily: F.titulo, fontWeight: 700, fontSize: 11 },
  liquidoValor: { fontFamily: F.titulo, fontWeight: 800, fontSize: 19, textAlign: "right" },
  palabras: { fontSize: 8, color: C.gris, textAlign: "right", marginTop: 4, lineHeight: 1.4 },
});

export function Ficha({ titulo, pares }: { titulo: string; pares: [string, string | undefined][] }) {
  return (
    <View style={L.ficha}>
      <Text style={L.fichaTitulo}>{titulo}</Text>
      {pares.map(([etiqueta, valor]) => (
        <View key={etiqueta} style={L.par}>
          <Text style={L.parEtiqueta}>{etiqueta}</Text>
          <Text style={L.parValor}>{valor?.trim() ? valor : "Sin registro"}</Text>
        </View>
      ))}
    </View>
  );
}

export function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={L.bloque}>
      <View style={L.bloqueCab} minPresenceAhead={60}>
        <Text style={L.bloqueTitulo}>{titulo}</Text>
        <Text style={L.bloqueMonto}>Monto</Text>
      </View>
      {children}
    </View>
  );
}

export function Subtitulo({ children, nota }: { children: string; nota?: string }) {
  return (
    <View style={L.subtitulo} minPresenceAhead={30}>
      <Text style={L.subtituloTexto}>{children}</Text>
      {nota ? <Text style={L.subtituloNota}>{nota}</Text> : null}
    </View>
  );
}

/** Concepto con su detalle en gris en la misma línea, y el monto a la derecha. */
export function Filas({ filas }: { filas: FilaMonto[] }) {
  return (
    <>
      {filas.map((f, i) => (
        <View key={`${i}-${f.concepto}`} style={L.fila} wrap={false}>
          <Text style={L.concepto}>
            {f.concepto}
            {f.detalle ? <Text style={L.detalle}>{`   ${f.detalle}`}</Text> : null}
          </Text>
          <Text style={L.monto}>{fmtCLP(f.monto)}</Text>
        </View>
      ))}
    </>
  );
}

export function Subtotal({ etiqueta, monto }: { etiqueta: string; monto: number }) {
  return (
    <View style={L.subtotal} wrap={false}>
      <Text style={L.subtotalTexto}>{etiqueta}</Text>
      <Text style={L.subtotalMonto}>{fmtCLP(monto)}</Text>
    </View>
  );
}

export function Total({ etiqueta, monto }: { etiqueta: string; monto: number }) {
  return (
    <View style={L.total} wrap={false}>
      <Text style={L.totalTexto}>{etiqueta}</Text>
      <Text style={L.totalMonto}>{fmtCLP(monto)}</Text>
    </View>
  );
}

/** Resumen final: haberes menos descuentos y el líquido, sin bloque negro. */
export function Resumen({ haberes, descuentos, liquido }: { haberes: number; descuentos: number; liquido: number }) {
  return (
    <View style={L.resumen} wrap={false}>
      <View style={L.resumenCaja}>
        <View style={L.resumenFila}>
          <Text style={L.resumenEtiqueta}>Total haberes</Text>
          <Text style={L.resumenValor}>{fmtCLP(haberes)}</Text>
        </View>
        <View style={L.resumenFila}>
          <Text style={L.resumenEtiqueta}>Total descuentos</Text>
          <Text style={L.resumenValor}>{`-${fmtCLP(descuentos)}`}</Text>
        </View>
        <View style={L.liquido}>
          <Text style={L.liquidoEtiqueta}>Líquido a pagar</Text>
          <Text style={L.liquidoValor}>{fmtCLP(liquido)}</Text>
        </View>
        <Text style={L.palabras}>{`Son ${montoEnPalabras(liquido)}.`}</Text>
      </View>
    </View>
  );
}

export const estilosLiquidacion = L;
