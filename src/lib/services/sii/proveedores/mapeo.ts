/**
 * OBRAPRO CHILE — Mapeo del dominio del ERP → documento DTE neutro.
 *
 * Convierte facturas de venta y notas de crédito/débito de ObraPro en un
 * `DocumentoDTE` independiente del proveedor. El adaptador de cada proveedor
 * lo traduce después a su propio JSON.
 *
 * Reglas que se respetan acá (no en el adaptador), porque son tributarias y no
 * dependen de quién emita:
 *  - IVA 19% desde `IVA_TASA`; el neto/IVA se calculan con el mismo motor que
 *    el generador de XML (`calcularTotales`), de modo que el SII vea
 *    `neto + IVA == total` exacto.
 *  - Una nota que referencia una factura EXENTA va exenta (sin IVA).
 *  - Toda NC/ND lleva referencia con código (1 anula, 2 texto, 3 montos).
 *  - Emisor SIEMPRE desde el perfil de la organización; receptor con RUT
 *    validado (módulo 11). Nada se inventa.
 */

import { createHash } from "node:crypto";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { ivaDesdeNeto, desglosarBruto } from "@/lib/domain/financial/money";
import { validarRUT } from "@/lib/security/rut";
import { sanitizeString } from "@/lib/security/sanitize";
import { calcularTotales, type DetalleItem } from "../dteXml";
import { DteSolicitudInvalidaError } from "./errores";
import type {
  DocumentoDTE,
  EmisorDTE,
  LineaDTE,
  ReceptorDTE,
  ReferenciaDTE,
  TipoDocumentoDTE,
  TotalesDTE,
} from "./tipos";

/** Tasa IVA en puntos porcentuales para el payload (19). */
export const TASA_IVA_PCT = Math.round(IVA_TASA * 10000) / 100;

export const DESCRIPCION_FACTURA_POR_DEFECTO = "Servicios prestados según avance";

// ── Utilidades ──────────────────────────────────────────────────────────────

/** `76.795.561-8` → `76795561-8` (formato que usa el SII en los DTE). */
export function formatearRutSII(rut: string): string {
  const limpio = rut.replace(/[^0-9kK]/g, "").toUpperCase();
  return `${limpio.slice(0, -1)}-${limpio.slice(-1)}`;
}

const cortar = (v: unknown, max: number): string => sanitizeString(v, max);

/**
 * Clave de idempotencia con forma de UUID, determinística: el mismo documento
 * produce SIEMPRE la misma clave, así un reintento (o un doble clic) nunca
 * genera dos emisiones distintas.
 */
