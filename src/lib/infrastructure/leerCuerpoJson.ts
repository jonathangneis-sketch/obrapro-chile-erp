/**
 * Lee el cuerpo de una solicitud como JSON sin lanzar nunca.
 *
 * Un cuerpo vacío o que no es JSON hace que `req.json()` lance una excepción;
 * si nadie la atrapa, la ruta responde 500. Con este helper la ruta decide:
 * `ok: false` significa "respóndele 400 al cliente".
 *
 * Solo comprueba que sea JSON. Si es válido pero no es un objeto (un número,
 * `null`, un arreglo), lo devuelve tal cual y la ruta sigue con su validación.
 *
 * Uso (después de autenticar, antes de validar):
 *   const lectura = await leerCuerpoJson(req);
 *   if (!lectura.ok) {
 *     return NextResponse.json({ error: MENSAJE_CUERPO_NO_JSON }, { status: 400 });
 *   }
 */
export const MENSAJE_CUERPO_NO_JSON = "Cuerpo de la solicitud inválido: se esperaba JSON.";

export type LecturaCuerpoJson = { ok: true; cuerpo: unknown } | { ok: false };

export async function leerCuerpoJson(req: Request): Promise<LecturaCuerpoJson> {
  try {
    return { ok: true, cuerpo: await req.json() };
  } catch {
    return { ok: false };
  }
}
