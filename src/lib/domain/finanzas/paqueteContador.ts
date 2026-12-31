/**
 * OBRAPRO CHILE — Paquete mensual para el contador.
 *
 * Función pura que decide QUÉ archivos lleva el .zip del mes (el zip en sí se
 * arma en el navegador, ver `paqueteContadorClient`). Reúne los libros de
 * compras y ventas ya calculados, el libro de remuneraciones si se pudo
 * obtener, y un LEEME.txt que explica el contenido y, si falta algo, por qué.
 */
import { libroToCsv } from "@/lib/domain/finanzas/libroCsv";
import { formatCLP } from "@/lib/formato";
import type { LibroResumen } from "@/types/finanzas";

export interface ArchivoPaquete {
  nombre: string;
  /** Texto (UTF-8) o bytes: el LRE va tal cual lo entrega el servidor (ANSI). */
  contenido: string | Uint8Array;
}

export interface LrePaquete {
  /** Nombre sugerido por el servidor (se sanea: sin rutas ni caracteres raros). */
  nombre: string;
  contenido: Uint8Array;
}

export interface EntradaPaqueteContador {
  /** Mes en formato YYYY-MM. */
  periodo: string;
  libroCompras: LibroResumen;
  libroVentas: LibroResumen;
  lre?: LrePaquete | null;
  /** Por qué no se incluyó el LRE (se explica en el LEEME). */
  motivoSinLre?: string;
  generadoEn?: Date;
}

export const AVISO_PAQUETE_CONTADOR =
  "Documento de apoyo; no reemplaza la declaración ante el SII.";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function validarPeriodo(periodo: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
    throw new Error(`Periodo inválido: "${periodo}". Debe tener formato AAAA-MM.`);
  }
}

/** "2026-05" → "mayo de 2026". */
export function etiquetaPeriodo(periodo: string): string {
  validarPeriodo(periodo);
  const [anio, mes] = periodo.split("-");
  return `${MESES[Number(mes) - 1]} de ${anio}`;
}

export function nombreZipContador(periodo: string): string {
  validarPeriodo(periodo);
  return `paquete-contador-${periodo}.zip`;
}

/** Nombre de archivo seguro: solo la última parte, sin caracteres de ruta ni de control. */
function nombreSeguro(nombre: string, porDefecto: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? "";
  const limpio = base.replace(/[^\w.\- ]/g, "_").replace(/^\.+/, "").trim();
  return limpio.length > 0 && limpio.length <= 120 ? limpio : porDefecto;
}

function fechaGeneracion(d: Date): string {
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Santiago",
  }).format(d);
}

const clp = (n: number) => formatCLP(Number.isFinite(n) ? n : 0);

function lineaLibro(titulo: string, archivo: string, libro: LibroResumen): string {
  const docs = libro.cantidadDocumentos;
  const resumen =
    docs === 0
      ? "sin documentos en el mes"
      : `${docs} ${docs === 1 ? "documento" : "documentos"}, IVA ${clp(libro.totalIva)}, total ${clp(libro.totalGeneral)}`;
  return `- ${archivo}: ${titulo} (${resumen}).`;
}

/** ¿Hay algo que valga la pena entregar? Un paquete sin documentos ni LRE no se descarga. */
export function paqueteTieneContenido(
  entrada: Pick<EntradaPaqueteContador, "libroCompras" | "libroVentas" | "lre">,
): boolean {
  return (
    entrada.libroCompras.cantidadDocumentos > 0 ||
    entrada.libroVentas.cantidadDocumentos > 0 ||
    !!entrada.lre
  );
}

export function armarPaqueteContador(entrada: EntradaPaqueteContador): ArchivoPaquete[] {
  const { periodo, libroCompras, libroVentas } = entrada;
  validarPeriodo(periodo);
  // Un libro de otro mes en el paquete del mes elegido sería un error silencioso de contabilidad.
  if (libroCompras.periodo !== periodo || libroVentas.periodo !== periodo) {
    throw new Error("Los libros no corresponden al mes elegido. Espera a que terminen de cargar.");
  }

  const nombreCompras = `libro-compras-${periodo}.csv`;
  const nombreVentas = `libro-ventas-${periodo}.csv`;
  const archivos: ArchivoPaquete[] = [
    { nombre: nombreCompras, contenido: libroToCsv(libroCompras) },
    { nombre: nombreVentas, contenido: libroToCsv(libroVentas) },
  ];

  const lre = entrada.lre ?? null;
  const nombreLre = lre ? nombreSeguro(lre.nombre, `LRE_${periodo.replace("-", "")}.csv`) : null;
  if (lre && nombreLre) archivos.push({ nombre: nombreLre, contenido: lre.contenido });

  const lineas: string[] = [
    "PAQUETE MENSUAL PARA EL CONTADOR - ObraPro Chile",
    "",
    `Periodo: ${etiquetaPeriodo(periodo)} (${periodo})`,
    `Generado el: ${fechaGeneracion(entrada.generadoEn ?? new Date())}`,
    "",
    "Contenido:",
    lineaLibro("libro de compras", nombreCompras, libroCompras),
    lineaLibro("libro de ventas", nombreVentas, libroVentas),
    lre && nombreLre
      ? `- ${nombreLre}: libro de remuneraciones electrónico (LRE) del mes, con los códigos del instructivo de la Dirección del Trabajo. Viene en formato ANSI (Latin-1), como lo pide Mi DT.`
      : "- Libro de remuneraciones (LRE): NO incluido en este paquete.",
  ];
  if (!lre) {
    lineas.push(
      `  Motivo: ${entrada.motivoSinLre?.trim() || "no se pudo obtener para este mes."}`,
      "  Se descarga en RR.HH. > Fiscalización DT. Si tu rol no entra a RR.HH., pídelo a tu administrador.",
    );
  }
  lineas.push(
    "",
    "Notas:",
    "- Los CSV usan punto y coma (;) como separador y se abren directo en Excel configurado para Chile.",
    "- En los libros, las notas de crédito aparecen con montos negativos.",
    "",
    AVISO_PAQUETE_CONTADOR,
    "",
  );
  archivos.push({ nombre: "LEEME.txt", contenido: lineas.join("\r\n") });

  return archivos;
}
