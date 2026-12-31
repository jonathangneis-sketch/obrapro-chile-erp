"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { ItemBodegaInput, TipoMovimiento, RecepcionOC } from "@/types/bodega";
import { assertAccesoProyecto, ROLES_BODEGA } from "@/lib/auth/assertAccesoProyecto";
import { fechaISOChile, sumarDiasISO } from "@/lib/utils/fechaChile";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { recalcularCostoPromedio } from "@/lib/domain/abastecimiento/costeoInventario";
import {
  ESTADOS_RECEPCIONABLES,
  registrarImputadoEnPartida,
  type ImputadoPorPartida,
  planificarRecepcion,
  type ItemOCRecepcionable,
} from "@/lib/domain/abastecimiento/recepcionOC";
import {
  analizarNovedadesRecepcion,
  excedentesSinCompletar,
  normalizarFolioGuia,
} from "@/lib/domain/abastecimiento/novedadesRecepcion";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { ejecutarMovimientoStock } from "@/lib/services/bodegaMovimientoStock";

const bodegaCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("bodega");
const movCol = (pid: string) => adminDb().collection("proyectos").doc(pid).collection("movimientosBodega");

/** Resultado de una recepción: permite a la UI informar lo que NO se imputó. */
export interface ResultadoRecepcionOC {
  movimientos: number;
  montoNeto: number;
  /** Avisos para el usuario (líneas sin partida, OC en moneda extranjera, etc.). */
  advertencias: string[];
}

/**
 * Patrón de retorno `{ ok, error }` (igual que `edpActions`): en producción
 * Next.js oculta el mensaje de cualquier `Error` lanzado por una Server Action
 * detrás de un texto genérico en inglés. Devolver el resultado estructurado
 * preserva el mensaje en español para pantalla sin exponer detalles técnicos.
 */
export type ResultadoBodega = { ok: true } | { ok: false; error: string };
export type ResultadoBodegaId = { ok: true; id: string } | { ok: false; error: string };
export type ResultadoBodegaRecepcion =
  | { ok: true; resultado: ResultadoRecepcionOC }
  | { ok: false; error: string };

function textoLimpio(v: unknown, max = 200): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t ? t.slice(0, max) : undefined;
}

function numeroNoNegativo(v: unknown, campo: string): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`"${campo}" debe ser un número mayor o igual a 0.`);
  }
  return n;
}

export async function crearItemBodegaAction(idToken: string, proyectoId: string, input: ItemBodegaInput): Promise<ResultadoBodegaId> {
  try {
    // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
    // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
    // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
    await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);

    // Whitelist de campos: antes se hacía `...input` con lo que mandara el
    // cliente, así que una llamada directa a la action podía escribir
    // `costoPromedio`, `stockImputado`, `organizationId` o cualquier otro campo
    // en la ficha. `stockActual` siempre parte en 0 (el stock solo se mueve con
    // movimientos auditados).
    const nombre = textoLimpio(input?.nombre);
    const unidad = textoLimpio(input?.unidad, 20);
    if (!nombre) throw new Error("Indica el nombre del material.");
    if (!unidad) throw new Error("Indica la unidad de medida.");
    const recursoId = textoLimpio(input?.recursoId);

    // Evitar fichas duplicadas: la recepción de OC empareja por recursoId o por
    // nombre exacto; dos fichas del mismo material parten el stock en dos.
    const dup = recursoId
      ? await bodegaCol(proyectoId).where("recursoId", "==", recursoId).limit(1).get()
      : await bodegaCol(proyectoId).where("nombre", "==", nombre).limit(1).get();
    if (!dup.empty) {
      throw new Error(`Ya existe un material "${nombre}" en esta bodega.`);
    }

    const docRef = await bodegaCol(proyectoId).add({
      proyectoId,
      nombre,
      unidad,
      stockActual: 0,
      stockCritico: numeroNoNegativo(input?.stockCritico ?? 0, "Stock crítico"),
      precioUnitarioRef: numeroNoNegativo(input?.precioUnitarioRef ?? 0, "Precio de referencia"),
      partidasVinculadas: Array.isArray(input?.partidasVinculadas)
        ? input.partidasVinculadas.filter((p): p is string => typeof p === "string")
        : [],
      ...(textoLimpio(input?.descripcion, 500) ? { descripcion: textoLimpio(input.descripcion, 500) } : {}),
      ...(textoLimpio(input?.categoria, 60) ? { categoria: textoLimpio(input.categoria, 60) } : {}),
      ...(recursoId ? { recursoId } : {}),
      ...(textoLimpio(input?.recursoCodigo, 40) ? { recursoCodigo: textoLimpio(input.recursoCodigo, 40) } : {}),
      creadoEn: FieldValue.serverTimestamp(),
      actualizadoEn: FieldValue.serverTimestamp(),
    });

    return { ok: true, id: docRef.id };
  } catch (err) {
    console.error("[crearItemBodegaAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo crear el ítem en bodega.") };
  }
}

