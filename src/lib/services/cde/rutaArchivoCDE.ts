/**
 * Ruta de Storage de un documento del CDE de una obra.
 *
 * Antes cada documento guardaba la URL de descarga de Firebase (`storageUrl`),
 * que lleva un token permanente: cualquiera que tuviera el enlace podía bajar el
 * archivo para siempre, aunque ya no fuera miembro de la empresa. Ahora el
 * documento guarda la ruta (`storagePath`) y el navegador pide un enlace firmado
 * de pocos minutos a `GET /api/proyectos/[id]/cde/[docId]`, que comprueba la
 * sesión cada vez.
 *
 * Los documentos antiguos se leen igual: la ruta sale de `storagePath`, de la
 * URL guardada (sin hacerle ninguna petición) o del patrón de subida
 * `proyectos/{obra}/cde/{carpeta}/{id}_{nombre}`. En todos los casos la ruta
 * tiene que quedar dentro de la carpeta CDE de esa obra.
 */

import { rutaStorageDesdeUrl } from "@/lib/portal/documentos/archivos";

export interface DatosArchivoCDE {
  id?: unknown;
  folderId?: unknown;
  nombre?: unknown;
  storagePath?: unknown;
  storageUrl?: unknown;
}

function tramoValido(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    valor.length > 0 &&
    !valor.includes("/") &&
    !valor.includes("\\") &&
    valor !== "." &&
    valor !== ".."
  );
}

/** Ruta del archivo en Storage, o `null` si no queda dentro del CDE de la obra. */
export function rutaArchivoCDE(
  proyectoId: string,
  docId: string,
  datos: DatosArchivoCDE,
  bucket: string,
): string | null {
  if (!tramoValido(proyectoId) || !tramoValido(docId)) return null;
  const prefijo = `proyectos/${proyectoId}/cde/`;
  const dentroDelCde = (ruta: string | null): ruta is string =>
    !!ruta &&
    ruta.startsWith(prefijo) &&
    !ruta.split("/").some((t) => t === "" || t === "." || t === "..");

  const desdeRuta = rutaStorageDesdeUrl(datos.storagePath, bucket);
  if (dentroDelCde(desdeRuta)) return desdeRuta;

  const desdeUrl = rutaStorageDesdeUrl(datos.storageUrl, bucket);
  if (dentroDelCde(desdeUrl)) return desdeUrl;

  if (tramoValido(datos.folderId) && typeof datos.nombre === "string" && datos.nombre) {
    const armada = `${prefijo}${datos.folderId}/${docId}_${datos.nombre}`;
    if (dentroDelCde(armada) && armada.split("/").length === 5) return armada;
  }
  return null;
}
