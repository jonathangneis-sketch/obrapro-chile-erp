import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  writeBatch,
  increment,
  serverTimestamp,
  getDoc,
} from "firebase/firestore";
import { fechaISOChile } from "@/lib/utils/fechaChile";

/**
 * Servicio ligero para conectar Activos (maquinaria) con el Presupuesto Maestro.
 * - Registra un uso de equipo en `proyectos/{proyectoId}/activos_usos/{usoId}`
 * - Incrementa `costoIncurridoEquipos` y `costoIncurridoTotal` en la partida
 */
export const activosService = {
  /**
   * Registra el uso de una máquina en una partida del proyecto y actualiza costos.
   */
  async recordUsoEquipo(params: {
    orgId: string;
    proyectoId: string;
    partidaId: string;
    maquinariaId: string;
    horas: number;
    precioHora: number;
    quien?: string;
    imputado?: boolean;
    errorMessage?: string | null;
  }) {
    const { orgId, proyectoId, partidaId, maquinariaId, horas, precioHora, quien } = params;
    
    const { CostLedgerApplicationService } = await import(
      "@/lib/finance/application/CostLedgerApplicationService"
    );
    const { FirestoreCostLedgerRepository } = await import(
      "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository"
    );
    const { CostEntryType, CostEntryCategory, CostEntryOriginType } = await import(
      "@/lib/finance/domain/enums/CostLedgerTypes"
    );

    if (!Number.isFinite(horas) || horas <= 0) {
      throw new Error("Las horas de uso deben ser mayores a 0.");
    }
    if (!Number.isFinite(precioHora) || precioHora < 0) {
      throw new Error("El precio por hora no es válido.");
    }

    const monto = Math.round(horas * precioHora);
    const imputado = params.imputado !== false && precioHora > 0;

    // La partida debe existir ANTES de escribir en el ledger: el batch actualiza
    // su rollup con update() y fallaría tras haber creado el asiento contable.
    if (imputado) {
      const partidaSnap = await getDoc(
        doc(db, `proyectos/${proyectoId}/presupuesto_partidas`, partidaId),
      );
      if (!partidaSnap.exists()) {
        throw new Error("La partida seleccionada no existe en el presupuesto del proyecto.");
      }
    }

    const usoRef = doc(collection(db, `proyectos/${proyectoId}/activos_usos`));
    const usoId = usoRef.id;

    const uso = {
      id: usoId,
      partidaId,
      maquinariaId,
      horas,
      precioHora,
      monto: imputado ? monto : 0,
      quien: quien ?? null,
      imputado,
      errorMessage: params.errorMessage ?? null,
      creadoEn: serverTimestamp(),
    } as const;

    const batch = writeBatch(db);
    batch.set(usoRef, uso);

    if (imputado) {
      const repo = new FirestoreCostLedgerRepository();
      const appService = new CostLedgerApplicationService(repo);

      // FASE A: Dual-write al Cost Ledger
      const result = await appService.recordActualCost({
        orgId,
        obraId: proyectoId,
        origenId: usoId,
        origenTipo: CostEntryOriginType.USO_EQUIPO,
        categoria: CostEntryCategory.EQUIPOS,
        monto,
        partidaId,
        fecha: fechaISOChile(),
        creadoPor: quien || "sistema",
      });

      if (result.status === "CREATED") {
        // FASE A: Dual-write Rollup Legacy
        const partidaRef = doc(
          db,
          `proyectos/${proyectoId}/presupuesto_partidas`,
          partidaId,
        );
        batch.update(partidaRef, {
          costoIncurridoEquipos: increment(monto),
          costoIncurridoTotal: increment(monto),
        });
      }
    }

    await batch.commit();
  },
};

export default activosService;
