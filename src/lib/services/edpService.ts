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
): Promise<Omit<EstadoDePago, "id">> {
  // 1. Determinar el correlativo leyendo el último numeroEdp existente.
  const edpRef = collection(db, "proyectos", proyectoId, "estados_de_pago");
  const qUltimoEDP = query(edpRef, orderBy("numeroEdp", "desc"), limit(1));
  const snapUltimo = await getDocs(qUltimoEDP);
  let numeroEdp = 1;
  let ultimoCorte: string | undefined;
  if (!snapUltimo.empty) {
    numeroEdp = (snapUltimo.docs[0].data().numeroEdp ?? 0) + 1;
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

  // 3. Procesar las partidas y generar líneas de cobro (delta del periodo)
  partidasSnap.docs.forEach((d) => {
    const p = { id: d.id, ...d.data() } as Partida;

    const cantidadEjecutadaTotal = p.cantidadEjecutada || 0;
    const cantidadFacturadaHist = p.cantidadFacturada || 0;
    const cantidadEjecutadaPeriodo =
      cantidadEjecutadaTotal - cantidadFacturadaHist;

    // Tolerancia para flotantes
    if (cantidadEjecutadaPeriodo > 0.0001) {
      const montoCobrarPeriodo = cantidadEjecutadaPeriodo * p.precioUnitario;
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

  // El "bruto" de las líneas del itemizado es el monto neto (pre-IVA).
  const montoIvaCobrado = Math.round(montoTotalBruto * IVA_TASA);
  const montoTotalCobrado = montoTotalBruto + montoIvaCobrado;
  const montoRetencionGarantia = Math.round(
    montoTotalBruto * (porcentajeRetencion / 100),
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
    porcentajeAvanceAcumulado: 0,
    montoNetoCobrado: montoTotalBruto,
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