export function claveIdempotenciaDeterministica(...partes: string[]): string {
  const h = createHash("sha256").update(partes.join("|")).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/**
 * Separa un TOTAL con IVA en neto + IVA tal como lo declara el SII
 * (`IVA = round(neto × 19%)`, `total = neto + IVA`).
 *
 * No todo total es alcanzable (p. ej. no existe neto cuyo total sea 3): en ese
 * caso `exacto` es false y el total del DTE difiere del pedido en ±1 peso. Quien
 * llama debe informarlo en vez de ocultarlo.
 */
export function netoDesdeTotal(total: number): {
  neto: number;
  iva: number;
  total: number;
  exacto: boolean;
} {
  const base = desglosarBruto(total).neto;
  for (const neto of [base, base - 1, base + 1, base - 2, base + 2]) {
    const iva = ivaDesdeNeto(neto);
    if (neto > 0 && neto + iva === total) return { neto, iva, total, exacto: true };
  }
  const iva = ivaDesdeNeto(base);
  return { neto: base, iva, total: base + iva, exacto: false };
}

/** Totales de un documento con líneas homogéneas (todas afectas o todas exentas). */
export function calcularTotalesDTE(lineas: LineaDTE[]): TotalesDTE {
  if (lineas.length === 0) {
    throw new DteSolicitudInvalidaError("El documento debe tener al menos una línea.");
  }
  const exentas = lineas.filter((l) => l.exenta).length;
  if (exentas !== 0 && exentas !== lineas.length) {
    throw new DteSolicitudInvalidaError(
      "No se pueden mezclar líneas afectas y exentas en un mismo documento.",
    );
  }
  const exento = exentas === lineas.length;
  const detalle: DetalleItem[] = lineas.map((l) => ({
    nombre: l.nombre,
    cantidad: l.cantidad,
    unidad: l.unidad ?? "UN",
    precioUnitario: l.precioUnitario,
  }));
  // `calcularTotales` ya redondea cada línea y calcula el IVA sobre el neto.
  const t = calcularTotales(exento ? 34 : 33, detalle);
  return {
    neto: t.neto,
    exento: t.exento,
    iva: t.iva,
    tasaIva: exento ? 0 : TASA_IVA_PCT,
    total: t.total,
  };
}

// ── Emisor (desde el perfil de la organización) ─────────────────────────────

export function construirEmisorDesdePerfil(
  perfil: Record<string, unknown> | null | undefined,
  codigoSucursalSII?: string,
): EmisorDTE {
  const str = (k: string) => (typeof perfil?.[k] === "string" ? (perfil[k] as string).trim() : "");
  const faltantes = (
    [
      ["rut", "RUT"],
      ["razonSocial", "razón social"],
      ["giro", "giro"],
      ["direccion", "dirección"],
      ["comuna", "comuna"],
      ["codigoActividadSII", "código de actividad económica (SII)"],
    ] as const
  )
    .filter(([k]) => !str(k))
    .map(([, label]) => label);
  if (faltantes.length > 0) {
    throw new DteSolicitudInvalidaError(
      `Completa el perfil de la empresa antes de emitir un DTE. Falta: ${faltantes.join(", ")} (Empresa → Perfil).`,
    );
  }
  if (!validarRUT(str("rut"))) {
    throw new DteSolicitudInvalidaError("El RUT de la empresa en el perfil no es válido.");
  }
  const acteco = str("codigoActividadSII").replace(/\D/g, "");
  if (!/^\d{4,6}$/.test(acteco)) {
    throw new DteSolicitudInvalidaError(
      "El código de actividad económica del perfil debe ser numérico (4 a 6 dígitos, tabla SII).",
    );
  }
  return {
    rut: formatearRutSII(str("rut")),
    razonSocial: cortar(str("razonSocial"), 100),
    giro: cortar(str("giro"), 80),
    direccion: cortar(str("direccion"), 70),
    comuna: cortar(str("comuna"), 20),
    codigoActividad: Number(acteco),
    ...(codigoSucursalSII ? { codigoSucursalSII: cortar(codigoSucursalSII, 9) } : {}),
    ...(str("telefono") ? { telefono: cortar(str("telefono"), 20) } : {}),
    ...(str("email") ? { email: cortar(str("email"), 80) } : {}),
  };
}

// ── Receptor ────────────────────────────────────────────────────────────────

export interface ReceptorEntrada {
  rut?: string;
  razonSocial?: string;
  giro?: string;
  direccion?: string;
  comuna?: string;
  ciudad?: string;
  email?: string;
}

/** Valida y normaliza al receptor. Giro, dirección y comuna son exigidos por el SII en facturas y notas. */
export function normalizarReceptor(r: ReceptorEntrada): ReceptorDTE {
  const rut = (r.rut ?? "").trim();
  if (!rut || !validarRUT(rut)) {
    throw new DteSolicitudInvalidaError("El RUT del cliente (receptor) no es válido.");
  }
  const faltan = (
    [
      ["razonSocial", "razón social"],
      ["giro", "giro"],
      ["direccion", "dirección"],
      ["comuna", "comuna"],
    ] as const
  )
    .filter(([k]) => !(r[k] ?? "").trim())
    .map(([, label]) => label);
  if (faltan.length > 0) {
    throw new DteSolicitudInvalidaError(
      `Faltan datos del cliente para el DTE: ${faltan.join(", ")}.`,
    );
  }
  return {
    rut: formatearRutSII(rut),
    razonSocial: cortar(r.razonSocial, 100),
    giro: cortar(r.giro, 40),
    direccion: cortar(r.direccion, 70),
    comuna: cortar(r.comuna, 20),
    ...(r.ciudad?.trim() ? { ciudad: cortar(r.ciudad, 20) } : {}),
    ...(r.email?.trim() ? { email: cortar(r.email, 80) } : {}),
  };
}

// ── Factura de venta ────────────────────────────────────────────────────────

export interface ParamsFactura {
  emisor: EmisorDTE;
  receptor: ReceptorDTE;
  /** true → factura afecta (33); false → exenta (34). */
  afecta: boolean;
  /** Total del documento (con IVA si es afecta; igual al exento si no). */
  montoTotal: number;
  descripcion?: string;
  fecha: string;
  fechaVencimiento?: string;
  pagada?: boolean;
  claveIdempotencia: string;
}

export interface DocumentoConAjuste {
  documento: DocumentoDTE;
  /** total del DTE − total pedido. Distinto de 0 solo por redondeo del IVA (±1). */
  ajusteRedondeo: number;
}

export function construirDocumentoFactura(p: ParamsFactura): DocumentoConAjuste {
  if (!Number.isInteger(p.montoTotal) || p.montoTotal <= 0) {
    throw new DteSolicitudInvalidaError("El monto de la factura debe ser un entero positivo en CLP.");
  }
  const tipo: TipoDocumentoDTE = p.afecta ? 33 : 34;
  const nombre = cortar(p.descripcion?.trim() || DESCRIPCION_FACTURA_POR_DEFECTO, 80);
  const precio = p.afecta ? netoDesdeTotal(p.montoTotal).neto : p.montoTotal;
  const lineas: LineaDTE[] = [
    { nombre, cantidad: 1, unidad: "GL", precioUnitario: precio, exenta: !p.afecta },
  ];
  const totales = calcularTotalesDTE(lineas);
  const documento: DocumentoDTE = {
    tipo,
    fecha: p.fecha,
    emisor: p.emisor,
    receptor: p.receptor,
    lineas,
    totales,
    formaPago: p.pagada ? 1 : 2,
    ...(p.fechaVencimiento && !p.pagada ? { fechaVencimiento: p.fechaVencimiento } : {}),
    claveIdempotencia: p.claveIdempotencia,
  };
  return { documento, ajusteRedondeo: totales.total - p.montoTotal };
}

// ── Notas de crédito / débito ───────────────────────────────────────────────

/** Código de referencia del SII según el motivo de la nota (decisión contable: revisar). */
export function codigoReferenciaDeMotivo(motivo: string): 1 | 2 | 3 {
  switch (motivo) {
    case "anulacion_total":
      return 1;
    case "correccion_texto":
      return 2;
    // correccion_monto, devolucion (parcial o total de mercadería) y todos los
    // motivos de nota de débito corrigen montos.
    default:
      return 3;
  }
}

export interface ParamsNota {
  emisor: EmisorDTE;
  receptor: ReceptorDTE;
  nota: {
    tipo: "nota_credito" | "nota_debito";
    motivo: string;
    glosa: string;
    montoNeto: number;
    montoIva: number;
    montoTotal: number;
  };
  factura: {
    /** Tipo SII con que se emitió la factura de origen (33 | 34). Ausente → se asume 33. */
    tipoDTE?: number;
    folioDTE?: number;
    numeroFactura: string;
    fechaEmision: string;
  };
  fecha: string;
  claveIdempotencia: string;
}

export function construirDocumentoNota(p: ParamsNota): DocumentoDTE {
  const tipo: TipoDocumentoDTE = p.nota.tipo === "nota_credito" ? 61 : 56;
  const tipoRef = p.factura.tipoDTE ?? 33;
  const exenta = tipoRef === 34;

  const folioRef = p.factura.folioDTE ?? Number(p.factura.numeroFactura);
  if (!Number.isInteger(folioRef) || folioRef < 1) {
    throw new DteSolicitudInvalidaError(
      "La factura de origen no tiene un folio numérico: no se puede referenciar en la nota electrónica.",
    );
  }
  if (!p.nota.glosa.trim()) {
    throw new DteSolicitudInvalidaError("La glosa de la nota es obligatoria (se usa como razón de la referencia).");
  }

  const linea: LineaDTE = exenta
    ? {
        nombre: cortar(p.nota.glosa, 80),
        cantidad: 1,
        unidad: "GL",
        precioUnitario: p.nota.montoTotal,
        exenta: true,
      }
    : {
        nombre: cortar(p.nota.glosa, 80),
        cantidad: 1,
        unidad: "GL",
        precioUnitario: p.nota.montoNeto,
        exenta: false,
      };
  const totales = calcularTotalesDTE([linea]);

  // Los montos de la nota guardados en ObraPro deben coincidir con lo que se
  // declarará al SII; si no, se avisa en vez de emitir algo distinto a lo registrado.
  const exentaInconsistente = exenta && (p.nota.montoIva !== 0 || p.nota.montoNeto !== p.nota.montoTotal);
  if (exentaInconsistente || totales.total !== p.nota.montoTotal || (!exenta && totales.iva !== p.nota.montoIva)) {
    throw new DteSolicitudInvalidaError(
      exenta
        ? "La factura de origen es exenta: la nota no debe llevar IVA (monto IVA = 0 y total = monto)."
        : "Los montos de la nota no cuadran con el IVA 19% (neto + IVA debe ser igual al total).",
    );
  }

  const referencia: ReferenciaDTE = {
    tipoDocumento: tipoRef,
    folio: folioRef,
    fecha: p.factura.fechaEmision.slice(0, 10),
    codigo: codigoReferenciaDeMotivo(p.nota.motivo),
    razon: cortar(p.nota.glosa, 90),
  };

  return {
    tipo,
    fecha: p.fecha,
    emisor: p.emisor,
    receptor: p.receptor,
    lineas: [linea],
    totales,
    referencia,
    claveIdempotencia: p.claveIdempotencia,
  };
}
