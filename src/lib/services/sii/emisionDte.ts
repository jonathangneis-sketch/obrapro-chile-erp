/**
 * OBRAPRO CHILE — Orquestador de emisión de DTE (idempotente). SERVER-ONLY.
 *
 * Une el dominio del ERP (facturas de venta y notas NC/ND de `finanzas_*`) con un
 * `ProveedorDTE`. No conoce Firestore ni `fetch`: recibe un `EmisionStore` y un
 * `ProveedorDTE` (así se prueba entero con un proveedor simulado y un store en memoria).
 *
 * ── Garantías ───────────────────────────────────────────────────────────────
 *  1. NO se emite dos veces el mismo documento:
 *       a. por ESTADO: un documento con `estadoDTE` pendiente/aceptado/rechazado
 *          y folio devuelve lo ya emitido sin llamar al proveedor;
 *       b. por RECLAMO (lease) en transacción: dos solicitudes simultáneas (doble
 *          clic) — solo una llama al proveedor; la otra recibe 409 "en curso";
 *       c. por CLAVE de idempotencia determinística enviada al proveedor
 *          (`Idempotency-Key`), que cubre el reintento tras un timeout.
 *  2. Timeout / 5xx / respuesta ilegible = RESULTADO INCIERTO: el documento queda
 *     en `estadoDTE: "emitiendo"` (nunca se borra ni se marca fallido) y el
 *     reintento usa la MISMA clave.
 *  3. Rechazo definitivo del proveedor (401, 422…) → no hay folio: la factura
 *     nueva creada en esta misma llamada se elimina (no deja fantasmas); un
 *     documento preexistente queda `estadoDTE: "error"`.
 *  4. Si el proveedor emite pero falla el guardado local, se lanza
 *     `DtePersistenciaError` con el folio: jamás se pierde silenciosamente.
 *  5. La API key nunca pasa por acá: viene dentro del `ProveedorDTE` ya construido.
 */

import {
  DteConflictoError,
  DtePersistenciaError,
  DteSolicitudInvalidaError,
  ProveedorDTEError,
} from "./proveedores/errores";
import {
  claveIdempotenciaDeterministica,
  construirDocumentoFactura,
  construirDocumentoNota,
  construirEmisorDesdePerfil,
  normalizarReceptor,
  type ReceptorEntrada,
} from "./proveedores/mapeo";
import type {
  DocumentoDTE,
  EstadoDTE,
  ProveedorDTE,
  ReceptorDTE,
  TipoDocumentoDTE,
} from "./proveedores/tipos";

export const COL_FACTURAS = "finanzas_facturacion";
export const COL_NOTAS = "finanzas_notas_dte";
export type ColeccionDte = typeof COL_FACTURAS | typeof COL_NOTAS;
export type TipoDocumentoERP = "factura" | "nota";

/** Tiempo durante el cual una emisión "en curso" bloquea a otra solicitud del mismo documento. */
export const LEASE_EMISION_MS = 90_000;

type Doc = Record<string, unknown>;

export interface ArchivosDTE {
  pdfBase64?: string;
  xmlBase64?: string;
}

export interface ResultadoTransaccion<T> {
  /** `crear` falla si el documento ya existe; `merge` actualiza campos. */
  escribir?: { modo: "crear" | "merge"; datos: Doc };
  resultado: T;
}

export interface EmisionStore {
  leer(col: ColeccionDte, id: string): Promise<Doc | null>;
  /** Lee, decide y escribe de forma atómica. */
  transaccion<T>(
    col: ColeccionDte,
    id: string,
    fn: (actual: Doc | null) => ResultadoTransaccion<T>,
  ): Promise<T>;
  actualizar(col: ColeccionDte, id: string, parche: Doc): Promise<void>;
  eliminar(col: ColeccionDte, id: string): Promise<void>;
  guardarArchivos(col: ColeccionDte, id: string, archivos: ArchivosDTE): Promise<void>;
  leerArchivos(col: ColeccionDte, id: string): Promise<ArchivosDTE | null>;
  leerPerfil(organizationId: string): Promise<Doc | null>;
}

