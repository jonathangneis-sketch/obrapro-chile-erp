/**
 * Marcador diario de los avisos por correo de los crons.
 *
 * Antes cada cron leía el marcador, enviaba el correo y escribía el marcador al
 * final: si el cron corría dos veces a la vez (reintento de Vercel o disparo
 * manual), ambas corridas veían "sin marcador" y mandaban el correo doble.
 *
 * Ahora el marcador se RESERVA antes de enviar con `create()`, que en Firestore
 * es atómico: falla si el documento ya existe. Quien no logra reservar se salta
 * el envío. Si el envío falla, el marcador se libera para reintentar en la
 * próxima corrida; si el proceso muere a mitad, el marcador queda y se prefiere
 * perder un recordatorio a duplicarlo.
 */

export interface DocumentoMarcador {
  create(datos: Record<string, unknown>): Promise<unknown>;
  set(datos: Record<string, unknown>): Promise<unknown>;
  delete(): Promise<unknown>;
}

function esYaExiste(error: unknown): boolean {
  const e = error as { code?: unknown; message?: unknown } | null;
  if (!e) return false;
  if (e.code === 6 || e.code === "already-exists" || e.code === "ALREADY_EXISTS") return true;
  return typeof e.message === "string" && /already exists|ALREADY_EXISTS/i.test(e.message);
}

/** true si esta corrida logró reservar el marcador; false si otra ya lo tenía. */
export async function reservarMarcadorCron(
  marcador: DocumentoMarcador,
  datos: Record<string, unknown>,
): Promise<boolean> {
  try {
    await marcador.create({ ...datos, estado: "reservado", reservadoEn: new Date().toISOString() });
    return true;
  } catch (error) {
    if (esYaExiste(error)) return false;
    throw error;
  }
}

/** Deja el marcador definitivo tras un envío exitoso. */
export async function confirmarMarcadorCron(
  marcador: DocumentoMarcador,
  datos: Record<string, unknown>,
): Promise<void> {
  await marcador.set({ ...datos, estado: "enviado" });
}

/** Libera la reserva (envío fallido) para reintentar. Nunca lanza. */
export async function liberarMarcadorCron(marcador: DocumentoMarcador): Promise<void> {
  try {
    await marcador.delete();
  } catch {
    /* si no se pudo liberar, mañana se reintenta igual */
  }
}
