import { collection, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface HealthStatus {
  servicio: string;
  estado: 'ok' | 'error' | 'warning';
  ultimoEjecucion: string;
  errores24h: number;
}

export class HealthCheckService {
  /**
   * Obtiene estado de salud de todos los servicios
   */
  static async getSystemHealth(): Promise<HealthStatus[]> {
    const services = [
      { nombre: 'AlertWorker', filtro: 'alert_worker' },
      { nombre: 'PayrollWorker', filtro: 'payroll_worker' },
      { nombre: 'LREWorker', filtro: 'lre_worker' },
    ];

    return await Promise.all(
      services.map(async (service) => {
        const logs = await this.getLogsLast24h(service.filtro);
        const errors = logs.filter(log => log.tipo.includes('error')).length;
        const lastRun = logs[0]?.timestamp?.toDate().toLocaleString() || 'Nunca';

        return {
          servicio: service.nombre,
          estado: errors > 0 ? 'error' : 'ok',
          ultimoEjecucion: lastRun,
          errores24h: errors,
        };
      })
    );
  }

  private static async getLogsLast24h(filtro: string): Promise<any[]> {
    const logsRef = collection(db, 'logs');
    const q = query(
      logsRef,
      where('tipo', '>=', filtro),
      where('tipo', '<=', filtro + '\uf8ff'),
      where('timestamp', '>=', Timestamp.now().toMillis() - 24 * 60 * 60 * 1000)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      tipo: doc.data().tipo,
      timestamp: doc.data().timestamp,
      error: doc.data().error,
    }));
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