export interface DepsEmision {
  store: EmisionStore;
  proveedor: ProveedorDTE;
  /** Código de sucursal SII configurado en la integración (opcional). */
  codigoSucursalSII?: string;
  ahora: () => Date;
  /** YYYY-MM-DD en hora de Chile. */
  hoy: () => string;
  auditar?: (e: {
    organizationId: string;
    entidad: string;
    entidadId: string;
    accion: string;
    realizadoPor: string;
    valorNuevo?: unknown;
  }) => Promise<void>;
  /**
   * Avisa de una falla secundaria (PDF/XML o auditoría que no se pudieron guardar
   * tras emitir). Opcional para que los tests no arrastren el correo; en
   * producción lo cablea `dteProvider.ts`. Nunca debe lanzar.
   */
  avisarFalla?: (f: {
    origen: string;
    titulo: string;
    detalle: string[];
    gravedad?: "aviso" | "critica";
  }) => Promise<unknown>;
}

export interface DatosFacturaNueva {
  /** Razón social del cliente (queda como `entidad` de la factura). */
  entidad: string;
  /** Total CON IVA (afecta) o monto exento. */
  monto: number;
  afecta: boolean;
  descripcion?: string;
  fechaVencimiento: string;
  pagada?: boolean;
  receptor: ReceptorEntrada;
}

export type SolicitudFactura = {
  documento: "factura";
  organizationId: string;
  uid: string;
} & (
  | { claveIdempotencia: string; datos: DatosFacturaNueva; facturaId?: undefined }
  | { facturaId: string; claveIdempotencia?: undefined; datos?: undefined }
);

export interface SolicitudNota {
  documento: "nota";
  organizationId: string;
  uid: string;
  notaId: string;
}

export type SolicitudEmision = SolicitudFactura | SolicitudNota;

export interface EmisionDTEResponse {
  documento: TipoDocumentoERP;
  id: string;
  folio: number;
  tipo: TipoDocumentoDTE;
  estado: EstadoDTE;
  trackId?: string;
  /** Ruta autenticada de ObraPro para abrir el PDF (el cliente la pide con su token). */
  urlPdf: string;
  /** true si el documento ya estaba emitido (idempotencia): no se llamó al proveedor. */
  yaEmitido: boolean;
  /** Total declarado en el DTE. */
  total: number;
  /** Diferencia (±1) entre el total pedido y el del DTE por redondeo del IVA; 0 si exacto. */
  ajusteRedondeo: number;
  advertencias: string[];
}

// ── Utilidades ──────────────────────────────────────────────────────────────

export const urlPdfDe = (documento: TipoDocumentoERP, id: string) =>
  `/api/integraciones/sii-dte/pdf?documento=${documento}&id=${encodeURIComponent(id)}`;

const colDe = (d: TipoDocumentoERP): ColeccionDte => (d === "factura" ? COL_FACTURAS : COL_NOTAS);

const ESTADOS_EMITIDOS: ReadonlySet<unknown> = new Set(["pendiente", "aceptado", "rechazado"]);

function str(d: Doc, k: string): string {
  return typeof d[k] === "string" ? (d[k] as string) : "";
}
function num(d: Doc, k: string): number {
  return typeof d[k] === "number" ? (d[k] as number) : NaN;
}

function respuestaDeDoc(documento: TipoDocumentoERP, id: string, d: Doc, yaEmitido: boolean): EmisionDTEResponse {
  return {
    documento,
    id,
    folio: num(d, "folioDTE"),
    tipo: num(d, "tipoDTE") as TipoDocumentoDTE,
    estado: str(d, "estadoDTE") as EstadoDTE,
    ...(str(d, "trackIdDTE") ? { trackId: str(d, "trackIdDTE") } : {}),
    urlPdf: str(d, "urlPdfDTE") || urlPdfDe(documento, id),
    yaEmitido,
    total: documento === "factura" ? num(d, "monto") : num(d, "montoTotal"),
    ajusteRedondeo: 0,
    advertencias: [],
  };
}

