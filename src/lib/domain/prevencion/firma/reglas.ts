/**
 * Reglas puras de los registros con firma: validación, trazo, faltantes y el
 * texto canónico del que sale la huella SHA-256. Sin I/O ni reloj propio.
 */
import { esRutValido, formatearRut, limpiarRut } from "@/lib/rut";
import {
  TIPOS_SESION,
  type ItemEpp,
  type PersonaEsperada,
  type RegistroFirma,
  type SesionFirma,
  type TareaOrigen,
  type TipoSesionFirma,
} from "./tipos";

/** Error con un texto escrito para la persona; `status` es el código HTTP. */
export class ErrorFirma extends Error {
  constructor(
    mensaje: string,
    readonly status = 422,
  ) {
    super(mensaje);
  }
}

export const MAX_ESPERADOS = 300;
export const MAX_CONTENIDO = 12_000;
/** La función de Vercel recibe hasta 4,5 MB por solicitud. */
export const MAX_DOCUMENTO_BYTES = 4 * 1024 * 1024;
export const HORAS_VIGENCIA: readonly number[] = [1, 4, 12, 24, 72];
export const HORAS_VIGENCIA_DEFECTO = 12;

/** Personas fuera de la lista por registro: un QR filtrado no puede llenarlo sin fin. */
export const MAX_EXTRAS = 100;

const EQUIVALENTES: Record<string, string> = {
  "→": "->", "←": "<-", "⇒": "=>", "≤": "<=", "≥": ">=", "≠": "distinto de", "−": "-", "✓": "•", "✔": "•", "✅": "•", "☑": "•",
  "▪": "•", "●": "•", "◦": "•", "‣": "•", "ł": "l", "Ł": "L", "\u00a0": " ", "\u2011": "-",
};

/**
 * Deja solo lo que la fuente del PDF sabe dibujar (latín occidental). Se aplica al
 * ENTRAR el texto: lo que la persona lee en su teléfono es, letra por letra, lo
 * que después queda impreso. Un emoji se quita; no se imprime en blanco.
 */
export function textoImprimible(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  let salida = "";
  for (const c of v.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ")) {
    const x = EQUIVALENTES[c] ?? c;
    if (/^[\n\x20-\x7e\u00a1-\u00ff•–—…‘’“”€<>=-]+$/.test(x)) salida += x;
    else {
      const sinTilde = x.normalize("NFD").replace(/\p{M}/gu, "");
      if (/^[A-Za-z]$/.test(sinTilde)) salida += sinTilde;
    }
  }
  return salida.trim().slice(0, max);
}
const texto = textoImprimible;

