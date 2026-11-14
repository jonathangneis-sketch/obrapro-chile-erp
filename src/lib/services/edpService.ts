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
import { LineaEDP } from "@/types/edp";

import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import {
  calcularCierreFinanciero,
  valorizarAvance,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";

/**
 * Retención de garantía pactada para la obra, tomada del último estado de pago
 * (el porcentaje es contractual y no cambia entre un EDP y otro). Devuelve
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
      limit(1),
    ),
  );
  if (snap.empty) return null;
  const pct = Number(snap.docs[0].data().porcentajeRetencionGarantia);
  return Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
}

/**
 * Motor de Cobro: Lee el estado de las partidas y genera el borrador del EDP
 * a partir del avance real del itemizado. Esta función no persiste en base
 * de datos, solo computa el borrador en memoria.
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
  // 1. Determinar el correlativo leyendo el último numeroEdp existente.
  const edpRef = collection(db, "proyectos", proyectoId, "estados_de_pago");
  const qUltimoEDP = query(edpRef, orderBy("numeroEdp", "desc"), limit(1));
  const snapUltimo = await getDocs(qUltimoEDP);
  let numeroEdp = 1;
  let ultimoCorte: string | undefined;
  if (!snapUltimo.empty) {
    const ultimo = snapUltimo.docs[0].data();
    // Las cantidades se sellan como facturadas al APROBAR. Si el último EDP
    // sigue pendiente, un borrador nuevo volvería a cobrar el mismo avance.
    const pendiente = ultimo.flujoEstado === "borrador" || ultimo.flujoEstado === "enviado";
    if (pendiente && Array.isArray(ultimo.lineas) && ultimo.lineas.length > 0) {
      throw new Error(
        `El estado de pago N° ${ultimo.numeroEdp} todavía no está aprobado por el mandante. ` +
          "Apruébalo (o elimínalo) antes de generar uno nuevo: si no, el mismo avance se cobraría dos veces.",
      );
    }
    numeroEdp = (ultimo.numeroEdp ?? 0) + 1;
    const corte = snapUltimo.docs[0].data().fechaCorte;
    if (typeof corte === "string") ultimoCorte = corte;
  }

  // El EDP conserva el rastro de los partes cerrados que respaldan su avance.
  // La consulta queda limitada al proyecto; los borradores nunca respaldan cobro.
  const partesRef = collection(db, "proyectos", proyectoId, "partes_diarios");
  const partesSnap = await getDocs(
    query(partesRef, where("estado", "==", "cerrado")),
  );
  const referencias = partesSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        fecha: typeof data.fecha === "string" ? data.fecha : d.id,
        numero: data.numero,
        estado: data.estado,
      };
    })
    .filter(
      (p): p is { fecha: string; numero: number; estado: string } =>
        p.estado === "cerrado" &&
        p.fecha <= fechaCorte &&
        (!ultimoCorte || p.fecha > ultimoCorte) &&
        Number.isInteger(p.numero),
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(({ fecha, numero }) => ({ fecha, numero }));
  const desdeRespaldo = ultimoCorte
    ? new Date(new Date(`${ultimoCorte}T00:00:00.000Z`).getTime() + 86_400_000)
        .toISOString()
        .slice(0, 10)
    : (referencias[0]?.fecha ?? fechaCorte);

  // 2. Leer todas las Partidas del Proyecto
  const partidasRef = collection(
    db,
    "proyectos",
    proyectoId,
    "presupuesto_partidas",
  );
  const partidasSnap = await getDocs(partidasRef);

  const lineas: LineaEDP[] = [];
  let montoTotalBruto = 0;
  let costoDirectoPresupuesto = 0;
  let costoDirectoEjecutado = 0;

  // 3. Procesar las partidas y generar líneas de cobro (delta del periodo)
  partidasSnap.docs.forEach((d) => {
    const p = { id: d.id, ...d.data() } as Partida;
    costoDirectoPresupuesto += (Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0);

    const cantidadEjecutadaTotal = p.cantidadEjecutada || 0;
    costoDirectoEjecutado +=
      Math.min(cantidadEjecutadaTotal, Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0);
    const cantidadFacturadaHist = p.cantidadFacturada || 0;
    const cantidadEjecutadaPeriodo =
      cantidadEjecutadaTotal - cantidadFacturadaHist;

    // Tolerancia para flotantes
    if (cantidadEjecutadaPeriodo > 0.0001) {
      // CLP sin decimales: cada línea se redondea para que la suma cuadre con
      // la factura (que también lista las líneas redondeadas).
      const montoCobrarPeriodo = Math.round(cantidadEjecutadaPeriodo * p.precioUnitario);
      montoTotalBruto += montoCobrarPeriodo;

      lineas.push({
        partidaId: p.id,
        codigoPartida: p.codigo,
        descripcionPartida: p.descripcion,
        unidad:
          (p.unidad as unknown as { codigo?: string })?.codigo ||
          String(p.unidad),
        precioUnitario: p.precioUnitario,
        cantidadTotal: p.cantidad,
        cantidadEjecutadaAnterior: cantidadFacturadaHist,
        cantidadEjecutadaPeriodo,
        cantidadAcumulada: cantidadFacturadaHist + cantidadEjecutadaPeriodo,
        montoCobrarPeriodo,
      });
    }
  });

  // Las líneas valen a costo directo (precio unitario del APU). El cobro al
  // mandante es a PRECIO: se agrega la parte proporcional del cierre.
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
  const valorizacion = config
    ? valorizarAvance(
        montoTotalBruto,
        calcularCierreFinanciero(costoDirectoPresupuesto, config),
      )
    : undefined;
  const montoNeto = valorizacion?.neto ?? montoTotalBruto;

  const montoIvaCobrado = Math.round(montoNeto * IVA_TASA);
  const montoTotalCobrado = montoNeto + montoIvaCobrado;
  const montoRetencionGarantia = Math.round(
    montoNeto * (porcentajeRetencion / 100),
  );
  const montoLiquidoAPagar = montoTotalCobrado - montoRetencionGarantia;

  return {
    organizationId: empresaId,
    projectId: proyectoId,
    numeroEdp,
    nombreCorto: `EDP N° ${numeroEdp}`,
    fechaCorte,
    fechaEmision: new Date().toISOString(),
    lineas,
    respaldoPartesDiarios: {
      desde: desdeRespaldo,
      hasta: fechaCorte,
      cantidad: referencias.length,
      referencias,
    },
    montoTotalBruto,
    ...(valorizacion ? { valorizacion } : {}),
    porcentajeAvanceAcumulado:
      costoDirectoPresupuesto > 0
        ? Math.round((costoDirectoEjecutado / costoDirectoPresupuesto) * 1000) / 10
        : 0,
    montoNetoCobrado: montoNeto,
    montoIvaCobrado,
    montoTotalCobrado,
    porcentajeRetencionGarantia: porcentajeRetencion,
    montoRetencionGarantia,
    montoLiquidoAPagar,
    facturado: false,
    estadoPago: "pendiente",
    flujoEstado: "borrador",
    creadoPor,
  };
}

/**
 * Persiste el borrador generado en la base de datos de Firestore.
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