type Reclamo =
  | { accion: "emitir"; creada: boolean }
  | { accion: "existente"; doc: Doc };

/**
 * Decide, dentro de la transacción, si esta solicitud puede llamar al proveedor.
 * `datosNuevos` solo se usa cuando el documento no existe (factura nueva).
 */
function decidirReclamo(
  actual: Doc | null,
  o: {
    organizationId: string;
    ahora: Date;
    claveProveedor: string;
    datosNuevos?: Doc;
    permiteSinEstado: boolean;
    etiqueta: string;
  },
): ResultadoTransaccion<Reclamo> {
  const reclamo = {
    estadoDTE: "emitiendo",
    dteIdempotencyKey: o.claveProveedor,
    dteReclamadoEn: o.ahora.getTime(),
    dteError: null,
  };

  if (!actual) {
    if (!o.datosNuevos) {
      throw new DteSolicitudInvalidaError(`No se encontró ${o.etiqueta}.`);
    }
    return {
      escribir: { modo: "crear", datos: { ...o.datosNuevos, ...reclamo } },
      resultado: { accion: "emitir", creada: true },
    };
  }
  if (actual.organizationId !== o.organizationId) {
    // No se revela que existe en otra organización.
    throw new DteSolicitudInvalidaError(`No se encontró ${o.etiqueta}.`);
  }

  const estado = actual.estadoDTE;
  if (ESTADOS_EMITIDOS.has(estado) && typeof actual.folioDTE === "number") {
    return { resultado: { accion: "existente", doc: actual } };
  }
  if (estado === "emitiendo") {
    const reclamadoEn = typeof actual.dteReclamadoEn === "number" ? actual.dteReclamadoEn : 0;
    if (o.ahora.getTime() - reclamadoEn < LEASE_EMISION_MS) {
      throw new DteConflictoError(
        "Ya hay una emisión en curso para este documento. Espera unos segundos y vuelve a intentar: no se emitirá dos veces.",
      );
    }
    // Reclamo vencido (la solicitud anterior murió o quedó incierta): se retoma con la MISMA clave.
    return {
      escribir: { modo: "merge", datos: reclamo },
      resultado: { accion: "emitir", creada: false },
    };
  }
  if (estado === "error" || (estado === undefined && o.permiteSinEstado)) {
    return {
      escribir: { modo: "merge", datos: reclamo },
      resultado: { accion: "emitir", creada: false },
    };
  }
  throw new DteConflictoError(
    `${o.etiqueta[0].toUpperCase()}${o.etiqueta.slice(1)} fue registrado manualmente: no se puede emitir electrónicamente desde ObraPro (podría duplicarse el documento tributario).`,
  );
}

