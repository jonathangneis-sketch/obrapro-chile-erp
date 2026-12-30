/**
 * Cambios hechos en este equipo que el servidor todavía no confirma.
 *
 * Firestore (con `persistentLocalCache`, ver `lib/firebase.ts`) aplica cada
 * escritura en el equipo al instante y la guarda en IndexedDB hasta poder
 * enviarla, incluso si el navegador se cierra. Pero la promesa de
 * `setDoc`/`updateDoc` recién se cumple cuando el SERVIDOR responde: sin señal,
 * un `await setDoc(...)` deja el botón girando para siempre aunque el dato ya
 * esté guardado.
 *
 * `guardarSinColgarse` resuelve eso: espera la confirmación solo mientras
 * tenga sentido (con señal y no más de `ESPERA_MAXIMA_MS`) y, si no llega,
 * responde «en_equipo» y sigue siguiendo la escritura por detrás. El aviso de
 * conexión (`AvisoConexion`) muestra cuántas siguen por enviar y avisa si el
 * servidor rechaza alguna después.
 *
 * Solo sirve para escrituras con el SDK cliente de Firestore. Lo que pasa por
 * `/api` o acciones de servidor necesita la red sí o sí (dinero, correlativos,
 * correos): esas pantallas deben decir que se necesita señal.
 *
 * El conteo vive en memoria: tras recargar la página Firestore igual envía lo
 * que quedó en su cola, pero aquí no se cuenta. Para el cierre de sesión se usa
 * `waitForPendingWrites`, que sí lo ve (`lib/pwa/datosDelEquipo.ts`).
 */

export type ResultadoGuardado = "enviado" | "en_equipo";

export interface CambioRechazado {
  id: number;
  etiqueta: string;
  /** Mensaje ya apto para el usuario. */
  mensaje: string;
}

export interface EstadoCambios {
  /** Escrituras aplicadas en el equipo que el servidor no ha confirmado. */
  porEnviar: number;
  /** Escrituras que el servidor rechazó después de guardarse en el equipo. */
  rechazados: readonly CambioRechazado[];
}

/** Con señal, cuánto se espera la confirmación antes de dejar de bloquear. */
export const ESPERA_MAXIMA_MS = 6000;

let estado: EstadoCambios = { porEnviar: 0, rechazados: [] };
let siguienteId = 1;
const oyentes = new Set<() => void>();

function publicar(nuevo: EstadoCambios) {
  estado = nuevo;
  oyentes.forEach((o) => o());
}

export function suscribirCambios(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function leerCambios(): EstadoCambios {
  return estado;
}

const SIN_CAMBIOS: EstadoCambios = { porEnviar: 0, rechazados: [] };
/** Para `useSyncExternalStore` en el servidor. */
export function leerCambiosServidor(): EstadoCambios {
  return SIN_CAMBIOS;
}

export function descartarRechazo(id: number): void {
  publicar({ ...estado, rechazados: estado.rechazados.filter((r) => r.id !== id) });
}

function enLinea(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

/**
 * Sigue una escritura de Firestore ya iniciada.
 *
 * @param escritura  La promesa que devolvió `setDoc`/`updateDoc`/`addDoc`/
 *                   `batch.commit()`. Ya debe estar iniciada: el dato queda en
 *                   el equipo en el momento de la llamada.
 * @param etiqueta   Qué se guardó, en palabras del usuario («Checklist del día»).
 * @param mensajeRechazo  Convierte el error del servidor en un texto apto.
 */
export function guardarSinColgarse(
  escritura: Promise<unknown>,
  etiqueta: string,
  mensajeRechazo: (err: unknown) => string = () => "El servidor no lo aceptó. Vuelve a ingresarlo.",
  esperaMs: number = ESPERA_MAXIMA_MS,
): Promise<ResultadoGuardado> {
  publicar({ ...estado, porEnviar: estado.porEnviar + 1 });
  let resuelta = false;

  const final = Promise.resolve(escritura).then(
    () => {
      publicar({ ...estado, porEnviar: Math.max(0, estado.porEnviar - 1) });
    },
    (err: unknown) => {
      const rechazo: CambioRechazado = { id: siguienteId++, etiqueta, mensaje: mensajeRechazo(err) };
      publicar({
        porEnviar: Math.max(0, estado.porEnviar - 1),
        // Se guardan los últimos 5: el aviso no debe crecer sin fin.
        rechazados: [...estado.rechazados, rechazo].slice(-5),
      });
      // Si quien llamó todavía espera, que reciba el error (botón con mensaje);
      // si ya siguió de largo, el rechazo queda en el aviso de conexión.
      if (!resuelta) throw err;
    },
  );

  if (!enLinea()) {
    resuelta = true;
    final.catch(() => undefined);
    return Promise.resolve("en_equipo");
  }

  return new Promise<ResultadoGuardado>((resolver, rechazar) => {
    const plazo = setTimeout(() => {
      resuelta = true;
      final.catch(() => undefined);
      resolver("en_equipo");
    }, esperaMs);
    final.then(
      () => {
        clearTimeout(plazo);
        if (!resuelta) {
          resuelta = true;
          resolver("enviado");
        }
      },
      (err: unknown) => {
        clearTimeout(plazo);
        if (!resuelta) {
          resuelta = true;
          rechazar(err);
        }
      },
    );
  });
}

/** Solo para pruebas. */
export function __reiniciarCambios(): void {
  estado = { porEnviar: 0, rechazados: [] };
  siguienteId = 1;
  oyentes.clear();
}
