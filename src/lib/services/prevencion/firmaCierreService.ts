/**
 * Cierre, copias y verificación de un registro con firma (solo servidor).
 *
 * El cierre va en tres pasos para que ninguna firma quede fuera del documento:
 *  1. transacción: la sesión pasa a `cerrando` y deja de recibir firmas;
 *  2. se leen las firmas, se calcula la huella y se genera el PDF;
 *  3. se guarda el PDF y la sesión pasa a `cerrada`. Desde ahí nada la modifica.
 * Si el paso 2 o 3 falla, vuelve a `abierta`. Si el servidor se corta en medio,
 * pasados dos minutos el cierre se puede repetir o anular. Cada intento lleva un
 * id y solo él puede terminarlo o deshacerlo: un intento viejo que despierta
 * tarde no reabre ni reemplaza lo que otro ya selló.
 */
import { randomUUID } from "node:crypto";
import React from "react";
import { adminDb } from "@/lib/firebaseAdmin";
import { renderToBuffer } from "@/lib/pdf/marca/componentes";
import { empresaDocumentoDesdeOrganizacion, type EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { RegistroFirmadoPdf } from "@/lib/pdf/documentos/RegistroFirmadoPdf";
import { origenPublicoApp } from "@/lib/utils/appOrigin";
import { generarMatrizQR } from "@/lib/utils/qrMatrix";
import { formatearCodigoVerificacion, hashesCoinciden } from "@/lib/domain/hr/liquidacionVerificacion";
import { calcularFaltantes, enmascararRut, ErrorFirma, textoConsentimiento, textoImprimible, textoSellado } from "@/lib/domain/prevencion/firma/reglas";
import type {
  CierreSesion, EstadoBodega, RegistroFirma, SesionFirma, TipoSesionFirma,
} from "@/lib/domain/prevencion/firma/tipos";
import { ejecutarMovimientoStock } from "@/lib/services/bodegaMovimientoStock";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { guardarArchivo, leerArchivo } from "./archivosFirma";
import { auditar, cierreColgado, leerRegistros, leerSesion, sesiones, sha256, type ActorPrevencion } from "./firmaSesionService";
import { enviarCopiaFirmada } from "./correoCopiaFirmada";

export const urlVerificacion = (id: string, codigo: string) =>
  `${origenPublicoApp()}/verificar-registro/${id}?c=${codigo}`;

type DatosPdfCierre = Pick<CierreSesion, "en" | "porNombre" | "motivoFaltantes" | "faltantes" | "contenidoHash" | "consentimiento">;

async function leerEmpresa(organizationId: string): Promise<EmpresaDocumento> {
  const snap = await adminDb().collection("organizaciones").doc(organizationId).get();
  return empresaDocumentoDesdeOrganizacion((snap.data() ?? {}) as Record<string, unknown>);
}

function renderizar(
  empresa: EmpresaDocumento,
  sesion: SesionFirma,
  registros: RegistroFirma[],
  cierre: DatosPdfCierre,
  soloRut?: string,
): Promise<Buffer> {
  const codigo = formatearCodigoVerificacion(cierre.contenidoHash);
  const url = urlVerificacion(sesion.id, codigo);
  const elemento = React.createElement(RegistroFirmadoPdf, {
    empresa, sesion, registros, cierre, codigo, url, qrMatriz: generarMatrizQR(url, { nivel: "M" }), soloRut,
  });
  return renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
}

export async function cerrarSesion(id: string, cuerpo: unknown, actor: ActorPrevencion): Promise<CierreSesion> {
  const b = (cuerpo ?? {}) as Record<string, unknown>;
  if (b.confirmaPresencia !== true)
    throw new ErrorFirma("Confirma que las personas que firmaron estaban presentes.");
  const motivo = textoImprimible(b.motivoFaltantes, 500);
  const intento = randomUUID();
  await leerSesion(id, actor.organizationId);
  const ref = sesiones().doc(id);

  await adminDb().runTransaction(async (tx) => {
    const s = (await tx.get(ref)).data() as SesionFirma;
    const colgado = cierreColgado(s);
    if (s.estado === "cerrando" && !colgado) throw new ErrorFirma("El registro se está cerrando. Espera un momento.", 409);
    if (s.estado !== "abierta" && !colgado) throw new ErrorFirma("Este registro ya no está abierto.", 409);
    tx.update(ref, { estado: "cerrando", intento: { id: intento, en: new Date().toISOString() } });
  });

  /** Cambia la sesión solo si este intento sigue siendo el vigente. */
  const terminar = (cambios: Record<string, unknown>) =>
    adminDb().runTransaction(async (tx) => {
      const s = (await tx.get(ref)).data() as SesionFirma;
      if (s.estado !== "cerrando" || s.intento?.id !== intento) return s;
      tx.update(ref, cambios);
      return null;
    });

  try {
    const sesion = await leerSesion(id, actor.organizationId);
    const registros = await leerRegistros(id);
    const cuantos = (clase: RegistroFirma["clase"]) => registros.filter((r) => r.clase === clase).length;
    const empresa = await leerEmpresa(actor.organizationId);
    if (registros.length === 0) throw new ErrorFirma("Nadie ha firmado todavía. Si la actividad no se hizo, anula el registro.", 409);
    const faltantes = calcularFaltantes(sesion.esperados, registros);
    if (faltantes.length > 0 && motivo.length < 5)
      throw new ErrorFirma(`${faltantes.length === 1 ? "Falta 1 persona" : `Faltan ${faltantes.length} personas`} por firmar. Para cerrar igual, explica por qué.`, 409);

    const base = {
      en: new Date().toISOString(), por: actor.uid, porNombre: actor.nombre,
      motivoFaltantes: faltantes.length > 0 ? motivo : null, faltantes,
      empresa: { nombre: empresa.nombre, rut: empresa.rut ?? "" },
      consentimiento: textoConsentimiento(sesion.tipo),
      totalFirmas: cuantos("firma"), totalNegativas: cuantos("negativa"), totalDesconocidas: cuantos("desconoce"),
    };
    const contenidoHash = sha256(textoSellado(sesion, registros, base));
    const pdf = await renderizar(empresa, sesion, registros, { ...base, contenidoHash });
    const cierre: CierreSesion = {
      ...base, contenidoHash,
      pdf: { archivo: intento, sha256: sha256(pdf), tamano: pdf.length, partes: await guardarArchivo(id, `sellado-${intento}`, pdf) },
      bodega: { estado: sesion.epp.length > 0 && base.totalFirmas > 0 ? "pendiente" : "no_aplica" },
    };
    if (await terminar({ estado: "cerrada", cierre, porCompletar: true }))
      throw new ErrorFirma("Otra persona cerró este registro mientras tanto. Actualiza para verlo.", 409);
    await auditar(sesion, actor, "cerrada", base.motivoFaltantes ?? undefined);
    return cierre;
  } catch (err) {
    const actual = await terminar({ estado: "abierta" });
    // Firestore guardó el sello pero la respuesta se perdió: el cierre sí ocurrió.
    if (actual?.estado === "cerrada" && actual.cierre?.pdf.archivo === intento) return actual.cierre;
    throw err;
  }
}

// ── Después del cierre: Bodega y copias ──────────────────────────────────────

/** Descuenta el EPP entregado. Repetirlo no rebaja dos veces (id fijo por elemento). */
async function descontarBodega(s: SesionFirma, actor: ActorPrevencion): Promise<EstadoBodega> {
  const cierre = s.cierre as CierreSesion;
  const detalle: string[] = [];
  for (const e of s.epp) {
    try {
      await ejecutarMovimientoStock(s.proyectoId, s.organizationId, {
        tipo: "SALIDA",
        cantidad: e.cantidadPorPersona * cierre.totalFirmas,
        itemId: e.bodegaItemId,
        itemNombre: e.nombre,
        responsableUid: actor.uid,
        responsableNombre: actor.nombre,
        observacion: `Entrega de EPP firmada por ${cierre.totalFirmas} persona(s): ${s.titulo}`,
        movimientoId: `epp-${s.id}-${e.bodegaItemId}`,
      });
    } catch (err) {
      detalle.push(`${e.nombre}: ${mensajeErrorUsuario(err, "no se pudo descontar.")}`);
    }
  }
  return detalle.length > 0 ? { estado: "con_problemas", detalle } : { estado: "descontado" };
}

/** Cuántas copias salen por llamada: cada una genera un PDF y espera al correo. */
const COPIAS_POR_TANDA = 8;
const ENVIO_COLGADO_MS = 5 * 60_000;

export interface ResultadoCompletar {
  bodega: EstadoBodega;
  /** Copias que faltan en esta vuelta: se llama de nuevo hasta que sea 0. */
  porEnviar: number;
  /** Inicio del reintento. Se devuelve en la llamada siguiente para no repetir las de esta vuelta. */
  desde: string | null;
}

/** Descuento de Bodega y copias al correo de cada persona. Se puede repetir. */
export async function completarCierre(
  id: string,
  reintento: { desde: string | null } | null,
  actor: ActorPrevencion,
): Promise<ResultadoCompletar> {
  const s = await leerSesion(id, actor.organizationId);
  if (s.estado !== "cerrada" || !s.cierre) throw new ErrorFirma("Primero cierra el registro.", 409);
  let bodega = s.cierre.bodega;
  if (bodega.estado === "pendiente" || bodega.estado === "con_problemas") {
    bodega = await descontarBodega(s, actor);
    await sesiones().doc(id).update({ "cierre.bodega": bodega });
  }

  const pedido = reintento?.desde && !Number.isNaN(Date.parse(reintento.desde)) ? reintento.desde : null;
  const desde = reintento ? (pedido ?? new Date().toISOString()) : null;
  const registros = await leerRegistros(id);
  const porHacer = registros.filter(({ copia }) =>
    copia.estado === "pendiente" ||
    (desde !== null && copia.estado === "fallido" && (copia.en ?? "") < desde) ||
    (copia.estado === "enviando" && Date.now() - Date.parse(copia.en ?? "") > ENVIO_COLGADO_MS));
  const tanda = porHacer.slice(0, COPIAS_POR_TANDA);
  if (tanda.length > 0) {
    const empresa = await leerEmpresa(s.organizationId);
    const cierre = s.cierre;
    // El adjunto va en la copia: es parte de lo que se firmó y ya no está en el QR.
    const adjunto = s.documento ? await leerArchivo(id, "documento", s.documento.partes) : null;
    for (const r of tanda) {
      const ref = sesiones().doc(id).collection("firmas").doc(r.id);
      // Se toma antes de enviar: dos pestañas abiertas no mandan dos correos.
      const tomada = await adminDb().runTransaction(async (tx) => {
        const actual = (await tx.get(ref)).data() as RegistroFirma;
        if (actual.copia.estado !== r.copia.estado || actual.copia.en !== r.copia.en) return false;
        tx.update(ref, { copia: { estado: "enviando", en: new Date().toISOString() } });
        return true;
      });
      if (!tomada) continue;
      const estado = await enviarCopiaFirmada({
        sesion: s, registro: r, empresaNombre: cierre.empresa.nombre, adjunto,
        generarPdf: () => renderizar(empresa, s, [r], cierre, r.rut),
        urlVerificacion: urlVerificacion(id, formatearCodigoVerificacion(cierre.contenidoHash)),
      });
      await ref.update({ copia: { estado, en: new Date().toISOString() } });
    }
  }
  const porEnviar = porHacer.length - tanda.length;
  if (porEnviar === 0) {
    const sinSalir = (await leerRegistros(id)).some(({ copia }) => copia.estado === "fallido" || copia.estado === "enviando");
    await sesiones().doc(id).update({ porCompletar: sinSalir || bodega.estado === "con_problemas" });
  }
  return { bodega, porEnviar, desde };
}

/** El PDF sellado, comprobado contra la huella guardada al cerrar. */
export async function leerPdfSellado(id: string, organizationId: string): Promise<{ bytes: Buffer; sesion: SesionFirma }> {
  const sesion = await leerSesion(id, organizationId);
  if (!sesion.cierre) throw new ErrorFirma("El PDF se genera al cerrar el registro.", 409);
  const bytes = await leerArchivo(id, `sellado-${sesion.cierre.pdf.archivo}`, sesion.cierre.pdf.partes);
  if (!bytes || sha256(bytes) !== sesion.cierre.pdf.sha256)
    throw new ErrorFirma("El PDF guardado no coincide con el que se selló. No lo uses y avisa a soporte.", 500);
  return { bytes, sesion };
}

/** El PDF que se adjuntó al crear el registro, también después de cerrarlo. */
export async function leerDocumentoAdjunto(id: string, organizationId: string): Promise<{ bytes: Buffer; nombre: string }> {
  const { documento } = await leerSesion(id, organizationId);
  const bytes = documento ? await leerArchivo(id, "documento", documento.partes) : null;
  if (!documento || !bytes) throw new ErrorFirma("Este registro no tiene un documento adjunto.", 404);
  if (sha256(bytes) !== documento.sha256) throw new ErrorFirma("El documento guardado no es el que se firmó. Avisa a soporte.", 500);
  return { bytes, nombre: documento.nombre };
}

// ── Verificación pública ─────────────────────────────────────────────────────

export type ResultadoVerificacion =
  | { encontrado: false }
  | { encontrado: true; valido: false }
  | {
      encontrado: true;
      valido: true;
      /** `false`: lo guardado ya no produce la huella del cierre. */
      integro: boolean;
      registro: {
        tipo: TipoSesionFirma;
        titulo: string;
        empresa: string;
        obra: string;
        fecha: string;
        cerradoEn: string;
        codigo: string;
        pdfSha256: string;
        firmas: { rut: string; en: string }[];
        negativas: number;
        desconocidas: number;
        faltantes: number;
      };
    };

const normalizarCodigo = (c: string) => c.replace(/[\s-]/g, "").toUpperCase();

/** Con el código impreso confirma el registro. Sin él no dice nada más que si existe. */
export async function verificarRegistro(id: string, codigo: string): Promise<ResultadoVerificacion> {
  const snap = /^[\w-]{1,64}$/.test(id) ? await sesiones().doc(id).get() : null;
  const s = snap?.exists ? ({ ...(snap.data() as SesionFirma), id }) : null;
  if (!s?.cierre || s.estado !== "cerrada") return { encontrado: false };
  const emitido = formatearCodigoVerificacion(s.cierre.contenidoHash);
  if (!hashesCoinciden(normalizarCodigo(codigo), normalizarCodigo(emitido))) return { encontrado: true, valido: false };
  const { pdf } = s.cierre;
  const [registros, sellado, adjunto] = await Promise.all([
    leerRegistros(id),
    leerArchivo(id, `sellado-${pdf.archivo}`, pdf.partes),
    s.documento ? leerArchivo(id, "documento", s.documento.partes) : null,
  ]);
  // «Íntegro» incluye los archivos: si falta o cambió el PDF, también se dice.
  const archivosBien = sellado !== null && sha256(sellado) === pdf.sha256
    && (!s.documento || (adjunto !== null && sha256(adjunto) === s.documento.sha256));
  return {
    encontrado: true,
    valido: true,
    integro: archivosBien && sha256(textoSellado(s, registros, s.cierre)) === s.cierre.contenidoHash,
    registro: {
      tipo: s.tipo, titulo: s.titulo, empresa: s.cierre.empresa.nombre, obra: s.proyectoNombre, fecha: s.fecha,
      cerradoEn: s.cierre.en, codigo: emitido, pdfSha256: s.cierre.pdf.sha256,
      firmas: registros.filter((r) => r.clase === "firma").map((r) => ({ rut: enmascararRut(r.rut), en: r.en })),
      negativas: s.cierre.totalNegativas,
      desconocidas: s.cierre.totalDesconocidas,
      faltantes: s.cierre.faltantes.length,
    },
  };
}
