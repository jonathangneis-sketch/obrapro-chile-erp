"use server";

import { FieldValue, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { assertAccesoProyecto, type AccesoProyecto } from "@/lib/auth/assertAccesoProyecto";
import { CONFIGURACION_ECONOMICA_DEFAULT, type ConfiguracionEconomica } from "@/lib/domain/economia";
import { mayorNumeroEdp, siguienteNumeroEdp } from "@/lib/domain/finanzas/correlativoEdp";
import {
  armarEdpDesdeAvance,
  armarEdpManual,
  corteDelEdpAnterior,
  fechasPartesEnBorradorDelPeriodo,
  PartesEnBorradorError,
  motivoBloqueoPorEdpAnterior,
  validarSolicitudEdp,
  type EdpNuevo,
  type EdpPrevioLectura,
  type EntradaCrearEdp,
  type ParteDiarioLectura,
  type SolicitudEdp,
} from "@/lib/domain/finanzas/crearEdp";
import type { Partida } from "@/types/core";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

/**
 * Quién puede crear un estado de pago: quienes ya llegan a la pantalla de EDP
 * de la obra (administración, gerencia, jefatura de terreno, presupuesto) más
 * Contabilidad. Quedan fuera por definición ITO, Cliente y Subcontratista (solo
 * lectura), RRHH y Bodega. Además se rechaza el rol de tenancy `lector`.
 */
const ROLES_CREAR_EDP = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "CONTADOR",
] as const;

const ERROR_GENERICO = "No se pudo crear el estado de pago. No se guardó nada — inténtalo de nuevo.";

export type CrearEdpResultado =
  | { ok: true; id: string; edp: EdpNuevo }
  | {
      ok: false;
      error: string;
      /**
       * Solo cuando el EDP se detuvo por partes diarios sin cerrar con avance:
       * la pantalla puede mostrar el aviso y reenviar con `confirmarConBorradores`.
       */
      partesEnBorrador?: { cantidad: number; fechas: string[] };
    };

type Db = ReturnType<typeof adminDb>;

/**
 * Arma el EDP con el número ya asignado. Corre DENTRO de la transacción (puede
 * volver a leer) y puede ejecutarse más de una vez si Firestore reintenta.
 */
type Armador = (
  tx: Transaction,
  numeroEdp: number,
  ultimo: EdpPrevioLectura | null,
) => Promise<EdpNuevo>;

/**
 * Configuración económica vigente de la obra: proyecto → global → semilla,
 * igual que `configuracionEconomicaService.getVigente`. La comparten el EDP
 * manual y el de avance para que ambos apliquen el mismo IVA.
 */
async function leerConfiguracionEconomica(
  db: Db,
  proyectoRef: DocumentReference,
): Promise<ConfiguracionEconomica> {
  const propia = await proyectoRef.collection("configuracion").doc("economica").get();
  if (propia.exists) return propia.data() as ConfiguracionEconomica;
  const global = await db.collection("configuracion_economica").doc("global").get();
  return global.exists ? (global.data() as ConfiguracionEconomica) : CONFIGURACION_ECONOMICA_DEFAULT;
}

/**
 * EDP de monto manual: el neto es dato del usuario; IVA, total, retención y
 * líquido los calcula `calcularMontosEdp`. El IVA sigue la configuración
 * económica de la obra (una obra exenta, `ivaPct: 0`, no cobra IVA), igual que
 * el EDP por avance: antes el manual cobraba 19% siempre.
 */
async function armadorManual(
  db: Db,
  proyectoRef: DocumentReference,
  solicitud: Extract<SolicitudEdp, { origen: "manual" }>,
  acceso: AccesoProyecto,
): Promise<Armador> {
  const config = await leerConfiguracionEconomica(db, proyectoRef);
  const afectaIva = config.ivaPct > 0;
  return async (_tx, numeroEdp) =>
    armarEdpManual({
      organizationId: acceso.organizationId,
      projectId: proyectoRef.id,
      numeroEdp,
      nombreCorto: solicitud.nombreCorto,
      fechaCorte: solicitud.fechaCorte,
      fechaEmision: solicitud.fechaEmision,
      porcentajeAvanceAcumulado: solicitud.porcentajeAvanceAcumulado,
      montoNetoCobrado: solicitud.montoNetoCobrado,
      porcentajeRetencionGarantia: solicitud.porcentajeRetencionGarantia,
      mandanteId: solicitud.mandanteId,
      creadoPor: acceso.uid,
      afectaIva,
    });
}

/**
 * EDP valorizado desde el avance físico. Lo que respalda el cobro sin decidirlo
 * (partes diarios cerrados y configuración económica: proyecto → global →
 * semilla, igual que `configuracionEconomicaService.getVigente`) se lee ANTES
 * de la transacción para no bloquear esos documentos ni repetir la lectura en
 * cada reintento. Las partidas, que sí deciden el cobro, se leen dentro.
 */
