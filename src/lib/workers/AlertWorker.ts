import { Timestamp } from 'firebase/firestore';
import { Trabajador, SeguridadRRHH } from '@/types/rrhh';
import { Subcontrato } from '@/types/rrhh/subcontratos';
import { CPHSRepo } from '@/lib/repositories/CPHSRepo';
import { LeyKarinRepo } from '@/lib/repositories/LeyKarinRepo';

// Función para dormir entre reintentos
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Logging de alertas enviadas
async function logAlertSent(
  workerId: string,
  tipo: string,
  daysLeft: number,
  channel: 'email' | 'whatsapp' | 'push'
): Promise<void> {
  // Aquí iría el guardado en Firestore
  console.log(`Alerta enviada: ${workerId} - ${tipo} - ${daysLeft} días - ${channel}`);
}

// Logging de alertas fallidas
async function logAlertFailed(
  workerId: string,
  tipo: string,
  error: Error
): Promise<void> {
  console.error(`Alerta fallida: ${workerId} - ${tipo} - ${error.message}`);
}

// Envío con reintentos
async function sendAlertWithRetry(
  worker: Trabajador,
  tipo: string,
  daysLeft: number,
  sendFn: () => Promise<void>,
  maxRetries = 3
): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await sendFn();
      await logAlertSent(worker.id, tipo, daysLeft, 'email');
      return;
    } catch (error) {
      if (i === maxRetries - 1) {
        await logAlertFailed(worker.id, tipo, error as Error);
        throw error;
      }
      await sleep(1000 * (i + 1)); // Esperar 1s, 2s, 3s...
    }
  }
}

export class AlertWorker {
  /**
   * Revisa vencimientos diariamente y envía alertas
   */
  static async checkExpirationsDaily(): Promise<void> {
    const hoy = new Date();
    const alertasEnviadas: string[] = [];

    // Revisar visas de trabajadores extranjeros
    const trabajadoresExtranjeros = await this.getTrabajadoresExtranjeros();
    for (const worker of trabajadoresExtranjeros) {
      if ((worker as any).vencimientoVisa) {
        const diasRestantes = this.calculateDaysRemaining((worker as any).vencimientoVisa);
        if ([60, 30, 7].includes(diasRestantes)) {
          await sendAlertWithRetry(
            worker,
            'visa_vencimiento',
            diasRestantes,
            () => this.sendVisaExpirationAlert(worker, diasRestantes)
          );
        }
      }
    }

    // Revisar F30-1 de subcontratos
    const subcontratos = await this.getSubcontratosActivos();
    for (const sub of subcontratos) {
      if (sub.vencimientoF30_1) {
        // Asumiendo formato YYYY-MM-DD
        const f30Date = new Date(sub.vencimientoF30_1 + "T00:00:00Z");
        const f30Timestamp = Timestamp.fromDate(f30Date);
        const diasRestantes = this.calculateDaysRemaining(f30Timestamp);
        if ([30, 7].includes(diasRestantes)) {
          await this.sendF30ExpirationAlert(sub, diasRestantes);
        }
      }
    }

    // Revisar EPP por reposición
    const seguridadRRHH = await this.getSeguridadRRHHConEPP();
    for (const seg of seguridadRRHH) {
      if (seg.fechaEntregaEPP) {
        const diasDesdeEntrega = this.calculateDaysSince(seg.fechaEntregaEPP as Timestamp);
        if (diasDesdeEntrega >= 180) { // 6 meses de vida útil
          await this.sendEPPExpirationAlert(seg, 0);
        } else if (diasDesdeEntrega >= 165) { // 15 días antes de reposición
          await this.sendEPPExpirationAlert(seg, 15);
        }
      }
    }

    // Revisar CPHS (Cursos de 16h y Acta mensual)
    const cphsActivos = await CPHSRepo.getCPHSActivos('org_1'); // Mock orgId
    for (const cphs of cphsActivos) {
      // 1. Cursos
      for (const miembro of cphs.miembros) {
        if (miembro.cursoPrevencion.realizado && miembro.cursoPrevencion.fechaCurso) {
          const diasDesdeCurso = this.calculateDaysSince(miembro.cursoPrevencion.fechaCurso as Timestamp);
          const diasRestantesVigencia = (365 * 2) - diasDesdeCurso; // 2 años de vigencia
          if (diasRestantesVigencia <= 30 && diasRestantesVigencia > 0) {
            console.log(`Alerta CPHS: Curso por vencer en ${diasRestantesVigencia} días para ${miembro.nombre}`);
          }
        }
      }

      // 2. Acta Mensual
      const diaMes = hoy.getDate();
      if (diaMes >= 28) {
        const actas = await CPHSRepo.getActasPorCPHS(cphs.id);
        const actaDelMes = actas.find(a => {
          if (!a.fechaReunion) return false;
          const fecha = (a.fechaReunion as Timestamp).toDate();
          return fecha.getMonth() === hoy.getMonth() && fecha.getFullYear() === hoy.getFullYear();
        });

        if (!actaDelMes) {
          console.log(`Alerta CPHS: Acta mensual pendiente para CPHS ${cphs.id}`);
        }
      }
    }

    // Revisar Denuncias Ley Karin (Sin medidas en 48h)
    const denuncias = await LeyKarinRepo.listDenuncias('org_1'); // Mock orgId
    for (const denuncia of denuncias) {
      if (denuncia.estado === 'ingresada') {
        const horasDesdeDenuncia = this.calculateHoursSince(denuncia.fechaDenuncia);
        if (horasDesdeDenuncia >= 48 && !denuncia.medidasResguardo) {
          console.log(`URGENTE Ley Karin: Denuncia ${denuncia.id} lleva ${horasDesdeDenuncia}h sin medidas de resguardo.`);
        }
      }
    }

    console.log(`AlertWorker completado. Alertas enviadas: ${alertasEnviadas.length}`);
  }

  private static calculateHoursSince(fecha: Timestamp): number {
    const diff = new Date().getTime() - fecha.toDate().getTime();
    return Math.floor(diff / (1000 * 60 * 60));
  }

  private static async getTrabajadoresExtranjeros(): Promise<Trabajador[]> {
    // Implementación real: query a Firestore
    return [];
  }

  private static async getSubcontratosActivos(): Promise<Subcontrato[]> {
    // Implementación real: query a Firestore
    return [];
  }

  private static async getSeguridadRRHHConEPP(): Promise<SeguridadRRHH[]> {
    // Implementación real: query a Firestore
    return [];
  }

  private static calculateDaysRemaining(fecha: Timestamp): number {
    const diff = fecha.toDate().getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  private static calculateDaysSince(fecha: Timestamp): number {
    const diff = new Date().getTime() - fecha.toDate().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  private static async sendVisaExpirationAlert(
    worker: Trabajador,
    daysLeft: number
  ): Promise<void> {
    // Implementación real: enviar email/WhatsApp
    console.log(`Enviando alerta de visa a ${worker.nombres}: ${daysLeft} días`);
  }

  private static async sendF30ExpirationAlert(
    sub: Subcontrato,
    daysLeft: number
  ): Promise<void> {
    // Implementación real: enviar email
    console.log(`Enviando alerta de F30-1 a ${sub.razonSocial}: ${daysLeft} días`);
  }

  private static async sendEPPExpirationAlert(
    seg: SeguridadRRHH,
    daysLeft: number
  ): Promise<void> {
    // Implementación real: enviar notificación
    console.log(`Enviando alerta de EPP a trabajador ${seg.trabajadorId}: ${daysLeft} días`);
  }
}
