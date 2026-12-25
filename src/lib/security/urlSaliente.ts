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

/**
 * Convierte una IPv6 (con o sin corchetes, con `::`, con IPv4 incrustada al
 * final o con zona `%eth0`) en sus 8 grupos de 16 bits. `null` si no es una
 * IPv6 bien formada.
 *
 * Importa porque `new URL("http://[::ffff:127.0.0.1]/").hostname` la entrega
 * normalizada a la forma HEXADECIMAL (`[::ffff:7f00:1]`): una expresión que solo
 * reconozca la forma con puntos deja pasar el loopback y la metadata de la
 * instancia (SEC-06, auditoría 11-dic-2026).
 */
function ipv6AGrupos(ip: string): number[] | null {
  let norm = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const zona = norm.indexOf("%");
  if (zona >= 0) norm = norm.slice(0, zona);
  if (!norm.includes(":")) return null;

  // IPv4 incrustada al final (`::ffff:1.2.3.4`) → dos grupos hexadecimales.
  const v4 = norm.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = ipv4ANumero(v4[2]);
    if (n === null) return null;
    norm = `${v4[1]}${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }

  const dobles = norm.split("::");
  if (dobles.length > 2) return null;
  const aGrupos = (txt: string): number[] | null => {
    if (txt === "") return [];
    const out: number[] = [];
    for (const g of txt.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };
  const izq = aGrupos(dobles[0]);
  const der = dobles.length === 2 ? aGrupos(dobles[1]) : [];
  if (!izq || !der) return null;
  if (dobles.length === 1) return izq.length === 8 ? izq : null;
  const faltan = 8 - izq.length - der.length;
  if (faltan < 1) return null;
  return [...izq, ...Array<number>(faltan).fill(0), ...der];
}

/** IPv4 contenida en dos grupos IPv6 (`h6`, `h7`) → "a.b.c.d". */
function v4DeGrupos(h6: number, h7: number): string {
  return `${h6 >> 8}.${h6 & 0xff}.${h7 >> 8}.${h7 & 0xff}`;
}

function ipv6Bloqueada(ip: string): boolean {
  // Una IPv4 se juzga aparte (`ipEnRedBloqueada`).
  if (!ip.includes(":")) return false;
  const g = ipv6AGrupos(ip);
  // Una "IPv6" que no se puede interpretar se rechaza: ante la duda, no se sale.
  if (!g) return true;

  // :: (sin especificar) y ::1 (loopback)
  if (g.slice(0, 7).every((x) => x === 0) && (g[7] === 0 || g[7] === 1)) return true;
  // fc00::/7 (únicas locales), fe80::/10 (enlace local), fec0::/10 (sitio local, obsoleta)
  if ((g[0] & 0xfe00) === 0xfc00) return true;
  if ((g[0] & 0xffc0) === 0xfe80) return true;
  if ((g[0] & 0xffc0) === 0xfec0) return true;
  // ff00::/8 multidifusión
  if ((g[0] & 0xff00) === 0xff00) return true;
  // 100::/64 (descarte), 2001:db8::/32 (documentación), 2001::/32 (Teredo)
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
  if (g[0] === 0x2001 && (g[1] === 0x0db8 || g[1] === 0)) return true;
  // 64:ff9b::/32 (NAT64 y su rango local): puentea a IPv4 arbitraria
  if (g[0] === 0x0064 && g[1] === 0xff9b) return true;

  // IPv4 mapeada (::ffff:a.b.c.d), compatible (::a.b.c.d) → se juzga la IPv4.
  const prefijoCero = g.slice(0, 5).every((x) => x === 0);
  if (prefijoCero && (g[5] === 0xffff || g[5] === 0)) {
    return ipEnRedBloqueada(v4DeGrupos(g[6], g[7]));
  }
  // 6to4 (2002:a.b:c.d::/48) lleva la IPv4 en los grupos 1 y 2.
  if (g[0] === 0x2002) return ipEnRedBloqueada(v4DeGrupos(g[1], g[2]));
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