async function armadorAvance(
  db: Db,
  proyectoRef: DocumentReference,
  solicitud: Extract<SolicitudEdp, { origen: "avance" }>,
  acceso: AccesoProyecto,
): Promise<Armador> {
  const [partesSnap, config] = await Promise.all([
    // Todos los partes: los cerrados respaldan el cobro; los demás (borrador,
    // sin campo `estado` al guardarse) solo sirven para avisar.
    proyectoRef.collection("partes_diarios").get(),
    leerConfiguracionEconomica(db, proyectoRef),
  ]);
  const todosLosPartes: ParteDiarioLectura[] = partesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const partesDiarios = todosLosPartes.filter((p) => p.estado === "cerrado");

  return async (tx, numeroEdp, ultimo) => {
    // El avance de un parte se suma a la partida al guardarlo (no al cerrarlo):
    // si el período tiene partes sin cerrar con avance, ese avance ya se
    // cobraría. Se detiene salvo confirmación explícita de la persona.
    if (!solicitud.confirmarConBorradores) {
      const fechas = fechasPartesEnBorradorDelPeriodo(
        todosLosPartes,
        solicitud.fechaCorte,
        corteDelEdpAnterior(ultimo),
      );
      if (fechas.length > 0) throw new PartesEnBorradorError(fechas);
    }
    // Las partidas se leen en la misma transacción que el EDP anterior: al
    // aprobar un EDP se sellan sus cantidades facturadas, y leer ambos juntos
    // impide cobrar de nuevo un avance recién aprobado.
    const partidasSnap = await tx.get(proyectoRef.collection("presupuesto_partidas"));
    return armarEdpDesdeAvance({
      organizationId: acceso.organizationId,
      projectId: proyectoRef.id,
      numeroEdp,
      fechaCorte: solicitud.fechaCorte,
      // Fecha calendario de Chile (YYYY-MM-DD, igual que el EDP manual): con
      // `toISOString()` (UTC) un EDP creado el 31-ene a las 22:00 quedaba del
      // 1-feb y su IVA caía en el F29 de febrero.
      fechaEmision: fechaISOChile(),
      porcentajeRetencion: solicitud.porcentajeRetencionGarantia,
      creadoPor: acceso.uid,
      partidas: partidasSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Partida),
      partesDiarios,
      ultimoCorte: corteDelEdpAnterior(ultimo),
      config,
    });
  };
}

/**
 * Crea un estado de pago (EDP): ÚNICO camino de creación, usado por el asistente
 * «Generar desde avance» y por el formulario de monto manual.
 *
 * En UNA transacción (Admin SDK):
 *  1. numera con el contador `proyectos/{id}/contadores/edp`, nunca por debajo
 *     del mayor `numeroEdp` existente (siembra el contador si falta o quedó
 *     atrás): dos creaciones simultáneas no reciben el mismo número;
 *  2. rechaza si el EDP anterior sigue sin aprobar (misma regla que el borrador
 *     del navegador: si no, el mismo avance se cobraría dos veces);
 *  3. en «avance», se detiene si hay partes diarios del período sin cerrar con
 *     avance cargado (ese avance ya cuenta en la partida) salvo que llegue
 *     `confirmarConBorradores`;
 *  4. recalcula todo en el servidor: en «avance» líneas y neto salen de las
 *     partidas de la obra; en «manual» solo el neto es dato del usuario. IVA,
 *     total, retención y líquido siempre salen de `calcularMontosEdp`;
 *  5. escribe el EDP con los mismos campos y estados que ya leen `edpService`,
 *     `EstadosPagoView`, la facturación DTE y `FinanzasRepository`.
 *
 * Del cliente solo se aceptan los campos de `EntradaCrearEdp`: organización,
 * autor, estado y montos derivados los pone el servidor. Responde `{ ok, error }`
 * (con mensaje ya apto para pantalla) en vez de lanzar: en producción Next.js
 * oculta el texto de los errores lanzados por una Server Action.
 */
export async function crearEdpAction(
  idToken: string,
  proyectoId: string,
  entrada: EntradaCrearEdp,
): Promise<CrearEdpResultado> {
  try {
    // Guard de tenancy: token válido, proyecto de la organización del llamador
    // y rol habilitado. Ver src/lib/auth/assertAccesoProyecto.ts.
    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_CREAR_EDP);
    if (acceso.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }
    const solicitud = validarSolicitudEdp(entrada);

    const db = adminDb();
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const edpCol = proyectoRef.collection("estados_de_pago");
    const contadorRef = proyectoRef.collection("contadores").doc("edp");
    const edpRef = edpCol.doc();
    const armar =
      solicitud.origen === "avance"
        ? await armadorAvance(db, proyectoRef, solicitud, acceso)
        : await armadorManual(db, proyectoRef, solicitud, acceso);

    const edp = await db.runTransaction(async (tx) => {
      // Lecturas (todas antes de escribir). El contador y el EDP de mayor
      // número se leen DENTRO de la transacción: si otra creación confirma
      // entre medio, Firestore reintenta esta función con los datos nuevos.
      const contadorSnap = await tx.get(contadorRef);
      const ultimoSnap = await tx.get(edpCol.orderBy("numeroEdp", "desc").limit(1));
      const ultimo = ultimoSnap.empty ? null : ultimoSnap.docs[0].data();

      const bloqueo = motivoBloqueoPorEdpAnterior(ultimo);
      if (bloqueo) throw new Error(bloqueo);

      const numeroEdp = siguienteNumeroEdp(
        contadorSnap.exists ? contadorSnap.data() : null,
        mayorNumeroEdp([ultimo?.numeroEdp]),
      );
      const nuevo = await armar(tx, numeroEdp, ultimo);

      // Escrituras: el contador y el EDP se confirman juntos o ninguno.
      tx.set(contadorRef, { ultimo: numeroEdp, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
      tx.set(edpRef, sinUndefined({ ...nuevo, _ts: FieldValue.serverTimestamp() }));
      return nuevo;
    });

    return { ok: true, id: edpRef.id, edp };
  } catch (err) {
    if (err instanceof PartesEnBorradorError) {
      return {
        ok: false,
        error: err.message,
        partesEnBorrador: { cantidad: err.fechas.length, fechas: [...err.fechas] },
      };
    }
    console.error("[crearEdpAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, ERROR_GENERICO) };
  }
}