/** Ejecuta la llamada al proveedor y traduce el resultado a persistencia. */
async function emitirYPersistir(
  deps: DepsEmision,
  o: {
    documento: TipoDocumentoERP;
    id: string;
    organizationId: string;
    uid: string;
    doc: DocumentoDTE;
    creadaAhora: boolean;
    ajusteRedondeo: number;
    /** Campos extra a guardar al emitir (p. ej. `numeroFactura`). */
    extra: (folio: number) => Doc;
  },
): Promise<EmisionDTEResponse> {
  const { store, proveedor } = deps;
  const col = colDe(o.documento);

  let r;
  try {
    r = await proveedor.emitir(o.doc);
  } catch (e) {
    const err = e instanceof ProveedorDTEError ? e : null;
    const incierto = !err || err.resultadoIncierto;
    const mensaje = err ? err.message : "Error inesperado al emitir. El resultado es incierto: reintenta con la misma clave.";
    if (incierto) {
      // Se conserva en "emitiendo" y se libera el reclamo para reintentar ya.
      await store
        .actualizar(col, o.id, { dteError: mensaje, dteReclamadoEn: 0 })
        .catch(() => undefined);
    } else if (o.creadaAhora && o.documento === "factura") {
      await store.eliminar(col, o.id).catch(() => undefined);
    } else {
      await store
        .actualizar(col, o.id, { estadoDTE: "error", dteError: mensaje, dteReclamadoEn: 0 })
        .catch(() => undefined);
    }
    throw e;
  }

  const ahora = deps.ahora().toISOString();
  const parche: Doc = {
    folioDTE: r.folio,
    tipoDTE: r.tipo,
    estadoDTE: r.estado,
    ...(r.trackId ? { trackIdDTE: r.trackId } : {}),
    urlPdfDTE: urlPdfDe(o.documento, o.id),
    proveedorDTE: proveedor.id,
    ambienteDTE: proveedor.ambiente,
    rutEmisorDTE: o.doc.emisor.rut,
    dteEmitidoEn: ahora,
    dteReclamadoEn: 0,
    dteError: null,
    ...o.extra(r.folio),
  };

  try {
    await store.actualizar(col, o.id, parche);
  } catch {
    try {
      await store.actualizar(col, o.id, parche); // un reintento: el proveedor ya emitió
    } catch {
      throw new DtePersistenciaError(r.folio);
    }
  }

  // El PDF/XML se guardan aparte; si fallan, se podrán pedir de nuevo al proveedor.
  if (r.pdfBase64 || r.xmlBase64) {
    await store
      .guardarArchivos(col, o.id, {
        ...(r.pdfBase64 ? { pdfBase64: r.pdfBase64 } : {}),
        ...(r.xmlBase64 ? { xmlBase64: r.xmlBase64 } : {}),
      })
      .catch((e: unknown) => avisarSecundario(deps, "el PDF/XML", o, e));
  }
  await deps
    .auditar?.({
      organizationId: o.organizationId,
      entidad: col,
      entidadId: o.id,
      accion: "dte_emitido",
      realizadoPor: o.uid,
      valorNuevo: { folio: r.folio, tipo: r.tipo, estado: r.estado, proveedor: proveedor.id, ambiente: proveedor.ambiente },
    })
    .catch((e: unknown) => avisarSecundario(deps, "el registro de auditoría", o, e));

  return {
    documento: o.documento,
    id: o.id,
    folio: r.folio,
    tipo: r.tipo,
    estado: r.estado,
    ...(r.trackId ? { trackId: r.trackId } : {}),
    urlPdf: urlPdfDe(o.documento, o.id),
    yaEmitido: false,
    total: o.doc.totales.total,
    ajusteRedondeo: o.ajusteRedondeo,
    advertencias: r.advertencias,
  };
}

// ── Factura de venta ────────────────────────────────────────────────────────

