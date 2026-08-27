/**
 * Resuelve el origen público de la aplicación para construir enlaces absolutos
 * (correos, códigos QR, páginas de verificación).
 *
 * Prioriza `NEXT_PUBLIC_APP_URL` sobre los headers de la petición a propósito:
 * `Host`/`Origin` los controla quien llama. Si un enlace de correo se armara
 * con el header entrante, bastaría una petición con `Host: sitio-falso.cl`
 * para que ObraPro enviara al trabajador un correo legítimo con un enlace al
 * sitio del atacante (host header injection / phishing asistido).
 *
 * El fallback a headers existe solo para desarrollo local y despliegues de
 * previsualización donde la variable no está definida.
 */
export function resolverAppOrigin(req: { headers: { get(name: string): string | null } }): string {
  const configurado = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configurado) return configurado.replace(/\/+$/, "");

  const origin = req.headers.get("origin");
  if (origin) return origin.replace(/\/+$/, "");

  const host = req.headers.get("host");
  if (host) {
    const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }

  return "";
}
