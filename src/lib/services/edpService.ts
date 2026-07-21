import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Partida } from "@/types/core";
import { EstadoPago, LineaEDP } from "@/types/edp";

/**
 * Motor de Cobro: Lee el estado de las partidas y genera el borrador del EDP.
 * Esta función no persiste en base de datos, solo computa el borrador en memoria.
 */
export async function generarBorradorEDP(
  empresaId: string,
  proyectoId: string,
  fechaCorte: string,
  porcentajeRetencion: number,
  creadoPor: string,
): Promise<Omit<EstadoPago, "id">> {
  // 1. Determinar el Número de EDP (Secuencial básico leyendo el último)
  const edpRef = collection(db, "proyectos", proyectoId, "estados_de_pago");
  const qUltimoEDP = query(edpRef, orderBy("numeroEDP", "desc"), limit(1));
  const snapUltimo = await getDocs(qUltimoEDP);
  let numeroEDP = 1;
  if (!snapUltimo.empty) {
    numeroEDP = snapUltimo.docs[0].data().numeroEDP + 1;
  }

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

  // 3. Procesar las partidas y generar líneas de cobro
  partidasSnap.docs.forEach((d) => {
    const p = { id: d.id, ...d.data() } as Partida;

    const cantidadEjecutadaTotal = p.cantidadEjecutada || 0;
    const cantidadFacturadaHist = p.cantidadFacturada || 0;

    // Solo cobramos el delta (Avance del periodo)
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
        unidad: (p.unidad as any)?.codigo || String(p.unidad),
        precioUnitario: p.precioUnitario,
        cantidadTotal: p.cantidad,
        cantidadEjecutadaAnterior: cantidadFacturadaHist,
        cantidadEjecutadaPeriodo: cantidadEjecutadaPeriodo,
        cantidadAcumulada: cantidadFacturadaHist + cantidadEjecutadaPeriodo,
        montoCobrarPeriodo: montoCobrarPeriodo,
      });
    }
  });

  const montoRetencion = montoTotalBruto * (porcentajeRetencion / 100);
  const montoLiquidoAPagar = montoTotalBruto - montoRetencion;

  return {
    organizationId: empresaId,
    empresaId,
    proyectoId,
    numeroEDP,
    fechaCorte,
    montoTotalBruto,
    porcentajeRetencion,
    montoRetencion,
    montoLiquidoAPagar,
    estado: "BORRADOR",
    lineas,
    creadoPor,
    creadoEn: new Date().toISOString(),
  };
}

/**
 * Persiste el borrador generado en la base de datos de Firestore
 */
export async function guardarBorradorEDP(
  borrador: Omit<EstadoPago, "id">,
): Promise<string> {
  const edpRef = doc(
    collection(db, "proyectos", borrador.proyectoId, "estados_de_pago"),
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
 * Aprueba el EDP y Sella las cantidades (Actualiza cantidadFacturada en las Partidas)
 */
export async function aprobarEDP(
  empresaId: string,
  proyectoId: string,
  edpId: string,
  aprobadoPor: string,
): Promise<void> {
  const edpDocRef = doc(db, "proyectos", proyectoId, "estados_de_pago", edpId);

  const batch = writeBatch(db);

  // 1. Cambiar estado a APROBADO
  batch.update(edpDocRef, {
    estado: "APROBADO",
    aprobadoPor,
    aprobadoEn: new Date().toISOString(),
    _ts: serverTimestamp(),
  });

  // Nota: Para obtener las líneas, necesitamos leer el doc dentro de esta función,
  // o pasarlo como parámetro. Para garantizar atomicidad sin lectura cruzada, lo ideal es usar runTransaction,
  // pero el usuario especificó writeBatch. Como es una función servidora,
  // ejecutaremos una lectura simple y luego batch.

  const { getDoc } = await import("firebase/firestore");
  const edpSnap = await getDoc(edpDocRef);
  if (!edpSnap.exists()) throw new Error("EDP no encontrado");

  const edpData = edpSnap.data() as EstadoPago;

  if (edpData.estado !== "BORRADOR" && edpData.estado !== "EN_REVISION") {
    throw new Error("Solo se pueden aprobar EDPs en Borrador o Revisión");
  }

  // 1.5 Validación de Compliance Laboral (F30-1) - Hard Block
  if (edpData.subcontratoId) {
    const subSnap = await getDoc(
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

  // 2. Iterar las líneas del EDP y aumentar cantidadFacturada en cada partida (APU)
  const { increment } = await import("firebase/firestore");

  for (const linea of edpData.lineas) {
    const partidaRef = doc(
      db,
      "proyectos",
      proyectoId,
      "presupuesto_partidas",
      linea.partidaId,
    );
    batch.update(partidaRef, {
      cantidadFacturada: increment(linea.cantidadEjecutadaPeriodo),
      _ts: serverTimestamp(),
    });
  }

  // 3. Ejecutar actualización atómica
  await batch.commit();
}