export async function emitirFactura(s: SolicitudFactura, deps: DepsEmision): Promise<EmisionDTEResponse> {
  const { store } = deps;
  const hoy = deps.hoy();
  const perfil = await store.leerPerfil(s.organizationId);
  const emisor = construirEmisorDesdePerfil(perfil, deps.codigoSucursalSII);

  let id: string;
  let datos: DatosFacturaNueva;
  let datosNuevos: Doc | undefined;

  if (s.facturaId) {
    // Reintento sobre una factura creada por este flujo.
    id = s.facturaId;
    const actual = await store.leer(COL_FACTURAS, id);
    if (!actual || actual.organizationId !== s.organizationId) {
      throw new DteSolicitudInvalidaError("No se encontró la factura.");
    }
    if (ESTADOS_EMITIDOS.has(actual.estadoDTE) && typeof actual.folioDTE === "number") {
      return respuestaDeDoc("factura", id, actual, true);
    }
    const rec = actual.receptorDTE as ReceptorEntrada | undefined;
    if (!rec || (actual.estadoDTE === undefined && actual.origen !== "edp")) {
      throw new DteConflictoError(
        "Esta factura fue registrada manualmente: no se puede emitir electrónicamente desde ObraPro.",
      );
    }
    datos = {
      entidad: str(actual, "entidad"),
      monto: num(actual, "monto"),
      afecta: actual.tipoDTE !== 34,
      descripcion: str(actual, "descripcionDTE") || undefined,
      fechaVencimiento: str(actual, "fechaVencimiento"),
      pagada: actual.estado === "Pagada",
      receptor: rec,
    };
  } else {
    const clave = (s.claveIdempotencia ?? "").trim();
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(clave)) {
      throw new DteSolicitudInvalidaError("Falta la clave de idempotencia de la emisión (8 a 64 caracteres).");
    }
    id = `dte_${claveIdempotenciaDeterministica(s.organizationId, "factura", clave).replace(/-/g, "").slice(0, 28)}`;
    datos = s.datos!;
  }

  const receptor: ReceptorDTE = normalizarReceptor({ ...datos.receptor, razonSocial: datos.receptor.razonSocial || datos.entidad });
  const claveProveedor = claveIdempotenciaDeterministica(s.organizationId, COL_FACTURAS, id);
  const { documento, ajusteRedondeo } = construirDocumentoFactura({
    emisor,
    receptor,
    afecta: datos.afecta,
    montoTotal: datos.monto,
    descripcion: datos.descripcion,
    fecha: hoy,
    fechaVencimiento: datos.fechaVencimiento,
    pagada: datos.pagada,
    claveIdempotencia: claveProveedor,
  });

  if (!s.facturaId) {
    if (!datos.entidad.trim()) throw new DteSolicitudInvalidaError("Falta el nombre del cliente.");
    if (datos.fechaVencimiento && datos.fechaVencimiento < hoy) {
      throw new DteSolicitudInvalidaError("La fecha de vencimiento no puede ser anterior a la fecha de emisión (hoy).");
    }
    datosNuevos = {
      organizationId: s.organizationId,
      numeroFactura: `DTE-PEND-${id.slice(4, 10)}`,
      entidad: datos.entidad.trim().slice(0, 100),
      tipo: "Emitida (Venta)",
      monto: datos.monto,
      fechaEmision: hoy,
      fechaVencimiento: datos.fechaVencimiento,
      estado: datos.pagada ? "Pagada" : "Pendiente",
      ...(datos.pagada ? { fechaPago: hoy } : {}),
      tipoDTE: documento.tipo,
      receptorDTE: receptor,
      descripcionDTE: documento.lineas[0].nombre,
      creadoPor: s.uid,
    };
  }

  const reclamo = await store.transaccion(COL_FACTURAS, id, (actual) =>
    decidirReclamo(actual, {
      organizationId: s.organizationId,
      ahora: deps.ahora(),
      claveProveedor,
      datosNuevos,
      // Un facturaId solo llega aquí si es un reintento (emitiendo/error) o un
      // borrador de EDP creado por ObraPro (origen "edp"); ambos pueden emitirse.
      permiteSinEstado: s.facturaId !== undefined,
      etiqueta: "la factura",
    }),
  );
  if (reclamo.accion === "existente") return respuestaDeDoc("factura", id, reclamo.doc, true);

  return emitirYPersistir(deps, {
    documento: "factura",
    id,
    organizationId: s.organizationId,
    uid: s.uid,
    doc: documento,
    creadaAhora: reclamo.creada,
    ajusteRedondeo,
    extra: (folio) => ({
      numeroFactura: String(folio),
      // El total del DTE manda: difiere del registrado solo por redondeo (±1).
      monto: documento.totales.total,
      fechaEmision: documento.fecha,
      ...(ajusteRedondeo !== 0 ? { dteAjusteRedondeo: ajusteRedondeo } : {}),
    }),
  });
}

// ── Notas de crédito / débito ───────────────────────────────────────────────

