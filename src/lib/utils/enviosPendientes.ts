/**
 * Memoria de lo escrito en este equipo y aún no confirmado por el servidor.
 *
 * Firestore reenvía solo lo escrito sin señal, incluso tras cerrar la app. Pero
 * si el servidor lo RECHAZA después de recargar, la promesa original ya no
 * existe y el registro desaparece sin aviso. Con esta lista la pantalla lo
 * detecta y se lo dice al usuario.
 */
export interface EnvioPendiente {
  id: string;
  actualizadoEn: string;
  etiqueta: string;
}

/** Margen para no confundir una escritura recién hecha (u otra pestaña) con un rechazo. */
const MARGEN_MS = 30_000;

/** Escrituras de esta sesión: de ellas avisa su propia promesa. */
const enCurso = new Set<string>();

function leer(clave: string): EnvioPendiente[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(clave) ?? "[]");
    return Array.isArray(lista) ? (lista as EnvioPendiente[]) : [];
  } catch {
    return [];
  }
}

function escribir(clave: string, lista: EnvioPendiente[]): void {
  try {
    if (lista.length) localStorage.setItem(clave, JSON.stringify(lista));
    else localStorage.removeItem(clave);
  } catch {
    /* almacenamiento lleno o bloqueado: se pierde solo este aviso, no el registro */
  }
}

export function anotarEnvio(clave: string, envio: EnvioPendiente): void {
  enCurso.add(`${envio.id}|${envio.actualizadoEn}`);
  escribir(clave, [...leer(clave), envio]);
}

export function cerrarEnvio(clave: string, envio: EnvioPendiente): void {
  enCurso.delete(`${envio.id}|${envio.actualizadoEn}`);
  escribir(clave, leer(clave).filter((e) => e.id !== envio.id || e.actualizadoEn !== envio.actualizadoEn));
}

/**
 * Compara lo anotado en sesiones anteriores con una lista CONFIRMADA por el
 * servidor. Devuelve lo rechazado (no está, o quedó en una versión anterior) y
 * olvida lo que ya llegó.
 */
export function revisarEnvios(
  clave: string,
  confirmados: readonly { id: string; actualizadoEn: string; pendienteDeEnviar?: boolean }[],
  ahora = Date.now(),
): EnvioPendiente[] {
  const rechazados: EnvioPendiente[] = [];
  const quedan: EnvioPendiente[] = [];
  const anotados = leer(clave);
  for (const e of anotados) {
    const d = confirmados.find((x) => x.id === e.id);
    if (enCurso.has(`${e.id}|${e.actualizadoEn}`) || d?.pendienteDeEnviar || ahora - Date.parse(e.actualizadoEn) < MARGEN_MS)
      quedan.push(e);
    else if (!d || d.actualizadoEn < e.actualizadoEn) rechazados.push(e);
  }
  if (quedan.length !== anotados.length) escribir(clave, quedan);
  return rechazados;
}