/** Nombre de persona: letras. Sin enlaces ni avisos: sale en correos y documentos. */
export function leerNombrePersona(v: unknown): string {
  const n = textoImprimible(v, 120).replace(/\s+/g, " ");
  if (n.length < 3) throw new ErrorFirma("Escribe el nombre completo.");
  if (!/^[\p{L}][\p{L} .'’-]*$/u.test(n)) throw new ErrorFirma("El nombre solo puede llevar letras.");
  return n;
}

export function leerNombreEmpresa(v: unknown): string | null {
  const n = textoImprimible(v, 120).replace(/\s+/g, " ");
  if (/:\/\/|www\.|@/i.test(n)) throw new ErrorFirma("Escribe solo el nombre de la empresa.");
  return n || null;
}

const fechaReal = (v: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

export interface EntradaSesion {
  proyectoId: string;
  tipo: TipoSesionFirma;
  titulo: string;
  contenido: string;
  relator: string;
  lugar: string;
  duracionMin: number;
  fecha: string;
  horasVigencia: number;
  tarea: TareaOrigen | null;
  trabajadorIds: string[];
  externos: { rut: string; nombre: string; empresa: string }[];
  epp: { bodegaItemId: string; cantidadPorPersona: number }[];
}

/** Valida lo que llegó del navegador. Lanza `ErrorFirma` con el primer problema. */
export function leerEntradaSesion(cuerpo: unknown, hoy: string, conDocumento: boolean): EntradaSesion {
  if (!cuerpo || typeof cuerpo !== "object") throw new ErrorFirma("Solicitud no válida.", 400);
  const b = cuerpo as Record<string, unknown>;
  const proyectoId = texto(b.proyectoId, 128);
  if (!proyectoId || proyectoId.includes("/")) throw new ErrorFirma("Falta la obra.", 400);
  const tipo = TIPOS_SESION.find((t) => t === b.tipo);
  if (!tipo) throw new ErrorFirma("Elige el tipo de registro.");
  const titulo = texto(b.titulo, 200);
  if (!titulo) throw new ErrorFirma("Escribe el tema.");
  if (typeof b.contenido === "string" && b.contenido.length > MAX_CONTENIDO)
    throw new ErrorFirma("El contenido es demasiado largo. Súbelo como PDF.");
  const contenido = texto(b.contenido, MAX_CONTENIDO);
  if (!contenido && !conDocumento)
    throw new ErrorFirma("Escribe el contenido o sube un PDF: la persona tiene que poder leer lo que firma.");
  const relator = texto(b.relator, 120);
  if (!relator) throw new ErrorFirma("Indica quién dicta o entrega.");
  const fecha = texto(b.fecha, 10);
  if (!fechaReal(fecha)) throw new ErrorFirma("La fecha no es válida.");
  if (fecha > hoy) throw new ErrorFirma("La fecha no puede ser futura: se firma lo que ya se hizo.");
  const duracionMin = Number(b.duracionMin ?? 0);
  if (!Number.isInteger(duracionMin) || duracionMin < 0 || duracionMin > 1440)
    throw new ErrorFirma("La duración va en minutos, entre 0 y 1.440.");
  const horasVigencia = Number(b.horasVigencia ?? HORAS_VIGENCIA_DEFECTO);
  if (!HORAS_VIGENCIA.includes(horasVigencia)) throw new ErrorFirma("Elige cuánto dura el QR.");

  const t = b.tarea as Record<string, unknown> | null | undefined;
  const tarea = t && typeof t === "object" && texto(t.id, 128) ? { id: texto(t.id, 128), nombre: texto(t.nombre, 200) } : null;

  const trabajadorIds = [
    ...new Set((Array.isArray(b.trabajadorIds) ? b.trabajadorIds : []).map((x) => texto(x, 128)).filter((x) => x && !x.includes("/"))),
  ];
  const externos = (Array.isArray(b.externos) ? b.externos : []).map((e: unknown) => {
    const x = (e ?? {}) as Record<string, unknown>;
    const nombre = leerNombrePersona(x.nombre);
    const rut = texto(x.rut, 20);
    if (!esRutValido(rut)) throw new ErrorFirma(`El RUT de ${nombre} no es válido.`);
    return { rut: limpiarRut(rut), nombre, empresa: leerNombreEmpresa(x.empresa) ?? "" };
  });
  if (trabajadorIds.length + externos.length > MAX_ESPERADOS)
    throw new ErrorFirma(`Un registro admite hasta ${MAX_ESPERADOS} personas. Divídelo en dos.`);

  const epp = (Array.isArray(b.epp) ? b.epp : []).map((e: unknown) => {
    const x = (e ?? {}) as Record<string, unknown>;
    const bodegaItemId = texto(x.bodegaItemId, 128);
    const cantidadPorPersona = Number(x.cantidadPorPersona);
    if (!bodegaItemId || bodegaItemId.includes("/")) throw new ErrorFirma("Elige el elemento de Bodega.");
    if (!Number.isFinite(cantidadPorPersona) || cantidadPorPersona <= 0 || cantidadPorPersona > 100)
      throw new ErrorFirma("La cantidad por persona debe ser mayor que 0.");
    return { bodegaItemId, cantidadPorPersona };
  });
  if (new Set(epp.map((e) => e.bodegaItemId)).size !== epp.length)
    throw new ErrorFirma("Un elemento de Bodega está repetido.");
  if (epp.length > 20) throw new ErrorFirma("Máximo 20 elementos por entrega.");
  if (epp.length > 0 && tipo !== "entrega_epp") throw new ErrorFirma("Solo una entrega de EPP descuenta de Bodega.");

  return {
    proyectoId, tipo, titulo, contenido, relator, lugar: texto(b.lugar, 160), duracionMin, fecha,
    horasVigencia, tarea, trabajadorIds, externos, epp,
  };
}

// ── Consentimiento ───────────────────────────────────────────────────────────

/**
 * Texto que la persona acepta antes de firmar. Cada cambio de redacción sube la
 * versión: la firma guarda cuál aceptó.
 */
export const VERSION_CONSENTIMIENTO = "2026-12-30";

export function textoConsentimiento(tipo: TipoSesionFirma): string {
  const hecho: Record<TipoSesionFirma, string> = {
    charla: "participé en esta charla",
    capacitacion: "participé en esta capacitación",
    irl: "recibí esta información sobre los riesgos de mi trabajo",
    entrega_epp: "recibí los elementos de protección que se indican",
    reglamento: "recibí el reglamento interno",
    acta_comite: "participé en esta reunión",
  };
  return `Acepto firmar electrónicamente este registro. Declaro que ${hecho[tipo]} y que leí su contenido o me lo explicaron.`;
}

// ── Trazo ────────────────────────────────────────────────────────────────────

/** El recuadro de firma mide 1000 × 400 unidades, sin importar el teléfono. */
export const ANCHO_TRAZO = 1000;
export const ALTO_TRAZO = 400;
const MAX_LINEAS = 60;
/** Con 400 firmas al máximo, el PDF sigue bajo lo que Vercel puede entregar. */
const MAX_PUNTOS = 2000;

export type Trazo = [number, number][][];

/** Valida y normaliza el trazo. Un punto o una rayita no cuentan como firma. */
export function leerTrazo(v: unknown): Trazo {
  const mal = new ErrorFirma("No pudimos leer tu firma. Bórrala y firma de nuevo.");
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_LINEAS) throw mal;
  let puntos = 0;
  let largo = 0;
  const lineas = v.map((linea: unknown) => {
    if (!Array.isArray(linea)) throw mal;
    puntos += linea.length;
    if (puntos > MAX_PUNTOS) throw mal;
    const limpia = linea.map((p: unknown): [number, number] => {
      if (!Array.isArray(p) || p.length !== 2) throw mal;
      const [x, y] = p as unknown[];
      if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) throw mal;
      return [
        Math.round(Math.min(ANCHO_TRAZO, Math.max(0, x))),
        Math.round(Math.min(ALTO_TRAZO, Math.max(0, y))),
      ];
    });
    for (let i = 1; i < limpia.length; i++)
      largo += Math.hypot(limpia[i][0] - limpia[i - 1][0], limpia[i][1] - limpia[i - 1][1]);
    return limpia;
  });
  if (largo < 150) throw new ErrorFirma("La firma es muy corta. Fírmala completa en el recuadro.");
  return lineas.filter((l) => l.length > 0);
}

export const trazoARutaSvg = (t: Trazo): string =>
  t.map((l) => (l.length === 1 ? `M${l[0][0]} ${l[0][1]}l1 0` : l.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(""))).join("");

// ── Estado de la sesión ──────────────────────────────────────────────────────

/** Motivo por el que ya no se puede firmar, o `null` si se puede. */
export function motivoNoRecibeFirmas(s: Pick<SesionFirma, "estado" | "venceEn">, ahora: Date): ErrorFirma | null {
  if (s.estado === "anulada") return new ErrorFirma("Este registro fue anulado. Pide el código nuevo.", 410);
  if (s.estado !== "abierta") return new ErrorFirma("Este registro ya se cerró y no recibe más firmas.", 410);
  if (ahora.getTime() >= Date.parse(s.venceEn))
    return new ErrorFirma("Este código QR venció. Pide a quien dicta la actividad que muestre uno nuevo.", 410);
  return null;
}

/** Quienes se esperaban y no firmaron ni se negaron. */
export function calcularFaltantes(
  esperados: readonly PersonaEsperada[],
  registros: readonly Pick<RegistroFirma, "rut">[],
): PersonaEsperada[] {
  const hechos = new Set(registros.map((r) => limpiarRut(r.rut)));
  return esperados.filter((e) => !hechos.has(limpiarRut(e.rut)));
}

/** «12.345.678-5» → «••.•••.678-5»: identifica a quien ya lo conoce, no lo publica. */
export function enmascararRut(rut: string): string {
  const f = formatearRut(rut);
  const visible = f.slice(-5);
  return f.slice(0, -5).replace(/\d/g, "•") + visible;
}

// ── Huella ───────────────────────────────────────────────────────────────────

/** JSON con las claves ordenadas: el mismo registro produce siempre el mismo texto. */
export function jsonCanonico(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jsonCanonico).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${jsonCanonico(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/**
 * Todo lo que el registro afirma, en texto canónico. Si cambia una letra del
 * contenido, una hora o un trazo en la base, la huella deja de coincidir. Queda
 * fuera solo el estado del envío de copias, que cambia después del cierre.
 */
export function textoSellado(
  s: SesionFirma,
  registros: readonly RegistroFirma[],
  cierre: {
    en: string; por: string; porNombre: string; motivoFaltantes: string | null; faltantes: readonly PersonaEsperada[];
    empresa: { nombre: string; rut: string }; consentimiento: string;
    totalFirmas: number; totalNegativas: number; totalDesconocidas: number;
  },
): string {
  return jsonCanonico({
    version: 1,
    id: s.id,
    organizationId: s.organizationId,
    proyectoId: s.proyectoId,
    proyectoNombre: s.proyectoNombre,
    tipo: s.tipo,
    titulo: s.titulo,
    contenido: s.contenido,
    relator: s.relator,
    lugar: s.lugar,
    duracionMin: s.duracionMin,
    fecha: s.fecha,
    tarea: s.tarea,
    documento: s.documento ? { nombre: s.documento.nombre, sha256: s.documento.sha256 } : null,
    epp: s.epp.map((e: ItemEpp) => ({ ...e })),
    esperados: s.esperados,
    creadoEn: s.creadoEn,
    creadoPor: s.creadoPor,
    creadoPorNombre: s.creadoPorNombre,
    registros: [...registros]
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((r) => ({
        id: r.id, clase: r.clase, rut: r.rut, nombre: r.nombre, empresa: r.empresa, trabajadorId: r.trabajadorId,
        fueraDeCuadrilla: r.fueraDeCuadrilla, en: r.en, trazo: r.trazo, consentimiento: r.consentimiento,
        motivo: r.motivo, testigo: r.testigo, registradaPor: r.registradaPor, ip: r.ip, dispositivo: r.dispositivo,
      })),
    cierre: {
      en: cierre.en,
      por: cierre.por,
      porNombre: cierre.porNombre,
      motivoFaltantes: cierre.motivoFaltantes,
      faltantes: cierre.faltantes,
      empresa: cierre.empresa,
      consentimiento: cierre.consentimiento,
      totalFirmas: cierre.totalFirmas,
      totalNegativas: cierre.totalNegativas,
      totalDesconocidas: cierre.totalDesconocidas,
    },
  });
}