export async function emitirNota(s: SolicitudNota, deps: DepsEmision): Promise<EmisionDTEResponse> {
  const { store } = deps;
  const nota = await store.leer(COL_NOTAS, s.notaId);
  if (!nota || nota.organizationId !== s.organizationId) {
    throw new DteSolicitudInvalidaError("No se encontró la nota.");
  }
  if (ESTADOS_EMITIDOS.has(nota.estadoDTE) && typeof nota.folioDTE === "number") {
    return respuestaDeDoc("nota", s.notaId, nota, true);
  }
  if (nota.estado !== "emitida") {
    throw new DteSolicitudInvalidaError("La nota está anulada: no se puede emitir.");
  }
  if (nota.ambito !== "ventas") {
    throw new DteSolicitudInvalidaError(
      "Solo se emiten electrónicamente notas sobre facturas de VENTA. Las notas de compra las emite tu proveedor.",
    );
  }

  const factura = await store.leer(COL_FACTURAS, str(nota, "facturaReferenciaId"));
  if (!factura || factura.organizationId !== s.organizationId) {
    throw new DteSolicitudInvalidaError("No se encontró la factura de origen de la nota.");
  }
  if (
    typeof factura.folioDTE !== "number" ||
    (factura.estadoDTE !== "pendiente" && factura.estadoDTE !== "aceptado")
  ) {
    throw new DteSolicitudInvalidaError(
      "La factura de origen no fue emitida electrónicamente desde ObraPro (o fue rechazada por el SII): no se puede referenciar en una nota electrónica.",
    );
  }
  const recSnap = factura.receptorDTE as ReceptorEntrada | undefined;
  if (!recSnap) {
    throw new DteSolicitudInvalidaError("La factura de origen no tiene los datos del receptor del DTE.");
  }

  const perfil = await store.leerPerfil(s.organizationId);
  const emisor = construirEmisorDesdePerfil(perfil, deps.codigoSucursalSII);
  const receptor = normalizarReceptor(recSnap);
  const hoy = deps.hoy();
  const claveProveedor = claveIdempotenciaDeterministica(s.organizationId, COL_NOTAS, s.notaId);

  const documento = construirDocumentoNota({
    emisor,
    receptor,
    nota: {
      tipo: nota.tipo === "nota_debito" ? "nota_debito" : "nota_credito",
      motivo: str(nota, "motivo"),
      glosa: str(nota, "glosa"),
      montoNeto: num(nota, "montoNeto"),
      montoIva: num(nota, "montoIva"),
      montoTotal: num(nota, "montoTotal"),
    },
    factura: {
      tipoDTE: num(factura, "tipoDTE"),
      folioDTE: num(factura, "folioDTE"),
      numeroFactura: str(factura, "numeroFactura"),
      fechaEmision: str(factura, "fechaEmision"),
    },
    fecha: hoy,
    claveIdempotencia: claveProveedor,
  });

  const reclamo = await store.transaccion(COL_NOTAS, s.notaId, (actual) =>
    decidirReclamo(actual, {
      organizationId: s.organizationId,
      ahora: deps.ahora(),
      claveProveedor,
      permiteSinEstado: true,
      etiqueta: "la nota",
    }),
  );
  if (reclamo.accion === "existente") return respuestaDeDoc("nota", s.notaId, reclamo.doc, true);

  return emitirYPersistir(deps, {
    documento: "nota",
    id: s.notaId,
    organizationId: s.organizationId,
    uid: s.uid,
    doc: documento,
    creadaAhora: false,
    ajusteRedondeo: 0,
    extra: (folio) => ({
      folio, // reemplaza el folio provisorio que tenía la nota al registrarse
      fechaEmision: documento.fecha,
      receptorDTE: receptor,
    }),
  });
}

// ── Estado y PDF ────────────────────────────────────────────────────────────

export interface SolicitudDocumento {
  organizationId: string;
  documento: TipoDocumentoERP;
  id: string;
}

