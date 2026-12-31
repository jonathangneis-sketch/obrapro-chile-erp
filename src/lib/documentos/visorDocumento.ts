/**
 * Vista previa de documentos — estado compartido de toda la app.
 *
 * Antes, abrir una liquidación, un contrato o un certificado lo bajaba directo
 * al teléfono: el trabajador salía de ObraPro, buscaba el archivo en Descargas
 * y muchas veces no volvía a firmar. Ahora cualquier pantalla (portal o panel)
 * llama a `abrirDocumento()` con el archivo ya pedido y un solo visor, montado
 * en el layout raíz, lo muestra encima. Descargar queda como botón dentro del
 * visor, para quien lo quiera guardar.
 *
 * Sin React ni navegador aquí: es un almacén mínimo (suscribir / leer) para
 * `useSyncExternalStore` y es testeable con Vitest sin DOM.
 */

export interface AccionVisor {
  /** Texto del botón, por ejemplo «Firmar con mi PIN». */
  texto: string;
  /** Se llama después de cerrar el visor. */
  alPulsar: () => void;
}

export interface DocumentoEnVisor {
  /** El archivo tal como lo devolvió el servidor o lo generó react-pdf. */
  blob: Blob;
  /** Nombre con extensión que se usa si la persona lo descarga. */
  nombreArchivo: string;
  /** Lo que se lee arriba del visor: «Liquidación de noviembre 2026». */
  titulo: string;
  /** Acción principal opcional al pie (firmar, aprobar…). */
  accion?: AccionVisor;
}

export type TipoVista = "pdf" | "imagen" | "otro";

type Oyente = () => void;

let actual: DocumentoEnVisor | null = null;
let visoresMontados = 0;
const oyentes = new Set<Oyente>();

function avisar() {
  for (const o of oyentes) o();
}

/** Para `useSyncExternalStore`. */
export function suscribirVisor(oyente: Oyente): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function documentoEnVisor(): DocumentoEnVisor | null {
  return actual;
}

/** El visor del layout avisa que está montado; sin él se descarga como antes. */
export function registrarVisorMontado(): () => void {
  visoresMontados += 1;
  return () => {
    visoresMontados = Math.max(0, visoresMontados - 1);
  };
}

export function hayVisorMontado(): boolean {
  return visoresMontados > 0;
}

/**
 * Muestra el documento en el visor. Si no hay visor montado (una prueba, una
 * página fuera del layout), lo descarga para que nunca quede en nada.
 */
export function abrirDocumento(doc: DocumentoEnVisor): void {
  if (!hayVisorMontado()) {
    descargarArchivo(doc.blob, doc.nombreArchivo);
    return;
  }
  actual = doc;
  avisar();
}

export function cerrarDocumento(): void {
  if (actual === null) return;
  actual = null;
  avisar();
}

/** Qué sabe mostrar el visor, según el tipo del archivo o su extensión. */
export function tipoVista(tipo: string | null | undefined, nombreArchivo = ""): TipoVista {
  const t = (tipo ?? "").split(";")[0].trim().toLowerCase();
  if (t === "application/pdf") return "pdf";
  if (t.startsWith("image/") && t !== "image/svg+xml") return "imagen";
  const ext = nombreArchivo.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "imagen";
  return "otro";
}

/** Entrega el archivo al navegador como descarga. */
export function descargarArchivo(blob: Blob, nombreArchivo: string): void {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Firefox y Safari cancelan la descarga si el enlace se revoca en el mismo tick.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Solo para pruebas: deja el almacén como recién cargado. */
export function reiniciarVisorParaPruebas(): void {
  actual = null;
  visoresMontados = 0;
  oyentes.clear();
}