export async function actualizarItemBodegaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  patch: Partial<
    Pick<
      ItemBodegaInput,
      "nombre" | "unidad" | "stockCritico" | "precioUnitarioRef" | "categoria" | "descripcion"
    >
  >,
): Promise<ResultadoBodega> {
  try {
    // Guard de tenancy (P0-2, 2026-08-13): antes se verificaba el token y se
    // DESCARTABA el resultado, sin comprobar que el proyecto fuera de la
    // organización del llamador. Ver src/lib/auth/assertAccesoProyecto.ts.
    await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);

    // Whitelist: antes el `patch` era `any` y se escribía completo, de modo que
    // se podía sobrescribir `stockActual` (saltándose el movimiento auditado y
    // el Cost Ledger) o `costoPromedio`.
    const limpio: Record<string, unknown> = {};
    if (patch?.nombre !== undefined) {
      const n = textoLimpio(patch.nombre);
      if (!n) throw new Error("El nombre no puede quedar vacío.");
      limpio.nombre = n;
    }
    if (patch?.unidad !== undefined) {
      const u = textoLimpio(patch.unidad, 20);
      if (!u) throw new Error("La unidad no puede quedar vacía.");
      limpio.unidad = u;
    }
    if (patch?.stockCritico !== undefined) limpio.stockCritico = numeroNoNegativo(patch.stockCritico, "Stock crítico");
    if (patch?.precioUnitarioRef !== undefined)
      limpio.precioUnitarioRef = numeroNoNegativo(patch.precioUnitarioRef, "Precio de referencia");
    if (patch?.categoria !== undefined) limpio.categoria = textoLimpio(patch.categoria, 60) ?? FieldValue.delete();
    if (patch?.descripcion !== undefined) limpio.descripcion = textoLimpio(patch.descripcion, 500) ?? FieldValue.delete();
    if (Object.keys(limpio).length === 0) return { ok: true };

    const ref = bodegaCol(proyectoId).doc(itemId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
    await ref.update({
      ...limpio,
      actualizadoEn: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    console.error("[actualizarItemBodegaAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo actualizar el ítem de bodega.") };
  }
}

export async function registrarEntradaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  cantidad: number,
  _responsableUid: string,
  responsableNombre: string,
  opts?: { ocId?: string; ocNumero?: string; observacion?: string }
): Promise<ResultadoBodega> {
  try {
    // Guard de tenancy (P0-2, 2026-08-13). La identidad del responsable sale del
    // token verificado, no del parámetro que manda el cliente.
    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);

    const snap = await bodegaCol(proyectoId).doc(itemId).get();
    if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
    const item = snap.data() as { nombre?: string };

    await ejecutarMovimientoStock(proyectoId, acceso.organizationId, {
      tipo: "ENTRADA",
      cantidad,
      itemId,
      itemNombre: item.nombre ?? "",
      responsableUid: acceso.uid,
      responsableNombre,
      ...opts,
    });
    return { ok: true };
  } catch (err) {
    console.error("[registrarEntradaAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo registrar la entrada en bodega.") };
  }
}

