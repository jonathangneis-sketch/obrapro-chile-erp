import {
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface HealthStatus {
  servicio: string;
  estado: "ok" | "error" | "warning";
  ultimoEjecucion: string;
  errores24h: number;
}

export class HealthCheckService {
  /**
   * Obtiene estado de salud de todos los servicios
   */
  static async getSystemHealth(): Promise<HealthStatus[]> {
    const services = [
      { nombre: "AlertWorker", filtro: "alert_worker" },
      { nombre: "PayrollWorker", filtro: "payroll_worker" },
      { nombre: "LREWorker", filtro: "lre_worker" },
    ];

    return await Promise.all(
      services.map(async (service) => {
        const logs = await this.getLogsLast24h(service.filtro);
        const errors = logs.filter((log) => log.tipo.includes("error")).length;
        const lastRun = logs[0]?.timestamp?.toDate().toLocaleString() || null;

        /**
         * "Nunca corrió" y "corrió bien" son estados OPUESTOS.
         *
         * Antes, sin logs de error daba `estado: 'ok'` — así que un worker
         * que jamás se había ejecutado reportaba saúde perfecta. Eso es
         * justamente el fallo que un monitor de salud debe esconder: si el
         * cron de nómina o de LRE deja de correr, nada se ve rojo y la
         * actualización del F29 o los documentos LRE dejan de producirse
         * semanas antes de que alguien entienda por qué.
         */
        const estado: HealthStatus["estado"] =
          errors > 0 ? "error" : lastRun === null ? "warning" : "ok";

        return {
          servicio: service.nombre,
          estado,
          ultimoEjecucion: lastRun ?? "Nunca",
          errores24h: errors,
        };
      }),
    );
  }

  private static async getLogsLast24h(filtro: string): Promise<
    Array<{
      tipo: string;
      timestamp?: { toDate(): Date };
      error?: unknown;
    }>
  > {
    const logsRef = collection(db, "logs");
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(logsRef, where("timestamp", ">=", yesterday));

    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((doc) => ({
        tipo: doc.data().tipo as unknown,
        timestamp: doc.data().timestamp as { toDate(): Date } | undefined,
        error: doc.data().error as unknown,
      }))
      .filter(
        (
          log,
        ): log is {
          tipo: string;
          timestamp: { toDate(): Date } | undefined;
          error: unknown;
        } =>
          typeof log.tipo === "string" && log.tipo.startsWith(filtro),
      );
  }

  /**
   * Obtiene métricas de uso del sistema
   */
  static async getSystemMetrics(): Promise<{
    totalTrabajadores: number;
    totalLiquidaciones: number;
    totalSubcontratos: number;
    documentsGenerated24h: number;
  }> {
    // Implementación real: queries a Firestore
    return {
      totalTrabajadores: 0,
      totalLiquidaciones: 0,
      totalSubcontratos: 0,
      documentsGenerated24h: 0,
    };
  }
}
