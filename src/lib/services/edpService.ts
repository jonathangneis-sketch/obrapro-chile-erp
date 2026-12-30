import {
  collection,
  doc,
  getDocs,
  query,
  writeBatch,
  orderBy,
  limit,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Partida } from "@/types/core";
import { EstadoDePago } from "@/types/finanzas";

import {
  armarEdpDesdeAvance,
  corteDelEdpAnterior,
  EDP_PREVIOS_A_LEER,
  motivoBloqueoPorEdpAnterior,
  ultimoEdpVigente,
  type EdpPrevioLectura,
} from "@/lib/domain/finanzas/crearEdp";
import {
  mayorNumeroEdp,
  siguienteNumeroEdp,
} from "@/lib/domain/finanzas/correlativoEdp";
import { type ConfiguracionEconomica } from "@/lib/domain/economia";

/**
 * Retención de garantía pactada para la obra, tomada del último estado de pago
 * vigente (el porcentaje es contractual y no cambia entre un EDP y otro; los
 * anulados no cuentan). Devuelve
 * null si la obra todavía no tiene EDP o el último no la registra: en ese caso
 * la pantalla la pide, sin suponer un porcentaje.
 */
export async function obtenerRetencionPactada(
  proyectoId: string,
): Promise<number | null> {
  if (!proyectoId) return null;
  const snap = await getDocs(
    query(
      collection(db, "proyectos", proyectoId, "estados_de_pago"),
      orderBy("numeroEdp", "desc"),
      limit(EDP_PREVIOS_A_LEER),
    ),
  );
  // Un EDP anulado pudo nacer con la retención equivocada: se toma el último vigente.
  const ultimo = ultimoEdpVigente(snap.docs.map((d) => d.data() as EdpPrevioLectura & Record<string, unknown>));
  if (!ultimo) return null;
  const pct = Number(ultimo.porcentajeRetencionGarantia);
  return Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
}

/**
 * Motor de Cobro: Lee el estado de las partidas y genera el borrador del EDP
 * a partir del avance real del itemizado. Esta función no persiste en base
 * de datos, solo computa el borrador en memoria: sirve de vista previa. Para
 * crear el EDP se usa `crearEdpAction` (`src/app/actions/edpActions.ts`), que
 * rehace el cálculo en el servidor con las mismas reglas de dominio
 * (`lib/domain/finanzas/crearEdp.ts`) y asigna el número definitivo.
 *
 * ⚠ Unificado 4-ago-2026: antes construía un `EstadoPago` (campo `numeroEDP`)
 * que competía con `EstadoDePago` (campo `numeroEdp`) por la misma colección
 * — un EDP creado aquí podía desaparecer de la lista que muestra
 * `EstadosPagoView`, y viceversa. Ahora ambos flujos escriben el mismo tipo.
 */
export async function generarBorradorEDP(
  empresaId: string,
  proyectoId: string,
  fechaCorte: string,
  porcentajeRetencion: number,
  creadoPor: string,
  /**
   * Configuración económica vigente de la obra (la misma del presupuesto
   * maestro). Con ella el avance se cobra a PRECIO (CD + indirectos + GG +
   * imprevistos + utilidad). Si no se entrega, se busca; si no se puede leer,
   * el borrador queda a costo directo y sin `valorizacion` (visible en pantalla).
   */
  configEconomica?: ConfiguracionEconomica | null,
): Promise<Omit<EstadoDePago, "id">> {
  // 1. Último EDP: número tentativo del borrador (el definitivo lo asigna
  //    `crearEdpAction`, de forma atómica, al guardar) y bloqueo si sigue sin
  //    aprobar. La regla vive en el dominio: la misma que aplica el servidor.
  //    Los anulados cuentan para el número, pero no bloquean ni fijan el corte.
  const edpRef = collection(db, "proyectos", proyectoId, "estados_de_pago");
  const qUltimoEDP = query(edpRef, orderBy("numeroEdp", "desc"), limit(EDP_PREVIOS_A_LEER));
  const snapUltimo = await getDocs(qUltimoEDP);
  const previos: EdpPrevioLectura[] = snapUltimo.docs.map((d) => d.data());
  const mayor = previos[0] ?? null;
  const ultimo = ultimoEdpVigente(previos);
  const bloqueo = motivoBloqueoPorEdpAnterior(ultimo);
  if (bloqueo) throw new Error(bloqueo);

  // El EDP conserva el rastro de los partes cerrados que respaldan su avance.
  // La consulta queda limitada al proyecto; los borradores nunca respaldan cobro.
  const partesRef = collection(db, "proyectos", proyectoId, "partes_diarios");
  const partesSnap = await getDocs(
    query(partesRef, where("estado", "==", "cerrado")),
  );

  // 2. Leer todas las Partidas del Proyecto
  const partidasRef = collection(
    db,
    "proyectos",
    proyectoId,
    "presupuesto_partidas",
  );
  const partidasSnap = await getDocs(partidasRef);

  // Las líneas valen a costo directo (precio unitario del APU). El cobro al
  // mandante es a PRECIO: `armarEdpDesdeAvance` agrega la parte proporcional
  // del cierre si hay configuración económica.
  let config = configEconomica;
  if (config === undefined) {
    try {
      const { configuracionEconomicaService } = await import(
        "@/lib/services/configuracionEconomicaService"
      );
      config = await configuracionEconomicaService.getVigente(proyectoId);
    } catch {
      config = null;
    }
  }

  // 3. Líneas de cobro (delta del periodo), valorización y montos: dominio puro.
  return armarEdpDesdeAvance({
    organizationId: empresaId,
    projectId: proyectoId,
    numeroEdp: siguienteNumeroEdp(null, mayorNumeroEdp([mayor?.numeroEdp])),
    fechaCorte,
    fechaEmision: new Date().toISOString(),
    porcentajeRetencion,
    creadoPor,
    partidas: partidasSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Partida),
    partesDiarios: partesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    ultimoCorte: corteDelEdpAnterior(ultimo),
    config,
  });
}