export async function registrarSalidaAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  cantidad: number,
  _responsableUid: string,
  responsableNombre: string,
  partidaId: string,
  partidaCodigo: string,
  observacion?: string
): Promise<ResultadoBodega> {
  try {
    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);

    const snap = await bodegaCol(proyectoId).doc(itemId).get();
    if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
    const item = snap.data() as { nombre?: string };

    await ejecutarMovimientoStock(proyectoId, acceso.organizationId, {
      tipo: "SALIDA",
      cantidad,
      itemId,
      itemNombre: item.nombre ?? "",
      responsableUid: acceso.uid,
      responsableNombre,
      partidaId: partidaId || undefined,
      partidaCodigo: partidaCodigo || undefined,
      observacion,
    });
    return { ok: true };
  } catch (err) {
    console.error("[registrarSalidaAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo registrar la salida de bodega.") };
  }
}

export async function registrarAjusteAction(
  idToken: string,
  proyectoId: string,
  itemId: string,
  nuevoStock: number,
  _responsableUid: string,
  responsableNombre: string,
  observacion?: string
): Promise<ResultadoBodega> {
  try {
    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);

    const snap = await bodegaCol(proyectoId).doc(itemId).get();
    if (!snap.exists) throw new Error("Ítem de bodega no encontrado");
    const item = snap.data() as { nombre?: string };

    await ejecutarMovimientoStock(proyectoId, acceso.organizationId, {
      tipo: "ENTRADA", // se recalcula dentro de la transacción según el delta real
      cantidad: 0,
      stockObjetivo: nuevoStock,
      itemId,
      itemNombre: item.nombre ?? "",
      responsableUid: acceso.uid,
      responsableNombre,
      observacion: observacion ?? `Ajuste de inventario → ${nuevoStock}`,
    });
    return { ok: true };
  } catch (err) {
    console.error("[registrarAjusteAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo ajustar el stock de bodega.") };
  }
}

/** Estado en memoria de un ítem de bodega durante una recepción. */
interface EstadoItemBodega {
  ref: FirebaseFirestore.DocumentReference;
  existe: boolean;
  stock: number;
  costoPromedio: number;
  precioUnitarioRef?: number;
  stockImputado: number;
  /** Stock con costo imputado, por partida (para trasladarlo si se consume en otra). */
  imputadoPorPartida: ImputadoPorPartida;
  nombre: string;
  unidad: string;
  recursoId?: string;
  recursoCodigo?: string;
  tocado: boolean;
}

export async function procesarRecepcionOCAction(
  idToken: string,
  proyectoId: string,
  recepcion: Omit<RecepcionOC, "fechaRecepcion">
): Promise<ResultadoBodegaRecepcion> {
  try {
    const resultado = await ejecutarRecepcionOC(idToken, proyectoId, recepcion);
    return { ok: true, resultado };
  } catch (err) {
    console.error("[procesarRecepcionOCAction]", err);
    return {
      ok: false,
      error: mensajeErrorUsuario(
        err,
        "No se pudo registrar la recepción. El stock no fue modificado.",
      ),
    };
  }
}

