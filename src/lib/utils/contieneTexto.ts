/**
 * ¿Contiene `valor` el texto buscado? Sin distinguir mayúsculas.
 *
 * `valor` viene de Firestore: el tipo dice `string`, pero un registro antiguo o
 * importado puede no traerlo. Con `x.campo.toLowerCase()` un solo registro
 * incompleto tumbaba la pantalla completa ("No pudimos cargar esta pantalla").
 */
export function contieneTexto(valor: unknown, busqueda: string): boolean {
  return String(valor ?? "")
    .toLowerCase()
    .includes(busqueda.toLowerCase());
}
