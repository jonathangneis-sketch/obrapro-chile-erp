export function mensajeErrorAuth(code: string | undefined | null): string {
  if (!code) {
    return "Error al iniciar sesión. Intenta nuevamente.";
  }

  switch (code) {
    case "auth/unauthorized-domain":
      return "Este dominio no está habilitado para ingresar con Google. Entra desde https://obrapro-chile.vercel.app o usa correo y contraseña.";
    case "auth/operation-not-allowed":
      return "El ingreso con Google no está habilitado.";
    case "auth/popup-blocked":
    case "auth/cancelled-popup-request":
    case "auth/web-storage-unsupported":
      return "No se pudo abrir la ventana de Google. Reintentando con redirección...";
    case "auth/network-request-failed":
      return "Sin conexión. Revisa tu red e intenta de nuevo.";
    case "auth/account-exists-with-different-credential":
      return "Ese correo ya tiene cuenta con contraseña. Escríbela abajo: vincularé Google automáticamente.";
    case "auth/popup-closed-by-user":
      return "";
    default:
      return "Error al iniciar sesión con Google. Intenta nuevamente.";
  }
}
