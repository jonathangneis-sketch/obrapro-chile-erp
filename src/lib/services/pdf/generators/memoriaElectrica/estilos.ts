/**
 * Estilos y constantes de diseño para la Memoria Explicativa Eléctrica (RIC N°18).
 * Sistema de marca ObraPro (tokens.ts): Sora, Inter, JetBrains Mono, C.tinta, C.naranja.
 */
import { StyleSheet } from "@/lib/pdf/marca/componentes";
import { COLOR_DOC as C, FUENTE as F } from "@/lib/pdf/marca/tokens";

export const ESTILOS_MEMORIA = StyleSheet.create({
  page: {
    paddingTop: 56,
    paddingBottom: 44,
    paddingHorizontal: 36,
    fontFamily: F.texto,
    fontSize: 8,
    color: C.tinta,
    backgroundColor: C.blanco,
  },

  // Encabezado fijo en todas las páginas
  headerFijo: {
    position: "absolute",
    top: 12,
    left: 36,
    right: 36,
  },
  headerBarraNaranja: {
    height: 3,
    backgroundColor: C.naranja,
    marginBottom: 4,
  },
  headerFilaSuperior: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerMarca: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerObraPro: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 9.5,
    color: C.naranja,
  },
  headerTituloDoc: {
    fontFamily: F.titulo,
    fontWeight: 700,
    fontSize: 9,
    color: C.tinta,
  },
  headerPagina: {
    fontFamily: F.mono,
    fontSize: 7,
    color: C.gris,
  },
  headerSubRow: {
    flexDirection: "row",
  },
  headerSubtitulo: {
    fontFamily: F.texto,
    fontSize: 7,
    color: C.gris,
    marginTop: 1,
  },
  headerRegla: {
    height: 0.6,
    backgroundColor: C.tinta,
    marginTop: 3,
    marginBottom: 2,
  },
  headerAvisoBorrador: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.2,
    color: C.gris,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },

  // Pie fijo en todas las páginas
  pieFijo: {
    position: "absolute",
    bottom: 14,
    left: 36,
    right: 36,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 0.6,
    borderTopColor: C.linea,
    paddingTop: 4,
  },
  pieLogo: {
    width: 38,
    height: 8,
    marginRight: 6,
    opacity: 0.85,
  },
  pieTexto: {
    fontSize: 6.2,
    color: C.grisClaro,
  },
  piePagina: {
    fontFamily: F.mono,
    fontSize: 6.5,
    color: C.grisClaro,
    marginLeft: "auto",
  },

  // Portada
  portadaContenedor: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 16,
  },
  portadaLogoEmpresa: {
    maxWidth: 120,
    maxHeight: 36,
    objectFit: "contain",
    alignSelf: "center",
    marginBottom: 12,
  },
  portadaTitulo: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 22,
    textAlign: "center",
    color: C.tinta,
  },
  portadaSubtitulo: {
    fontFamily: F.titulo,
    fontSize: 14,
    textAlign: "center",
    color: C.gris,
    marginTop: 2,
  },
  portadaSeparador: {
    width: 60,
    height: 2,
    backgroundColor: C.naranja,
    alignSelf: "center",
    marginVertical: 10,
  },
  portadaProyecto: {
    fontFamily: F.titulo,
    fontWeight: 700,
    fontSize: 12,
    textAlign: "center",
    color: C.tinta,
  },
  portadaTramite: {
    fontSize: 8.5,
    textAlign: "center",
    color: C.gris,
    marginTop: 2,
  },
  portadaElaborador: {
    fontSize: 8,
    textAlign: "center",
    color: C.gris,
    marginTop: 2,
  },
  portadaAvisoBox: {
    borderWidth: 0.6,
    borderColor: C.gris,
    padding: 6,
    marginTop: 12,
    marginBottom: 12,
    backgroundColor: C.papel,
  },
  portadaAvisoTexto: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 7.2,
    textAlign: "center",
    color: C.tinta,
    lineHeight: 1.3,
  },

  // Índice
  indiceTitulo: {
    fontFamily: F.titulo,
    fontWeight: 800,
    fontSize: 14,
    marginBottom: 8,
    color: C.tinta,
  },
  indiceTexto: {
    fontSize: 7.8,
    lineHeight: 1.45,
    color: C.tinta,
  },
  indiceAvisoBox: {
    borderWidth: 0.6,
    borderColor: C.gris,
    padding: 7,
    marginTop: 12,
    backgroundColor: C.papel,
  },
  indiceAvisoTexto: {
    fontSize: 6.8,
    lineHeight: 1.35,
    color: C.tinta,
  },

  // Secciones
  seccion: {
    marginTop: 10,
    marginBottom: 8,
  },
  seccionTitulo: {
    fontFamily: F.titulo,
    fontWeight: 700,
    fontSize: 10,
    color: C.tinta,
    borderBottomWidth: 0.8,
    borderBottomColor: C.tinta,
    paddingBottom: 2,
    marginBottom: 5,
  },
  subseccionTitulo: {
    fontFamily: F.titulo,
    fontWeight: 700,
    fontSize: 8.5,
    color: C.tinta,
    marginTop: 4,
    marginBottom: 2,
  },
  parrafo: {
    fontSize: 7.8,
    lineHeight: 1.45,
    color: C.tinta,
    marginBottom: 4,
  },
  nota: {
    fontSize: 6.8,
    lineHeight: 1.35,
    color: C.gris,
    marginTop: 3,
    marginBottom: 4,
  },

  // Tablas
  tabla: {
    borderTopWidth: 0.6,
    borderLeftWidth: 0.6,
    borderColor: C.linea,
    marginVertical: 4,
  },
  tablaFila: {
    flexDirection: "row",
  },
  tablaCabecera: {
    flexDirection: "row",
    backgroundColor: C.papel,
    borderBottomWidth: 0.8,
    borderColor: C.tinta,
  },
  tablaCeldaCabecera: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.2,
    color: C.tinta,
    paddingVertical: 3,
    paddingHorizontal: 3,
    borderRightWidth: 0.6,
    borderRightColor: C.linea,
    textTransform: "uppercase",
  },
  tablaCelda: {
    fontSize: 6.8,
    paddingVertical: 2.5,
    paddingHorizontal: 3,
    borderRightWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: C.linea,
    color: C.tinta,
  },
  tablaFilaTotal: {
    flexDirection: "row",
    backgroundColor: C.papel,
    borderTopWidth: 0.8,
    borderTopColor: C.tinta,
  },
  tablaCeldaTotal: {
    fontFamily: F.mono,
    fontWeight: 700,
    fontSize: 6.8,
    paddingVertical: 3,
    paddingHorizontal: 3,
    borderRightWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: C.linea,
    color: C.tinta,
  },
});