/**
 * Persiste el borrador generado en la base de datos de Firestore.
 *
 * @deprecated Escribe desde el navegador, con el correlativo y los montos que
 * trae el borrador (sin validar el EDP anterior en el servidor ni numerar de
 * forma atómica). Usa `crearEdpAction` (`src/app/actions/edpActions.ts`), que
 * numera con un contador transaccional, valida el EDP anterior y recalcula los
 * montos en el servidor. Se conserva solo por compatibilidad con otros llamadores.
 */
export async function guardarBorradorEDP(
  borrador: Omit<EstadoDePago, "id">,
): Promise<string> {
  const edpRef = doc(
    collection(db, "proyectos", borrador.projectId, "estados_de_pago"),
  );
  const batch = writeBatch(db);

  batch.set(edpRef, {
    ...borrador,
    _ts: serverTimestamp(),
  });

  await batch.commit();
  return edpRef.id;
}

/**
 * Aprueba el EDP (avanza flujoEstado a "aprobado_mandante") y sella las
 * cantidades — actualiza `cantidadFacturada` en cada partida cobrada, y
 * bloquea la aprobación si el subcontratista no tiene su F30-1 al día
 * (Responsabilidad Solidaria, Ley 20.123). Solo aplica a EDPs que tienen
 * `lineas` (generados desde el itemizado) — un EDP manual sin líneas no
 * tiene partidas que sellar.
 *
 * @deprecated Corre en el navegador: depende solo de las reglas de Firestore y
 * no valida rol ni deja bitácora. La pantalla usa `avanzarFlujoEdpAction`
 * (`src/app/actions/edpFlujoActions.ts`), que hace lo mismo en el servidor.
 */
export async function aprobarEDP(
  proyectoId: string,
  edpId: string,
  aprobadoPor: string,
  /**
   * Cuenta por cobrar que nace de la aprobación. Se escribe en la MISMA
   * transacción (id determinista `edp_<proyecto>_<edp>`): antes se creaba
   * después, por separado, y si esa segunda escritura fallaba el EDP quedaba
   * aprobado sin cuenta por cobrar y ya no se podía reintentar.
   */
  cuentaPorCobrar?: Record<string, unknown>,
): Promise<void> {
  const { runTransaction, increment } = await import("firebase/firestore");

  await runTransaction(db, async (transaction) => {
    const edpDocRef = doc(
      db,
      "proyectos",
      proyectoId,
      "estados_de_pago",
      edpId,
    );
    const edpSnap = await transaction.get(edpDocRef);

    if (!edpSnap.exists()) throw new Error("EDP no encontrado");
    const edpData = edpSnap.data() as EstadoDePago;

    const flujoActual = edpData.flujoEstado ?? "borrador";
    if (flujoActual !== "borrador" && flujoActual !== "enviado") {
      throw new Error("Solo se pueden aprobar EDPs en Borrador o Enviado");
    }

    // Validación de Compliance Laboral (F30-1) — Hard Block.
    if (edpData.subcontratoId) {
      const subSnap = await transaction.get(
        doc(db, "proyectos", proyectoId, "subcontratos", edpData.subcontratoId),
      );
      if (subSnap.exists()) {
        const subData = subSnap.data();
        if (!subData.tieneF30_1AlDia) {
          throw new Error(
            "ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. Pago bloqueado por Responsabilidad Solidaria.",
          );
        }
      }
    }

    // --- Fin de lecturas, inicio de escrituras ---

    transaction.update(edpDocRef, {
      flujoEstado: "aprobado_mandante",
      aprobadoPor,
      aprobadoEn: new Date().toISOString(),
      _ts: serverTimestamp(),
    });

    if (cuentaPorCobrar) {
      transaction.set(
        doc(db, "cuentas_por_cobrar", `edp_${proyectoId}_${edpId}`),
        { ...cuentaPorCobrar, _ts: serverTimestamp() },
      );
    }

    for (const linea of edpData.lineas ?? []) {
      const partidaRef = doc(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        linea.partidaId,
      );
      transaction.update(partidaRef, {
        cantidadFacturada: increment(linea.cantidadEjecutadaPeriodo),
        _ts: serverTimestamp(),
      });
    }
  });
}
