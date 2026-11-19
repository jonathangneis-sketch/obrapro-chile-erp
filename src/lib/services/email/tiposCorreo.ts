/**
 * ObraPro Chile — Tipos compartidos del correo saliente.
 *
 * Archivo aparte (y sin imports) a propósito: lo usan el transporte, la
 * bitácora y la ruta de salud, y así ninguno de los tres tiene que importar a
 * otro solo para nombrar un estado.
 */

/**
 * Estado de un correo en la bitácora.
 *
 * Solo tres, porque solo tres se pueden saber hoy:
 *  - `pendiente`: se abrió el registro y el proveedor todavía no respondió
 *    (si queda así, la función murió en medio del envío).
 *  - `enviado`: Resend lo aceptó y devolvió un identificador.
 *  - `fallido`: no se envió, y `motivo` dice por qué.
 *
 * `entregado`, `rebotado` y `queja` NO están: eso solo lo sabe el webhook de
 * Resend, que aún no existe. Inventar esos estados sería afirmar algo que el
 * sistema no puede comprobar.
 */
export type EstadoRegistroCorreo = "pendiente" | "enviado" | "fallido";

/**
 * Por qué no salió un correo.
 *  - `sin_clave`: falta `RESEND_API_KEY` (o está en «PENDIENTE»).
 *  - `destinatario_invalido`: la dirección no tiene forma de correo; no se
 *    llamó al proveedor.
 *  - `remitente_de_prueba`: el remitente es el de pruebas de Resend
 *    (`onboarding@resend.dev`), que solo entrega al correo de la cuenta. A
 *    cualquier otro destinatario responde 403. Hace falta verificar un dominio
 *    propio.
 *  - `rechazado`: el proveedor lo rechazó por otra razón permanente (dominio
 *    sin verificar, dirección en lista de supresión, clave restringida).
 *  - `error_proveedor`: fallo transitorio que no se recuperó tras los
 *    reintentos (límite de tasa, 5xx, red cortada).
 *  - `credencial_invalida`: el servidor SMTP rechazó usuario o contraseña
 *    (con Gmail: contraseña de aplicación revocada o mal copiada).
 *
 * Una respuesta sin error y sin identificador NO es un fallo: cuenta como
 * enviada (queda `proveedorId: null` y un aviso en el log). Marcarla como
 * fallida llevaría al llamador a reintentar un correo que quizá sí salió, y
 * duplicar una liquidación es peor que perder su número de seguimiento.
 */
export type MotivoFalloCorreo =
  | "sin_clave"
  | "destinatario_invalido"
  | "remitente_de_prueba"
  | "rechazado"
  | "error_proveedor"
  | "credencial_invalida";