async function ejecutarRecepcionOC(
  idToken: string,
  proyectoId: string,
  recepcion: Omit<RecepcionOC, "fechaRecepcion">
): Promise<ResultadoRecepcionOC> {
  // Guard de tenancy (P0-2, 2026-08-13). El responsable sale del token.
  const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_BODEGA);
  const { ocId, items, observacion, responsableNombre } = recepcion;
  const responsableUid = acceso.uid;
  if (!ocId) throw new Error("Falta la orden de compra a recepcionar.");

  const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import("@/lib/finance/domain/enums/CostLedgerTypes");
  const { IdempotencyKey } = await import("@/lib/finance/domain/value-objects/IdempotencyKey");

  // ── TODO EN UNA TRANSACCIÓN (auditoría 2026-10) ────────────────────────────
  //
  // Antes la OC se leía fuera de la escritura y se aplicaba un `batch` simple:
  // dos recepciones simultáneas de la misma OC pasaban ambas la validación
  // contra el mismo `cantidadRecibidaAcumulada` y entraban el doble de stock.
  // Ahora la OC y las fichas de bodega se leen DENTRO de la transacción; si
  // otro usuario recibió entremedio, Firestore reintenta y la validación
  // falla con el saldo real.
  //
  // Validación contra la OC (P1-4, 2026-08-13): la action nunca confía en las
  // cantidades del cliente; solo se aceptan estados recepcionables, ítems de
  // la propia OC y cantidades <= lo pendiente. Esto es la pata de "Recepción"
  // del 3-way match (OC ↔ Recepción ↔ Factura).
  const ocRef = adminDb().collection("ordenes_compra").doc(ocId);
  const advertencias: string[] = [];
  let resumen = {
    ocNumero: "",
    proveedorNombre: "",
    condicionesPago: undefined as string | undefined,
    montoNeto: 0,
    esCLP: true,
    primerMovId: "",
    movimientos: 0,
    organizationId: acceso.organizationId,
  };

  await adminDb().runTransaction(async (tx) => {
    advertencias.length = 0;
    const ocSnap = await tx.get(ocRef);
    if (!ocSnap.exists) throw new Error("Orden de compra no encontrada.");
    const ocData = ocSnap.data() ?? {};

    // Anti-IDOR: la OC debe ser del proyecto validado (y el proyecto ya fue
    // validado contra la organización por `assertAccesoProyecto`).
    if (ocData.proyectoId !== proyectoId) {
      throw new Error("La orden de compra no pertenece a este proyecto.");
    }
    if (!(ESTADOS_RECEPCIONABLES as readonly string[]).includes(ocData.estado)) {
      throw new Error(
        `No se puede recepcionar una OC en estado "${ocData.estado}". Debe estar aprobada o enviada.`,
      );
    }

    const ocNumero = (ocData.numero as string) || recepcion.ocNumero;
    const itemsOC = (ocData.items ?? []) as ItemOCRecepcionable[];
    const porId = new Map(itemsOC.map((i) => [i.id, i]));
    const esCLP = (ocData.moneda ?? "CLP") === "CLP";

    // ── Guía de despacho y novedades (rechazos / excedentes) ────────────────
    // Lo que llegó y NO entra a bodega queda registrado con su motivo; nunca
    // suma stock ni costo. Con novedades, el folio de la guía es obligatorio.
    const folioGuia = normalizarFolioGuia(recepcion.guiaDespachoFolio);
    const analisis = analizarNovedadesRecepcion(itemsOC, recepcion.novedades ?? [], folioGuia);
    if (analisis.errores.length > 0) throw new Error(analisis.errores.join(" "));
    // La ruta de la foto la manda el cliente: solo se acepta dentro de la
    // carpeta de recepciones de ESTA organización y proyecto.
    const prefijoFoto = `obras/${acceso.organizationId}/${proyectoId}/recepciones/`;
    const guiaFotoRuta =
      typeof recepcion.guiaFotoRuta === "string" &&
      recepcion.guiaFotoRuta.startsWith(prefijoFoto) &&
      !recepcion.guiaFotoRuta.includes("..")
        ? recepcion.guiaFotoRuta
        : null;
    const registroRef = adminDb()
      .collection("proyectos")
      .doc(proyectoId)
      .collection("recepciones_oc")
      .doc();
    const registroBase = {
      ocId,
      ocNumero,
      proyectoId,
      organizationId: acceso.organizationId,
      folioGuia: folioGuia || null,
      guiaFotoRuta,
      novedades: analisis.novedades,
      observacion: textoLimpio(observacion, 500) ?? null,
      responsableUid,
      responsableNombre: textoLimpio(responsableNombre) ?? "",
      fecha: FieldValue.serverTimestamp(),
    };
    for (const n of analisis.novedades) {
      advertencias.push(
        n.tipo === "rechazo"
          ? `"${n.descripcion}": ${n.cantidad} ${n.unidad ?? ""} rechazado(s) (${n.detalle}); la línea sigue pendiente para reposición.`
          : `"${n.descripcion}": excedente de ${n.cantidad} ${n.unidad ?? ""} registrado; Compras decide si se devuelve o se emite una OC complementaria.`,
      );
    }

    const hayRecepcion = items.some((i) => Number(i.cantidadRecibida) > 0);
    if (!hayRecepcion) {
      if (analisis.novedades.length === 0) {
        throw new Error("Indica al menos una cantidad recibida mayor a 0.");
      }
      // Todo lo que llegó fue rechazado o es excedente: se registra la
      // novedad y la OC queda como estaba.
      tx.set(registroRef, { ...registroBase, lineas: [], montoNeto: 0, completa: false });
      resumen = {
        ocNumero,
        proveedorNombre: (ocData.proveedorNombre as string) || "Proveedor",
        condicionesPago: ocData.condicionesPago as string | undefined,
        montoNeto: 0,
        esCLP,
        primerMovId: "",
        movimientos: 0,
        organizationId: (ocData.organizationId as string) || acceso.organizationId,
      };
      return;
    }

    // Validación previa COMPLETA y aritmética del lote (suma duplicados).
    const plan = planificarRecepcion(
      itemsOC,
      items.map((i) => ({ itemOCId: i.itemOCId, cantidadRecibida: i.cantidadRecibida })),
      ocNumero,
    );
    const sinCompletar = excedentesSinCompletar(
      itemsOC,
      new Map(plan.lineas.map((l) => [l.itemOCId, l.cantidad])),
      analisis.novedades,
    );
    if (sinCompletar.length > 0) {
      throw new Error(
        `Hay excedente declarado sin recibir antes todo lo pendiente: ${sinCompletar.join(", ")}. Lo que falta por recibir entra como recepción normal.`,
      );
    }

    // ── Lecturas (todas antes de escribir) ──────────────────────────────────
    const estados = new Map<string, EstadoItemBodega>();
    const claveDe = (it: ItemOCRecepcionable) => (it.recursoId ? `r:${it.recursoId}` : `n:${it.descripcion}`);

    for (const l of plan.lineas) {
      const enOC = porId.get(l.itemOCId)!;
      const clave = claveDe(enOC);
      if (estados.has(clave)) continue;
      const q = enOC.recursoId
        ? bodegaCol(proyectoId).where("recursoId", "==", enOC.recursoId).limit(1)
        : bodegaCol(proyectoId).where("nombre", "==", enOC.descripcion).limit(1);
      const snap = await tx.get(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        const data = d.data();
        estados.set(clave, {
          ref: d.ref,
          existe: true,
          stock: Number(data.stockActual ?? 0),
          // Fichas anteriores al PPM: se parte del precio de referencia. Partir
          // de 0 valorizaría todo el stock histórico como si fuera gratis.
          costoPromedio: Number(data.costoPromedio ?? 0) || Number(data.precioUnitarioRef ?? 0),
          stockImputado: Number(data.stockImputado ?? 0),
          imputadoPorPartida: (data.imputadoPorPartida ?? {}) as ImputadoPorPartida,
          nombre: data.nombre ?? enOC.descripcion,
          unidad: data.unidad ?? enOC.unidad ?? "un",
          tocado: false,
        });
      } else {
        estados.set(clave, {
          ref: bodegaCol(proyectoId).doc(),
          existe: false,
          stock: 0,
          costoPromedio: 0,
          stockImputado: 0,
          imputadoPorPartida: {},
          nombre: enOC.descripcion,
          unidad: enOC.unidad ?? "un",
          recursoId: enOC.recursoId,
          recursoCodigo: enOC.recursoCodigo,
          tocado: false,
        });
      }
    }

    // Partidas referenciadas: si no existe, no se imputa (y se avisa) en vez de
    // fallar toda la recepción con NOT_FOUND ni dejar un asiento huérfano.
    const partidaIds = Array.from(
      new Set(plan.lineas.map((l) => porId.get(l.itemOCId)!.partidaId).filter((p): p is string => !!p)),
    );
    const partidasExisten = new Map<string, boolean>();
    for (const pid of partidaIds) {
      const ps = await tx.get(
        adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(pid),
      );
      partidasExisten.set(pid, ps.exists);
    }

    // ── Escrituras ──────────────────────────────────────────────────────────
    if (!esCLP) {
      advertencias.push(
        `La OC está en ${ocData.moneda}: el material ingresó a bodega, pero su costo NO se imputó al presupuesto ` +
          `(las partidas están en CLP y la OC no guarda tipo de cambio).`,
      );
    }

    const incrementosPartida = new Map<string, number>();
    let primerMovId = "";

    for (const l of plan.lineas) {
      const enOC = porId.get(l.itemOCId)!;
      const st = estados.get(claveDe(enOC))!;
      const stockAnterior = st.stock;

      // PPM con el costo NETO de descuento (antes se ignoraba el descuento y
      // el costo del inventario quedaba sobrevaluado). Solo en CLP.
      if (esCLP && l.costoUnitarioNeto > 0) {
        const ppm = recalcularCostoPromedio({
          stockActual: st.stock,
          costoPromedioActual: st.costoPromedio,
          cantidadEntrante: l.cantidad,
          costoUnitarioEntrante: l.costoUnitarioNeto,
        });
        st.costoPromedio = ppm.costoPromedio;
        st.precioUnitarioRef = Math.round(l.costoUnitarioNeto * 100) / 100;
      }
      st.stock = stockAnterior + l.cantidad;
      st.tocado = true;

      const movRef = movCol(proyectoId).doc();
      const movId = movRef.id;
      if (!primerMovId) primerMovId = movId;

      // ── Compromiso -> Incurrido en el Cost Ledger (Pasos 3-4) ────────────
      // La recepción en obra ES el hecho que reconoce el costo: se libera el
      // COMPROMETIDO (signo -1) y se registra el INCURRIDO (signo +1), con
      // idempotencyKey por movimiento. Solo si la línea tiene partida y la OC
      // está en CLP.
      let costoImputadoEnRecepcion = 0;
      if (esCLP && enOC.partidaId && l.montoNeto > 0) {
        if (partidasExisten.get(enOC.partidaId)) {
          const orgId = acceso.organizationId;
          const base = {
            orgId,
            obraId: proyectoId,
            partidaId: enOC.partidaId,
            categoria: CostEntryCategory.MATERIALES,
            monto: l.montoNeto,
            moneda: "CLP",
            origenTipo: CostEntryOriginType.RECEPCION,
            origenId: movId,
            origenNumero: ocNumero,
            fecha: fechaISOChile(),
            creadoPor: responsableUid,
          };
          for (const [tipo, signo] of [
            [CostEntryType.COMPROMETIDO, -1],
            [CostEntryType.INCURRIDO, 1],
          ] as const) {
            const idKey = IdempotencyKey.build({
              origenTipo: CostEntryOriginType.RECEPCION,
              origenId: movId,
              tipo,
              obraId: proyectoId,
              partidaId: enOC.partidaId,
              categoria: CostEntryCategory.MATERIALES,
            });
            const ledgerRef = adminDb()
              .collection("organizaciones")
              .doc(orgId)
              .collection("cost_ledger")
              .doc(idKey.value);
            tx.set(ledgerRef, {
              id: ledgerRef.id,
              ...base,
              tipo,
              signo,
              creadoEn: FieldValue.serverTimestamp(),
              idempotencyKey: idKey.value,
            });
          }
          incrementosPartida.set(
            enOC.partidaId,
            (incrementosPartida.get(enOC.partidaId) ?? 0) + l.montoNeto,
          );
          costoImputadoEnRecepcion = l.montoNeto;
          // Este stock ya tiene su costo en la partida: la salida no lo repite.
          st.stockImputado += l.cantidad;
          st.imputadoPorPartida = registrarImputadoEnPartida(
            st.imputadoPorPartida,
            enOC.partidaId,
            l.cantidad,
            l.montoNeto,
          );
        } else {
          advertencias.push(
            `"${enOC.descripcion}": la partida de la OC ya no existe en el presupuesto; no se imputó su costo.`,
          );
        }
      } else if (esCLP && !enOC.partidaId) {
        advertencias.push(
          `"${enOC.descripcion}": la OC no tiene partida; el costo se imputará cuando el material salga de bodega hacia una partida.`,
        );
      }

      tx.set(movRef, {
        proyectoId,
        itemId: st.ref.id,
        itemNombre: enOC.descripcion,
        tipo: "ENTRADA" as TipoMovimiento,
        cantidad: l.cantidad,
        stockAnterior,
        stockResultante: st.stock,
        ocId,
        ocNumero,
        responsableUid,
        responsableNombre,
        observacion: observacion ?? (folioGuia ? `Recepción OC ${ocNumero} · guía ${folioGuia}` : `Recepción OC ${ocNumero}`),
        costoImputado: costoImputadoEnRecepcion,
        fecha: FieldValue.serverTimestamp(),
      });
    }

    // Fichas de bodega: una sola escritura por ficha con los valores finales
    // (dos líneas de la OC pueden apuntar al mismo material).
    for (const st of estados.values()) {
      if (!st.tocado) continue;
      const comunes = {
        stockActual: st.stock,
        stockImputado: st.stockImputado,
        ...(Object.keys(st.imputadoPorPartida).length > 0
          ? { imputadoPorPartida: st.imputadoPorPartida }
          : {}),
        ocReferencia: ocId,
        ...(st.precioUnitarioRef !== undefined ? { precioUnitarioRef: st.precioUnitarioRef } : {}),
        ...(st.costoPromedio > 0 && esCLP ? { costoPromedio: st.costoPromedio } : {}),
        actualizadoEn: FieldValue.serverTimestamp(),
      };
      if (st.existe) {
        tx.update(st.ref, {
          ...comunes,
          ...(st.recursoId ? { recursoId: st.recursoId } : {}),
          ...(st.recursoCodigo ? { recursoCodigo: st.recursoCodigo } : {}),
        });
      } else {
        tx.set(st.ref, {
          proyectoId,
          ...(st.recursoId ? { recursoId: st.recursoId } : {}),
          ...(st.recursoCodigo ? { recursoCodigo: st.recursoCodigo } : {}),
          nombre: st.nombre,
          unidad: st.unidad,
          stockCritico: 0,
          precioUnitarioRef: 0,
          partidasVinculadas: [],
          creadoEn: FieldValue.serverTimestamp(),
          ...comunes,
        });
      }
    }

    // Rollup legacy por partida (una sola actualización por partida).
    for (const [pid, monto] of incrementosPartida) {
      tx.update(
        adminDb().collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(pid),
        {
          costoComprometido: FieldValue.increment(-monto),
          costoIncurridoMateriales: FieldValue.increment(monto),
          costoIncurridoTotal: FieldValue.increment(monto),
          actualizadoEn: FieldValue.serverTimestamp(),
        },
      );
    }

    // Registro de la recepción (traza de auditoría, solo servidor).
    tx.set(registroRef, {
      ...registroBase,
      lineas: plan.lineas,
      montoNeto: plan.montoNetoTotal,
      completa: plan.completa,
      primerMovimientoId: primerMovId,
    });

    // Acumulado por ítem y cierre de la OC solo si está completa.
    tx.update(ocRef, {
      items: plan.itemsActualizados,
      estado: plan.completa ? "RECEPCIONADA" : "RECEPCIONADA_PARCIAL",
      actualizadoEn: FieldValue.serverTimestamp(),
    });

    resumen = {
      ocNumero,
      proveedorNombre: (ocData.proveedorNombre as string) || "Proveedor",
      condicionesPago: ocData.condicionesPago as string | undefined,
      montoNeto: plan.montoNetoTotal,
      esCLP,
      primerMovId,
      movimientos: plan.lineas.length,
      organizationId: (ocData.organizationId as string) || acceso.organizationId,
    };
  });

  // ── AUTO-CREAR CUENTA POR PAGAR (CxP) — 2026-09-30 ────────────────────────
  //
  // Al recibir materiales la empresa contrae una obligación de pago. Se genera
  // una factura recibida "provisoria" en `finanzas_facturacion` por lo
  // efectivamente recibido (no toda la OC), vinculada a la OC vía `ocId`. Se
  // escribe DESPUÉS de la transacción: `finanzas_facturacion` es una colección
  // plana de la organización y, si falla, la recepción ya quedó registrada
  // (la CxP faltante es recuperable en la conciliación).
  // Solo OC en CLP: el monto de la CxP es en pesos.
  try {
    if (resumen.esCLP && resumen.montoNeto > 0) {
      const hoy = fechaISOChile();
      const diasVencimiento = parsearDiasVencimiento(resumen.condicionesPago);
      const vencimientoISO = sumarDiasISO(hoy, diasVencimiento);
      const iva = Math.round(resumen.montoNeto * IVA_TASA);

      await adminDb().collection("finanzas_facturacion").add({
        organizationId: resumen.organizationId,
        // Sufijo con el id del primer movimiento: dos recepciones parciales de
        // la misma OC el mismo día generaban el mismo número de documento.
        numeroFactura: `REC-${resumen.ocNumero}-${hoy.replace(/-/g, "")}-${resumen.primerMovId.slice(0, 4).toUpperCase()}`,
        entidad: resumen.proveedorNombre,
        tipo: "Recibida (Compra)",
        monto: resumen.montoNeto + iva,
        fechaEmision: hoy,
        fechaVencimiento: vencimientoISO,
        estado: "Pendiente",
        ocId,
        ocNumero: resumen.ocNumero,
        // CxP provisoria: no es un DTE del proveedor (ver FacturaFinanzas.origen).
        origen: "recepcion_oc",
        creadoEn: FieldValue.serverTimestamp(),
      });
    }
  } catch (err) {
    console.error("[procesarRecepcionOCAction] Error creando CxP automática:", err);
    advertencias.push(
      "La recepción quedó registrada, pero no se pudo crear la cuenta por pagar provisoria: créala en Finanzas → Facturación.",
    );
  }

  return {
    movimientos: resumen.movimientos,
    montoNeto: resumen.montoNeto,
    advertencias,
  };
}

/**
 * Extrae los días de vencimiento de las condiciones de pago de una OC.
 * Soporta formatos comunes: "30 días", "contado", "60 días", "contra entrega".
 * Si no puede parsear, asume 30 días (estándar en construcción chilena).
 */
function parsearDiasVencimiento(condiciones?: string): number {
  if (!condiciones) return 30;
  const lower = condiciones.toLowerCase().trim();
  if (lower === "contado" || lower === "contra entrega" || lower === "al contado") return 0;
  const match = lower.match(/(\d+)\s*d[ií]as?/);
  if (match) return parseInt(match[1], 10);
  return 30;
}
