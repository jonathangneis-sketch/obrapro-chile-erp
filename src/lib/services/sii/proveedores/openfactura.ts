/**
 * OBRAPRO CHILE — Adaptador OpenFactura (Haulmer). SERVER-ONLY.
 *
 * ── Qué está VERIFICADO contra la documentación oficial pública ─────────────
 *  (https://www.openfactura.cl/factura-electronica/api/ y
 *   https://docsapi-openfactura.haulmer.com/, consultadas oct-2026)
 *  - Base URLs: sandbox `https://dev-api.haulmer.com`, producción `https://api.haulmer.com`.
 *  - Autenticación: header `apikey` en TODAS las peticiones; sin key válida →
 *    401 `{ statusCode, message }`.
 *  - Emisión: `POST /v2/dte/document` con header `Idempotency-Key` y cuerpo
 *    `{ response: [...], dte: { Encabezado: { IdDoc, Emisor, Receptor, Totales }, Detalle: [...] } }`.
 *    `Folio: 0` en IdDoc → el proveedor asigna el folio.
 *  - Límites: 3 peticiones/segundo y 100/minuto → HTTP 429 con
 *    `{ statusCode: 429, message: "Rate limit is exceeded. Try again in X seconds." }`.
 *
 * ── Qué NO se pudo verificar (queda configurable y documentado) ─────────────
 *  - Forma exacta de la respuesta de emisión (se leen `TOKEN`, `FOLIO`, `PDF`,
 *    `XML`, `RESOLUCION` de forma tolerante a mayúsculas/minúsculas).
 *  - Ruta y valores de la consulta de documento emitido
 *    (`/v2/dte/document/{rut}/{tipo}/{folio}/{valor}` según el SDK generado
 *    desde su Swagger; los valores `status` y `pdf` salen de un SDK de
 *    terceros). Ver `RUTAS_POR_DEFECTO`.
 *  - Ruta de verificación de credencial (`/v2/dte/organization`).
 *  - Estructura del nodo `Referencia` (se usa el esquema SII estándar).
 *  - Cuerpo de los errores de validación 4xx (códigos OF-xx). Se lee el
 *    mensaje de forma genérica.
 *  - Que el proveedor RESPETE `Idempotency-Key` (el header está documentado;
 *    el comportamiento ante repetidos hay que probarlo en sandbox).
 *
 * ── Política de reintentos ──────────────────────────────────────────────────
 *  - Emisión: se reintenta SOLO ante 429 (el proveedor rechazó antes de
 *    procesar). Ante timeout/red/5xx NO se reintenta sola: se informa
 *    `resultadoIncierto` para que el orquestador reintente con la MISMA clave.
 *  - Lecturas (estado, PDF, prueba): también ante 5xx/red/timeout, porque son
 *    idempotentes.
 *
 * ── Secretos ────────────────────────────────────────────────────────────────
 *  La API key vive solo en este objeto. No se imprime, no entra en mensajes de
 *  error ni en `ProveedorDTEError`; el texto que viene del proveedor se limpia
 *  de ella antes de usarlo.
 */

import { ProveedorDTEError } from "./errores";
import { formatearRutSII } from "./mapeo";
import type {
  AmbienteDTE,
  DocumentoDTE,
  EstadoDTE,
  PdfDTE,
  ProveedorDTE,
  ReferenciaEmitido,
  ResultadoConexion,
  ResultadoEmision,
  ResultadoEstado,
} from "./tipos";

export const URL_BASE_OPENFACTURA: Record<AmbienteDTE, string> = {
  sandbox: "https://dev-api.haulmer.com",
  produccion: "https://api.haulmer.com",
};

/** Rutas NO verificadas en la doc pública: ajustables sin tocar el resto del código. */
export const RUTAS_POR_DEFECTO = {
  emision: "/v2/dte/document", // verificada
  consulta: "/v2/dte/document/{rut}/{tipo}/{folio}/{valor}", // SIN verificar
  valorEstado: "status", // SIN verificar
  valorPdf: "pdf", // SIN verificar
  organizacion: "/v2/dte/organization", // SIN verificar (solo "Probar conexión")
} as const;

