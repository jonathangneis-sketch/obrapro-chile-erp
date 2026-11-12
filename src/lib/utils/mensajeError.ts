/**
 * Convierte un error técnico (Firebase, red) en un mensaje que una persona de
 * la empresa entienda. Nunca se muestra al usuario un texto como
 * «PERMISSION_DENIED: false for 'create' @ L713»: no le dice qué hacer y deja
 * ver detalles internos.
 */
export function mensajeErrorUsuario(
  err: unknown,
  porDefecto = "No se pudo completar la operación. Inténtalo de nuevo.",
): string {
  const codigo =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code: unknown }).code)
      : "";
  const texto = err instanceof Error ? err.message : "";

  if (
    codigo === "permission-denied" ||
    codigo === "firestore/permission-denied" ||
    /PERMISSION_DENIED|Missing or insufficient permissions/i.test(texto)
  ) {
    return "No tienes permiso para esta acción o tu plan no incluye este módulo. Si acabas de contratar un plan, recarga la página; si no, pídele acceso al administrador de tu empresa.";
  }
  if (codigo === "unavailable" || /network|Failed to fetch|offline/i.test(texto)) {
    return "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
  }
  if (
    codigo === "unauthenticated" ||
    /sesión expir|id-token|token.*(expir|inválid|invalid)/i.test(texto)
  ) {
    return "Tu sesión expiró. Vuelve a entrar.";
  }
  if (codigo === "already-exists") {
    return "Ese registro ya existe.";
  }
  // Bloqueos de cumplimiento legal («ComplianceError: <motivo>», lanzados por
  // edpService y RrhhComplianceService): el motivo está escrito para el usuario
  // y es justamente lo que necesita saber para destrabar el pago.
  const cumplimiento = /^ComplianceError:\s*([\s\S]+)$/.exec(texto);
  if (cumplimiento) return cumplimiento[1].trim();
  // Errores del SDK o internos (nombre de colección, argumentos, "CRITICAL:")
  // nunca llegan a la pantalla: se muestra el mensaje por defecto.
  const esTecnico =
    (err instanceof Error && err.name === "FirebaseError") ||
    /^(?:[a-z]+\/[a-z-]+|invalid-argument|failed-precondition|not-found|internal|unknown|aborted|cancelled|data-loss|deadline-exceeded|resource-exhausted|out-of-range|unimplemented)$/.test(codigo) ||
    /^[A-Z_]+:|@ L\d+|FirebaseError|Expected first argument|CollectionReference|DocumentReference|undefined is not|Cannot read propert|is not a function|CRITICAL|not a valid Firestore document|Firestore value|ignoreUndefinedProperties/i.test(texto);
  // Mensajes propios de ObraPro (en español, pensados para el usuario) se respetan.
  if (texto && !esTecnico) return texto;
  return porDefecto;
}