export interface EstadoDTEResponse {
  estado: EstadoDTE;
  folio: number;
  estadoProveedor?: string;
  actualizado: boolean;
}

/** Consulta al proveedor el estado de un DTE pendiente y lo persiste. Los estados finales no se vuelven a consultar. */
export async function refrescarEstadoDTE(s: SolicitudDocumento, deps: DepsEmision): Promise<EstadoDTEResponse> {
  const col = colDe(s.documento);
  const d = await deps.store.leer(col, s.id);
  if (!d || d.organizationId !== s.organizationId || typeof d.folioDTE !== "number") {
    throw new DteSolicitudInvalidaError("El documento no tiene un DTE emitido.");
  }
  const estadoActual = str(d, "estadoDTE") as EstadoDTE;
  if (estadoActual !== "pendiente") {
    return { estado: estadoActual, folio: d.folioDTE, actualizado: false };
  }
  const r = await deps.proveedor.consultarEstado({
    trackId: str(d, "trackIdDTE") || undefined,
    tipo: num(d, "tipoDTE") as TipoDocumentoDTE,
    folio: d.folioDTE,
    rutEmisor: str(d, "rutEmisorDTE"),
  });
  await deps.store.actualizar(col, s.id, {
    estadoDTE: r.estado,
    ...(r.estadoProveedor ? { dteEstadoProveedor: r.estadoProveedor } : {}),
    dteActualizadoEn: deps.ahora().toISOString(),
  });
  return { estado: r.estado, folio: d.folioDTE, estadoProveedor: r.estadoProveedor, actualizado: r.estado !== estadoActual };
}

/** PDF del DTE: el guardado al emitir; si no existe, se pide al proveedor y se guarda. */
export async function obtenerPdfDTE(s: SolicitudDocumento, deps: DepsEmision): Promise<{ base64: string }> {
  const col = colDe(s.documento);
  const d = await deps.store.leer(col, s.id);
  if (!d || d.organizationId !== s.organizationId || typeof d.folioDTE !== "number") {
    throw new DteSolicitudInvalidaError("El documento no tiene un DTE emitido.");
  }
  const guardados = await deps.store.leerArchivos(col, s.id);
  if (guardados?.pdfBase64) return { base64: guardados.pdfBase64 };

  const pdf = await deps.proveedor.obtenerPDF({
    trackId: str(d, "trackIdDTE") || undefined,
    tipo: num(d, "tipoDTE") as TipoDocumentoDTE,
    folio: d.folioDTE,
    rutEmisor: str(d, "rutEmisorDTE"),
  });
  await deps.store.guardarArchivos(col, s.id, { pdfBase64: pdf.base64 }).catch(() => undefined);
  return pdf;
}


/**
 * El DTE ya se emitió y su folio quedó guardado; lo que falló es algo secundario
 * (el PDF/XML, que se puede volver a pedir al proveedor, o la auditoría). No se
 * le niega la emisión al usuario, pero tampoco se traga en silencio: antes un
 * documento tributario podía quedar sin rastro de auditoría sin que nadie lo
 * supiera. Nunca lanza.
 */
async function avisarSecundario(
  deps: Pick<DepsEmision, "avisarFalla">,
  que: string,
  o: { id: string; organizationId: string },
  e: unknown,
): Promise<void> {
  const mensaje = e instanceof Error ? e.message : "Error desconocido.";
  console.error(`[dte] Emitido ${o.id}, pero no se pudo guardar ${que}: ${mensaje}`);
  await deps.avisarFalla?.({
    origen: "dte",
    titulo: `DTE emitido, pero no se pudo guardar ${que}`,
    detalle: [
      `Documento ${o.id} de la organización ${o.organizationId}.`,
      mensaje,
      "El folio sí quedó registrado; revisa el documento y vuelve a pedir el PDF si falta.",
    ],
    gravedad: "aviso",
  });
}