export interface OpcionesOpenFactura {
  apiKey: string;
  ambiente: AmbienteDTE;
  /** Solo para pruebas / proxy propio. Por defecto, la URL oficial del ambiente. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutEmisionMs?: number;
  timeoutLecturaMs?: number;
  /** Reintentos máximos ante 429 (y ante fallos transitorios en lecturas). */
  maxReintentos?: number;
  sleep?: (ms: number) => Promise<void>;
  rutas?: Partial<typeof RUTAS_POR_DEFECTO>;
  /** Campos pedidos al proveedor en la emisión. */
  camposRespuesta?: string[];
}

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ── Utilidades puras (exportadas para tests) ────────────────────────────────

type Json = Record<string, unknown>;

function esObjeto(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Lee la primera clave presente, sin distinguir mayúsculas. */
function leer(obj: Json, ...claves: string[]): unknown {
  for (const c of claves) {
    const k = Object.keys(obj).find((x) => x.toLowerCase() === c.toLowerCase());
    if (k !== undefined && obj[k] !== null && obj[k] !== undefined) return obj[k];
  }
  return undefined;
}

/**
 * Normaliza el estado que informa el proveedor/SII. Lo desconocido queda
 * "pendiente": NUNCA se marca "aceptado" por suposición.
 */
export function mapearEstadoProveedor(crudo: string | undefined): EstadoDTE {
  const s = (crudo ?? "").trim().toLowerCase();
  if (!s) return "pendiente";
  if (/(rechaz|reject|^rch$|^rsc$|^rfr$|^rcr$|^rpt$)/.test(s)) return "rechazado";
  if (/(acept|aprob|accept|^dok$|^ok$|reparo|^rpr$)/.test(s)) return "aceptado";
  return "pendiente";
}

/** Quita la API key y caracteres de control de un texto que viene del proveedor. */
export function limpiarTextoProveedor(texto: string, apiKey: string, max = 300): string {
  let t = texto;
  if (apiKey) t = t.split(apiKey).join("***");
  return t
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Construye el cuerpo JSON de `POST /v2/dte/document` desde un documento neutro. */
export function construirPayloadEmision(
  doc: DocumentoDTE,
  camposRespuesta: string[] = ["PDF", "XML", "FOLIO", "TOKEN", "RESOLUCION"],
): Json {
  const esFactura = doc.tipo === 33 || doc.tipo === 34;
  const afecta = doc.totales.exento === 0 && doc.totales.neto > 0;

  const IdDoc: Json = {
    TipoDTE: doc.tipo,
    Folio: 0, // 0 → el proveedor asigna el folio de su CAF
    FchEmis: doc.fecha,
    ...(doc.formaPago ? { FmaPago: doc.formaPago } : {}),
    ...(doc.fechaVencimiento ? { FchVenc: doc.fechaVencimiento } : {}),
    ...(esFactura ? { TpoTranCompra: 1, TpoTranVenta: 1 } : {}),
  };

  const e = doc.emisor;
  const Emisor: Json = {
    RUTEmisor: formatearRutSII(e.rut),
    RznSoc: e.razonSocial,
    GiroEmis: e.giro,
    Acteco: e.codigoActividad,
    DirOrigen: e.direccion,
    CmnaOrigen: e.comuna,
    ...(e.ciudad ? { CiudadOrigen: e.ciudad } : {}),
    ...(e.codigoSucursalSII ? { CdgSIISucur: e.codigoSucursalSII } : {}),
    ...(e.telefono ? { Telefono: e.telefono } : {}),
    ...(e.email ? { CorreoEmisor: e.email } : {}),
  };

  const r = doc.receptor;
  const Receptor: Json = {
    RUTRecep: formatearRutSII(r.rut),
    RznSocRecep: r.razonSocial,
    GiroRecep: r.giro,
    DirRecep: r.direccion,
    CmnaRecep: r.comuna,
    ...(r.ciudad ? { CiudadRecep: r.ciudad } : {}),
    ...(r.email ? { CorreoRecep: r.email } : {}),
  };

  const t = doc.totales;
  const Totales: Json = afecta
    ? { MntNeto: t.neto, TasaIVA: String(t.tasaIva), IVA: t.iva, MntTotal: t.total }
    : { MntExe: t.exento, MntTotal: t.total };

  const Detalle = doc.lineas.map((l, i) => ({
    NroLinDet: i + 1,
    ...(l.exenta ? { IndExe: 1 } : {}),
    NmbItem: l.nombre,
    ...(l.descripcion ? { DscItem: l.descripcion } : {}),
    QtyItem: l.cantidad,
    ...(l.unidad ? { UnmdItem: l.unidad } : {}),
    PrcItem: l.precioUnitario,
    MontoItem: Math.round(l.cantidad * l.precioUnitario),
  }));

  const dte: Json = { Encabezado: { IdDoc, Emisor, Receptor, Totales }, Detalle };
  if (doc.referencia) {
    dte.Referencia = [
      {
        NroLinRef: 1,
        TpoDocRef: String(doc.referencia.tipoDocumento),
        FolioRef: String(doc.referencia.folio),
        FchRef: doc.referencia.fecha,
        CodRef: doc.referencia.codigo,
        RazonRef: doc.referencia.razon,
      },
    ];
  }
  return { response: camposRespuesta, dte };
}

// ── Adaptador ───────────────────────────────────────────────────────────────

interface OpcionesLlamada {
  metodo: "GET" | "POST";
  ruta: string;
  cuerpo?: unknown;
  idempotencyKey?: string;
  timeoutMs: number;
  /** Lecturas: se reintenta también ante 5xx/red/timeout. */
  esLectura: boolean;
}

interface RespuestaHttp {
  status: number;
  json: unknown;
  texto: string;
  headers: Headers;
}

export class OpenFacturaProveedor implements ProveedorDTE {
  readonly id = "openfactura" as const;
  readonly ambiente: AmbienteDTE;

  // `#` (privado de verdad): ni JSON.stringify ni console.log del objeto la exponen.
  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #fetch: typeof fetch;
  readonly #timeoutEmisionMs: number;
  readonly #timeoutLecturaMs: number;
  readonly #maxReintentos: number;
  readonly #sleep: (ms: number) => Promise<void>;
  readonly #rutas: typeof RUTAS_POR_DEFECTO;
  readonly #campos: string[];

  constructor(opts: OpcionesOpenFactura) {
    if (!opts.apiKey || !opts.apiKey.trim()) {
      throw new ProveedorDTEError("CONFIGURACION", "Falta la API key del proveedor de facturación.");
    }
    this.ambiente = opts.ambiente;
    this.#apiKey = opts.apiKey.trim();
    this.#baseUrl = (opts.baseUrl ?? URL_BASE_OPENFACTURA[opts.ambiente]).replace(/\/+$/, "");
    this.#fetch = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.#timeoutEmisionMs = opts.timeoutEmisionMs ?? 45_000;
    this.#timeoutLecturaMs = opts.timeoutLecturaMs ?? 15_000;
    this.#maxReintentos = opts.maxReintentos ?? 2;
    this.#sleep = opts.sleep ?? dormir;
    this.#rutas = { ...RUTAS_POR_DEFECTO, ...(opts.rutas ?? {}) };
    this.#campos = opts.camposRespuesta ?? ["PDF", "XML", "FOLIO", "TOKEN", "RESOLUCION"];
  }

  // Evita que un `console.log(proveedor)` o un `JSON.stringify` filtre algo.
  toJSON() {
    return { id: this.id, ambiente: this.ambiente };
  }

  // ── Emisión ───────────────────────────────────────────────────────────────

  async emitir(documento: DocumentoDTE): Promise<ResultadoEmision> {
    const res = await this.#llamar({
      metodo: "POST",
      ruta: this.#rutas.emision,
      cuerpo: construirPayloadEmision(documento, this.#campos),
      idempotencyKey: documento.claveIdempotencia,
      timeoutMs: this.#timeoutEmisionMs,
      esLectura: false,
    });

    if (!esObjeto(res.json)) {
      // 2xx pero ilegible: el documento PUEDE existir en el proveedor.
      throw new ProveedorDTEError(
        "RESPUESTA_INVALIDA",
        "El proveedor respondió pero ObraPro no pudo leer la respuesta. El documento podría haberse emitido: no lo emitas de nuevo, reintenta (misma clave) o revisa en tu proveedor.",
        { status: res.status, resultadoIncierto: true, reintentable: true },
      );
    }
    const j = res.json;
    const folioCrudo = leer(j, "FOLIO", "folio");
    const folio = typeof folioCrudo === "string" ? Number(folioCrudo) : (folioCrudo as number | undefined);
    if (typeof folio !== "number" || !Number.isInteger(folio) || folio < 1) {
      throw new ProveedorDTEError(
        "RESPUESTA_INVALIDA",
        "El proveedor no devolvió un folio válido. El documento podría haberse emitido: no lo emitas de nuevo, reintenta (misma clave) o revisa en tu proveedor.",
        { status: res.status, resultadoIncierto: true, reintentable: true },
      );
    }
    const token = leer(j, "TOKEN", "token");
    const pdf = leer(j, "PDF", "pdf");
    const xml = leer(j, "XML", "xml");
    const warn = leer(j, "WARNING", "warning", "warnings");
    const advertencias = (Array.isArray(warn) ? warn : warn ? [warn] : [])
      .map((w) => limpiarTextoProveedor(typeof w === "string" ? w : JSON.stringify(w), this.#apiKey, 200))
      .filter(Boolean);

    return {
      folio,
      tipo: documento.tipo,
      // El proveedor genera, timbra y envía al SII; la respuesta final del SII llega después.
      estado: "pendiente",
      ...(typeof token === "string" && token ? { trackId: token } : {}),
      ...(typeof pdf === "string" && pdf ? { pdfBase64: pdf } : {}),
      ...(typeof xml === "string" && xml ? { xmlBase64: xml } : {}),
      advertencias,
    };
  }

  // ── Consultas (lecturas idempotentes) ─────────────────────────────────────

  async consultarEstado(ref: ReferenciaEmitido): Promise<ResultadoEstado> {
    const res = await this.#llamar({
      metodo: "GET",
      ruta: this.#rutaConsulta(ref, this.#rutas.valorEstado),
      timeoutMs: this.#timeoutLecturaMs,
      esLectura: true,
    });
    let crudo: string | undefined;
    if (esObjeto(res.json)) {
      const v = leer(res.json, "status", "estado", "estadoSII", "STATUS");
      crudo = typeof v === "string" ? v : v !== undefined ? String(v) : undefined;
    } else if (typeof res.json === "string") {
      crudo = res.json;
    } else if (res.texto && res.texto.length < 80) {
      crudo = res.texto;
    }
    const glosaV = esObjeto(res.json) ? leer(res.json, "glosa", "message", "detalle") : undefined;
    return {
      estado: mapearEstadoProveedor(crudo),
      ...(crudo ? { estadoProveedor: limpiarTextoProveedor(crudo, this.#apiKey, 80) } : {}),
      ...(typeof glosaV === "string"
        ? { glosa: limpiarTextoProveedor(glosaV, this.#apiKey, 200) }
        : {}),
    };
  }

  async obtenerPDF(ref: ReferenciaEmitido): Promise<PdfDTE> {
    const res = await this.#llamar({
      metodo: "GET",
      ruta: this.#rutaConsulta(ref, this.#rutas.valorPdf),
      timeoutMs: this.#timeoutLecturaMs,
      esLectura: true,
    });
    const v = esObjeto(res.json) ? leer(res.json, "pdf", "PDF") : res.json;
    if (typeof v === "string" && v.length > 100) return { base64: v };
    throw new ProveedorDTEError(
      "RESPUESTA_INVALIDA",
      "El proveedor no devolvió el PDF del documento. Descárgalo desde el panel de tu proveedor.",
      { status: res.status },
    );
  }

  async probarConexion(): Promise<ResultadoConexion> {
    try {
      await this.#llamar({
        metodo: "GET",
        ruta: this.#rutas.organizacion,
        timeoutMs: this.#timeoutLecturaMs,
        esLectura: true,
      });
      return {
        ok: true,
        mensaje: `Conexión verificada con OpenFactura (${this.ambiente === "sandbox" ? "sandbox" : "producción"}).`,
      };
    } catch (e) {
      if (e instanceof ProveedorDTEError) {
        if (e.codigo === "NO_ENCONTRADO") {
          return {
            ok: false,
            mensaje:
              "El proveedor respondió 404 en la ruta de verificación: no se pudo confirmar la key. Prueba emitiendo un documento de prueba en sandbox.",
          };
        }
        return { ok: false, mensaje: e.message };
      }
      return { ok: false, mensaje: "No se pudo verificar la conexión con el proveedor." };
    }
  }

  // ── Internos ──────────────────────────────────────────────────────────────

  #rutaConsulta(ref: ReferenciaEmitido, valor: string): string {
    return this.#rutas.consulta
      .replace("{rut}", encodeURIComponent(formatearRutSII(ref.rutEmisor)))
      .replace("{tipo}", String(ref.tipo))
      .replace("{folio}", String(ref.folio))
      .replace("{valor}", encodeURIComponent(valor));
  }

  async #llamar(o: OpcionesLlamada): Promise<RespuestaHttp> {
    const headers: Record<string, string> = {
      apikey: this.#apiKey,
      Accept: "application/json",
      ...(o.cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(o.idempotencyKey ? { "Idempotency-Key": o.idempotencyKey } : {}),
    };

    let intento = 0;
    for (;;) {
      let res: RespuestaHttp | undefined;
      let fallo: ProveedorDTEError | undefined;
      try {
        res = await this.#enviar(o, headers);
      } catch (e) {
        fallo = this.#errorDeRed(e, o.esLectura);
      }

      if (res && res.status >= 200 && res.status < 300) return res;

      const error = fallo ?? this.#errorDeHttp(res!, o.esLectura);

      const reintentable =
        error.codigo === "LIMITE" ||
        (o.esLectura &&
          (error.codigo === "TIEMPO_AGOTADO" || error.codigo === "RED" || error.codigo === "PROVEEDOR"));
      if (!reintentable || intento >= this.#maxReintentos) throw error;

      const retryAfter = Number(res?.headers.get("retry-after"));
      const espera = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 10_000)
        : Math.min(500 * 2 ** intento, 4_000);
      intento++;
      await this.#sleep(espera);
    }
  }

  async #enviar(o: OpcionesLlamada, headers: Record<string, string>): Promise<RespuestaHttp> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), o.timeoutMs);
    try {
      const r = await this.#fetch(`${this.#baseUrl}${o.ruta}`, {
        method: o.metodo,
        headers,
        body: o.cuerpo !== undefined ? JSON.stringify(o.cuerpo) : undefined,
        signal: ctrl.signal,
        cache: "no-store",
      });
      const texto = await r.text();
      let json: unknown;
      try {
        json = texto ? JSON.parse(texto) : undefined;
      } catch {
        json = undefined;
      }
      return { status: r.status, json, texto, headers: r.headers };
    } finally {
      clearTimeout(timer);
    }
  }

  #errorDeRed(e: unknown, esLectura: boolean): ProveedorDTEError {
    const nombre = e instanceof Error ? e.name : "";
    if (nombre === "AbortError" || nombre === "TimeoutError") {
      return new ProveedorDTEError(
        "TIEMPO_AGOTADO",
        esLectura
          ? "El proveedor de facturación no respondió a tiempo. Inténtalo de nuevo."
          : "El proveedor de facturación no respondió a tiempo. Es posible que el documento SÍ se haya emitido: no lo emitas de nuevo, reintenta en unos minutos (se usa la misma clave) o revisa en tu proveedor.",
        { resultadoIncierto: !esLectura, reintentable: true },
      );
    }
    return new ProveedorDTEError(
      "RED",
      esLectura
        ? "No se pudo contactar al proveedor de facturación. Revisa la conexión e inténtalo de nuevo."
        : "Se perdió la conexión con el proveedor de facturación. Es posible que el documento SÍ se haya emitido: no lo emitas de nuevo, reintenta en unos minutos (se usa la misma clave) o revisa en tu proveedor.",
      { resultadoIncierto: !esLectura, reintentable: true },
    );
  }

  #errorDeHttp(r: RespuestaHttp, esLectura: boolean): ProveedorDTEError {
    const { mensaje, codigo } = this.#extraerMensaje(r);
    const opts = { status: r.status, codigoProveedor: codigo };
    const sufijo = mensaje ? ` Detalle del proveedor: ${mensaje}` : "";

    if (r.status === 401 || r.status === 403) {
      return new ProveedorDTEError(
        "AUTENTICACION",
        "El proveedor rechazó la API key (inválida, vencida o sin permiso). Revísala en Configuración → Integraciones." +
          sufijo,
        opts,
      );
    }
    if (r.status === 429) {
      return new ProveedorDTEError(
        "LIMITE",
        "Se superó el límite de peticiones del proveedor (3 por segundo / 100 por minuto). Espera unos segundos e inténtalo de nuevo.",
        { ...opts, reintentable: true },
      );
    }
    if (r.status === 404) {
      return new ProveedorDTEError("NO_ENCONTRADO", "El proveedor no encontró el recurso solicitado." + sufijo, opts);
    }
    if (!esLectura && (r.status === 409 || r.status === 408)) {
      // 409 con Idempotency-Key suele significar "ya hay una emisión con esa
      // clave" (en curso o previa). No se sabe si existe el documento.
      return new ProveedorDTEError(
        "PROVEEDOR",
        "El proveedor informa un conflicto o una emisión previa con la misma clave. Es posible que el documento SÍ exista: no lo emitas de nuevo, reintenta en unos minutos (misma clave) o revisa en tu proveedor." +
          sufijo,
        { ...opts, resultadoIncierto: true, reintentable: true },
      );
    }
    if (r.status >= 400 && r.status < 500) {
      // 400 / 422… el proveedor rechazó el contenido: NO se emitió nada.
      return new ProveedorDTEError(
        "VALIDACION",
        "El proveedor rechazó el documento: revisa los datos (RUT, montos, referencia, folios autorizados)." + sufijo,
        opts,
      );
    }
    return new ProveedorDTEError(
      "PROVEEDOR",
      esLectura
        ? "El proveedor de facturación tuvo un fallo temporal. Inténtalo de nuevo en unos minutos."
        : "El proveedor de facturación tuvo un fallo al emitir. Es posible que el documento SÍ se haya emitido: no lo emitas de nuevo, reintenta en unos minutos (se usa la misma clave) o revisa en tu proveedor.",
      { ...opts, resultadoIncierto: !esLectura, reintentable: true },
    );
  }

  /** Extrae mensaje y código del cuerpo de error, de forma tolerante (el formato de 4xx no está verificado). */
  #extraerMensaje(r: RespuestaHttp): { mensaje: string; codigo?: string } {
    let mensaje = "";
    let codigo: string | undefined;
    if (esObjeto(r.json)) {
      const err = leer(r.json, "error");
      const fuente = esObjeto(err) ? err : r.json;
      const m = leer(fuente, "message", "mensaje", "detail", "descripcion");
      if (typeof m === "string") mensaje = m;
      else if (typeof err === "string") mensaje = err;
      const c = leer(fuente, "code", "codigo");
      if (typeof c === "string" || typeof c === "number") codigo = String(c).slice(0, 20);
    } else if (r.texto) {
      mensaje = r.texto;
    }
    return { mensaje: limpiarTextoProveedor(mensaje, this.#apiKey), codigo };
  }
}
