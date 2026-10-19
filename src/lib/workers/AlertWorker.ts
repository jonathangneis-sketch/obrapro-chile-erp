import { Timestamp } from "firebase/firestore";
import { Trabajador, SeguridadRRHH } from "@/types/rrhh";
import { Subcontrato } from "@/types/rrhh/subcontratos";

export class AlertWorker {
  /**
   * ⚠ NO IMPLEMENTADO (corregido oct-2026).
   *
   * Esta clase existen desde antes de que el producto cobrara. Antes de este
   * cambio se podía cablear a un cron y creer que funcionaba. No funcionaba, y
   * en tres niveles distintos:
   *
   *   1. **Las fuentes de datos devolvían `[]`.** `getTrabajadoresExtranjeros`,
   *      `getSubcontratosActivos` y `getSeguridadRRHHConEPP` eran `return []`
   *      con un comentario "Implementación real: query a Firestore". Los tres
   *      bucles se ejecutaban cero veces.
   *   2. **No había envío.** `sendVisaExpirationAlert`, `sendF30ExpirationAlert`
   *      y `sendEPPExpirationAlert` eran `console.log`. Ninguna alerta salía.
   *   3. **Organization hardcodeada.** Las revisiones de CPHS y de Ley Karin
   *      usaban `CPHSRepo.getCPHSActivos('org_1')` y
   *      `LeyKarinRepo.listDenuncias('org_1')` — un id fijo, de un entorno de
   *      pruebas. Si se hubiera cableado, habría alertado sobre una organización
   *      inventada.
   *
   * Además, `alertasEnviadas` nunca recibía nada, así que el resumen final
   * imprimía siempre "0 alertas enviadas".
   *
   * Todo eso se eliminó. La función ahora **lanza** en vez de reportar éxito:
   * cablearla a un cron debe fallar ruidosamente, no fingir que la empresa está
   * al día con sus vencimientos. Un falso "todo conforme" en materia de
   * Prevention de riesgos y documentos laborales es un riesgo legal, no un bug
   * de producto.
   *
   * `HealthCheckService` reporta este worker como `warning` mientras no tenga
   * ejecuciones registradas, así que el silencio también es visible.
   *
   * Para implementarlo de verdad hace falta:
   *   · Iterar por organización (el código es multi-tenant; nada puede usar un
   *     `organizationId` fijo).
   *   · Consultas reales en los repos de submodule,LEYKarin y CPHS.
   *   · Un emisor real — ya existe `src/app/api/email/enviar/route.ts`.
   *   · Deduplicación: sin ella, un cron reintentado avisa el mismo vencimiento
   *     N veces y el usuario deja de mirar las alertas.
   */
  static async checkExpirationsDaily(): Promise<void> {
    throw new Error(
      "AlertWorker.checkExpirationsDaily no está implementado. Ver el docblock de la clase: " +
        "las fuentes de datos y los envíos son stubs. No cablear a un cron hasta implementarlo.",
    );
  }

  private static calculateHoursSince(fecha: Timestamp): number {
    const diff = new Date().getTime() - fecha.toDate().getTime();
    return Math.floor(diff / (1000 * 60 * 60));
  }

  private static async getTrabajadoresExtranjeros(): Promise<Trabajador[]> {
    throw new Error("AlertWorker.getTrabajadoresExtranjeros: sin implementar.");
  }

  private static async getSubcontratosActivos(): Promise<Subcontrato[]> {
    throw new Error("AlertWorker.getSubcontratosActivos: sin implementar.");
  }

  private static async getSeguridadRRHHConEPP(): Promise<SeguridadRRHH[]> {
    throw new Error("AlertWorker.getSeguridadRRHHConEPP: sin implementar.");
  }

  private static calculateDaysRemaining(fecha: Timestamp): number {
    const diff = fecha.toDate().getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  private static calculateDaysSince(fecha: Timestamp): number {
    const diff = new Date().getTime() - fecha.toDate().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
}
