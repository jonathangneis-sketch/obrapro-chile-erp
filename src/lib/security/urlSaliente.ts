/**
 * OBRAPRO CHILE — Validación de URLs salientes (anti-SSRF).
 *
 * ── Por qué existe (SEC-03, oct-2026) ─────────────────────────────────────────
 *
 * `POST /api/integraciones/erp-webhook` hace `fetch(webhookUrl)` donde
 * `webhookUrl` lo configura el tenant. Sin validación, un usuario con acceso a
 * la integración puede hacer que el servidor solicite:
 *
 *   · `http://169.254.169.254/latest/meta-data/` → credenciales de la instancia
 *     en Vercel/GCP (la IAM es Metadata-Flasher el endpoint estándar).
 *   · `http://127.0.0.1:8080` → el emulador de Firestore u otro servicio local.
 *   · `http://10.x / 192.168.x / 172.16-31.x` → la red interna de la empresa.
 *   · `file://` y otros esquemas no-HTTP → navegación de archivos local.
 *
 * El resultado se le devuelve al atacante en el cuerpo de la respuesta, así que
 * no es ciego: es lectura de red interna desde tu propio servidor.
 *
 * ── Criterio ──────────────────────────────────────────────────────────────────
 *
 * Se permite **HTTP(S) a IP pública**, y se bloquea lo demás. Es deliberado
 * restrictivo: un webhook de integración a un ERP tiene toda la probabilidad de
 * ser una URL pública con HTTPS, así que permitir solo eso no cuesta casos
 * legítimos y cierra la puerta a las redes internas.
 *
 * El chequeo es en **dos fases** porque un solo lookup DNS es evadible: el
 * atacante devuelve una IP pública en la primera consulta y una privada en la
 * segunda (DNS rebinding). Por eso se resuelve y se comparan TODAS las IP
 * devueltas, y se re-resuelve en cada petición en vez de cachear el resultado.
 */

/** Rangos que nunca deben ser alcanzables desde un webhook de tenant. */
const REDES_BLOQUEADAS: Array<{ red: string; base: number; bits: number }> = [
  { red: "0.0.0.0/8", base: 0x00000000, bits: 8 },
  { red: "10.0.0.0/8", base: 0x0a000000, bits: 8 },
  { red: "100.64.0.0/10", base: 0x64400000, bits: 10 },
  { red: "127.0.0.0/8", base: 0x7f000000, bits: 8 },
  { red: "169.254.0.0/16", base: 0xa9fe0000, bits: 16 },
  { red: "172.16.0.0/12", base: 0xac100000, bits: 12 },
  { red: "192.0.0.0/24", base: 0xc0000000, bits: 24 },
  { red: "192.168.0.0/16", base: 0xc0a80000, bits: 16 },
  { red: "198.18.0.0/15", base: 0xc6120000, bits: 15 },
  { red: "224.0.0.0/4", base: 0xe0000000, bits: 4 },
  { red: "240.0.0.0/4", base: 0xf0000000, bits: 4 },
];

/** Convierte "a.b.c.d" en entero de 32 bits sin signo. `null` si no es IPv4. */
function ipv4ANumero(ip: string): number | null {
  const partes = ip.split(".");
  if (partes.length !== 4) return null;
  let acc = 0;
  for (const p of partes) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    acc = (acc << 8) | n;
  }
  return acc >>> 0;
}

/** Máscara de red para los primeros `bits` bits. */
function mascaraDe(bits: number): number {
  return bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
}

function ipEnRedBloqueada(ip: string): boolean {
  const num = ipv4ANumero(ip);
  if (num === null) return false; // no es IPv4: se valida aparte (IPv6/localhost)
  return REDES_BLOQUEADAS.some(
    ({ base, bits }) =>
      (num & mascaraDe(bits)) >>> 0 === (base & mascaraDe(bits)) >>> 0,
  );
}

/** Nombres que resolviendo a sí mismo siempre apuntan a la red local. */
const HOSTS_BLOQUEADOS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function ipv6Bloqueada(ip: string): boolean {
  const norm = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (norm === "::1" || norm === "::") return true;
  // Loopback mapeado y link-local fe80::/10
  if (
    norm.startsWith("fe80:") ||
    norm.startsWith("fc") ||
    norm.startsWith("fd")
  )
    return true;
  // IPv4 mapeada en IPv6 (::ffff:127.0.0.1)
  const mapeada = norm.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapeada) return ipEnRedBloqueada(mapeada[1]);
  return false;
}

export type ResultadoUrlSaliente =
  { ok: true; url: URL; ips: string[] } | { ok: false; motivo: string };

/**
 * Valida que una URL sea apta para una petición saliente initiation por el
 * servidor, resolviendo DNS para descartar destinos internos.
 *
 * `resolver` es inyectable para poder testear sin tocar DNS real.
 */
export async function validarUrlSaliente(
  cruda: unknown,
  opts: { resolver?: (hostname: string) => Promise<string[]> } = {},
): Promise<ResultadoUrlSaliente> {
  if (typeof cruda !== "string" || cruda.length === 0) {
    return { ok: false, motivo: "La URL no es válida." };
  }

  let url: URL;
  try {
    url = new URL(cruda);
  } catch {
    return { ok: false, motivo: "La URL no es válida." };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, motivo: "Solo se permiten URLs http:// o https://." };
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (HOSTS_BLOQUEADOS.has(hostname)) {
    return { ok: false, motivo: "El destino apunta a la red interna." };
  }

  // IP literal: no hay DNS que resolver, se valida directo.
  if (ipv4ANumero(hostname) !== null || hostname.includes(":")) {
    if (ipEnRedBloqueada(hostname) || ipv6Bloqueada(hostname)) {
      return { ok: false, motivo: "El destino apunta a la red interna." };
    }
    return { ok: true, url, ips: [hostname] };
  }

  const resolver =
    opts.resolver ??
    (async (host: string) => {
      const { lookup } = await import("dns/promises");
      const res = await lookup(host, { all: true, verbatim: true });
      return res.map((r) => r.address);
    });

  let ips: string[];
  try {
    ips = await resolver(hostname);
  } catch {
    return { ok: false, motivo: "No se pudo resolver el dominio." };
  }

  if (ips.length === 0) {
    return { ok: false, motivo: "El dominio no resolvió a ninguna dirección." };
  }

  // Se comprueban TODAS las IP devueltas: si una sola es interna, el host es
  // rechazable (un atacante no gana por devolver "la buena" primero).
  for (const ip of ips) {
    if (ipEnRedBloqueada(ip) || ipv6Bloqueada(ip)) {
      return { ok: false, motivo: "El destino apunta a la red interna." };
    }
  }

  return { ok: true, url, ips };
}
