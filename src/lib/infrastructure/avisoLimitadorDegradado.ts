/**
 * Aviso de que el limitador de peticiones quedó degradado.
 *
 * Si Upstash falla (o no está configurado en producción) el limitador deja
 * pasar todo o limita solo por instancia: el sistema sigue funcionando, pero
 * sin la protección contra abuso. Antes eso quedaba solo en un `console.error`
 * que dura 1 hora en Vercel. Ahora se deja una alerta (gravedad "aviso", no
 * crítica) vía `avisarFalla`, que ya deduplica por origen y día.
 *
 * Nunca lanza ni espera: no puede frenar ni demorar la petición que se está
 * limitando. Además recuerda por instancia qué motivos ya avisó hoy, para no
 * ir a la base de datos en cada petición mientras dura la caída.
 */
const avisadosHoy = new Map<string, string>();

export function avisarLimitadorDegradado(
  motivo: "upstash_fallo" | "sin_upstash_en_produccion",
  detalle: string,
): void {
  const dia = new Date().toISOString().slice(0, 10);
  if (avisadosHoy.get(motivo) === dia) return;
  avisadosHoy.set(motivo, dia);

  // Import dinámico: evita acoplar esta capa a servicios/correo al cargarla.
  void import("@/lib/services/avisoFallos")
    .then(({ avisarFalla }) =>
      avisarFalla({
        origen: "rate-limiter",
        claveExtra: motivo,
        titulo:
          motivo === "upstash_fallo"
            ? "El limitador de peticiones (Upstash) no responde: se está usando un límite en memoria por instancia"
            : "El limitador de peticiones corre solo en memoria: no limita entre instancias",
        detalle: [
          detalle,
          "El sistema sigue funcionando con un límite menos preciso (por instancia). Revisa las variables UPSTASH_REDIS_REST_URL/TOKEN (o KV_REST_API_URL/TOKEN) y el estado de Upstash.",
        ],
        gravedad: "aviso",
      }),
    )
    .catch(() => undefined);
}

/** Solo para pruebas. */
export function reiniciarAvisosLimitador(): void {
  avisadosHoy.clear();
}
