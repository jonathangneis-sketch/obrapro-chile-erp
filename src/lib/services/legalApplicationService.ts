import { legalRepository } from "@/lib/repositories/LegalRepository";
import { calcularDiasRestantes } from "@/lib/services/alertasVencimientoService";
import { auditLogService } from "@/lib/services/auditLogService";

/**
 * Estados que se consideran "cerrados" para las entidades legales con ciclo
 * de vida en `LegalRepository` (contratos, juicios, auditorías): una vez en
 * uno de estos estados, el registro no debe seguir editándose.
 *
 * `LegalRepository` no tipa `estado` como enum (es `string` suelto en todos
 * sus `updateXEstado`), así que esta lista es la única fuente de verdad de
 * qué cuenta como "terminal" hasta que se introduzca un tipo propio.
 */
const ESTADOS_TERMINALES = ["cerrado", "archivado", "anulado", "finalizado"];

function esEstadoTerminal(estado: unknown): boolean {
  return typeof estado === "string" && ESTADOS_TERMINALES.includes(estado.toLowerCase());
}

/**
 * Identidad de quien ejecuta el cambio, más el tenant sobre el que se ejecuta.
 *
 * Es un parámetro obligatorio y no opcional a propósito: si fuera opcional,
 * existiría una forma válida de expresar "cambiar el estado de un contrato sin
 * dejar rastro", y esa forma terminaría usándose. Al ser requerido, el
 * compilador impide que exista una escritura legal no auditable.
 *
 * `organizationId` viaja aquí porque `LegalRepository` no lo pide en sus
 * `updateXEstado` (opera por id de documento), pero la bitácora sí lo necesita:
 * vive bajo `organizaciones/{orgId}/audit_log`.
 */
export interface ContextoAuditoria {
  organizationId: string;
  /** uid de Firebase de quien ejecuta la acción. */
  uid: string;
  /** Rol de aplicación del usuario, si el llamador lo conoce. */
  rolUsuario?: string | null;
  /** Justificación libre del cambio, cuando la UI la solicita. */
  motivo?: string;
}

export interface GarantiaConVigencia {
  id: string;
  estado?: string;
  fechaVencimiento?: string;
  /** Estado real persistido, o "Vencida" si ya pasó la fecha y no se ha marcado. */
  estadoEfectivo: string;
  vencida: boolean;
  diasRestantes: number | null;
}

/**
 * Legal Application Service
 *
 * Responsabilidades:
 * - Encapsular las 3 reglas de negocio solicitadas para el módulo Legal,
 *   aplicadas sobre las entidades reales de `LegalRepository` (contratos,
 *   juicios, auditorías, garantías).
 * - Ocultar el repositorio a la capa de UI, siguiendo el mismo patrón que
 *   `AbastecimientoApplicationService`.
 *
 * ⚠️ NOTA IMPORTANTE (verificado 2026-08-13, ver reporte de esta sesión):
 * al momento de escribir esto, NINGUNA página de `src/app/dashboard/` importa
 * `LegalRepository` (0 resultados, no "10+" como se asumió al pedir este
 * archivo) — es un repositorio con métodos completos pero sin UI conectada
 * todavía. Además, el "expediente" que sí está en producción hoy
 * (`/proyectos/[id]/ejecucion/expediente-dom`, tipo `ExpedienteDOM`) NO usa
 * `LegalRepository`: usa `expedienteService.ts` + `estadoHerramientaService`,
 * un sistema de persistencia versionada completamente distinto, con sus
 * propios estados (`EN_PREPARACION`, `INGRESADO`, `EN_REVISION`, `OBSERVADO`,
 * `RESPONDIDO`, `APROBADO`, `RECHAZADO`, `DESISTIDO` — no "cerrado"/"archivado").
 * La regla de "expediente inmutable" de este service, por lo tanto, NO cubre
 * ese expediente real; queda documentada como TODO más abajo.
 *
 * ⚠️ SERVER-ONLY desde el cableado de auditoría (2026-08-13).
 * Los métodos de escritura registran en `auditLogService`, que persiste con el
 * Admin SDK porque `organizaciones/{orgId}/audit_log` está declarada
 * append-only en `firestore.rules` (`allow create: if false`) y excluida del
 * catch-all: una escritura de bitácora desde el navegador sería RECHAZADA por
 * Firestore, no solo poco confiable. Por eso este service debe invocarse desde
 * una ruta API, no desde un componente. Se marca ahora, que es gratis (tiene
 * cero consumidores), en vez de descubrirlo con una UI ya construida encima.
 * Nota honesta: `LegalRepository` sigue escribiendo con el SDK de cliente, así
 * que migrarlo a Admin SDK es trabajo pendiente aparte — este cableado no lo
 * resuelve, solo deja de empeorarlo.
 */
export class LegalApplicationService {
  /**
   * Deja constancia de un cambio de estado ya aplicado.
   *
   * El orden importa y es deliberado: primero se escribe el cambio, después la
   * bitácora. Registrar antes produciría evidencia de cambios que quizá nunca
   * ocurrieron, que es un defecto peor que un registro tardío.
   *
   * Como las dos escrituras van a SDKs distintos (cliente para el dato, Admin
   * para la bitácora) no hay transacción que las cubra. En vez de fingir
   * atomicidad, si la bitácora falla se lanza un error que dice explícitamente
   * que el cambio SÍ quedó aplicado: un operador puede reconciliar un estado
   * conocido, pero no puede reconciliar un error que le mintió sobre lo que
   * pasó.
   */
  private async registrarCambioEstado(
    entidad: string,
    entidadId: string,
    estadoAnterior: string,
    estadoNuevo: string,
    contexto: ContextoAuditoria,
  ): Promise<void> {
    try {
      await auditLogService.registrar({
        organizationId: contexto.organizationId,
        entidad,
        entidadId,
        accion: "estado_actualizado",
        realizadoPor: contexto.uid,
        rolUsuario: contexto.rolUsuario ?? null,
        valorAnterior: { estado: estadoAnterior },
        valorNuevo: { estado: estadoNuevo },
        motivo: contexto.motivo,
      });
    } catch (error) {
      throw new Error(
        `El cambio de estado de ${entidad} ${entidadId} ("${estadoAnterior}" → ` +
          `"${estadoNuevo}") SÍ se aplicó, pero NO pudo registrarse en la ` +
          `bitácora de auditoría. Verificar el registro antes de continuar.`,
        { cause: error },
      );
    }
  }

  /**
   * Regla de negocio 1 (aplicada a Contratos y Juicios — las entidades de
   * `LegalRepository` con `updateXEstado`; ver nota de clase sobre por qué no
   * cubre `ExpedienteDOM`): un registro en estado terminal no puede editarse.
   */
  async actualizarEstadoContrato(
    id: string,
    estadoActual: string,
    nuevoEstado: string,
    contexto: ContextoAuditoria,
  ): Promise<void> {
    if (esEstadoTerminal(estadoActual)) {
      throw new Error(
        `No se puede modificar el contrato ${id}: está en estado terminal "${estadoActual}".`,
      );
    }
    await legalRepository.updateContratoEstado(id, nuevoEstado);
    await this.registrarCambioEstado(
      "legal_contrato",
      id,
      estadoActual,
      nuevoEstado,
      contexto,
    );
  }

  async actualizarEstadoJuicio(
    id: string,
    estadoActual: string,
    nuevoEstado: string,
    contexto: ContextoAuditoria,
  ): Promise<void> {
    if (esEstadoTerminal(estadoActual)) {
      throw new Error(
        `No se puede modificar el juicio ${id}: está en estado terminal "${estadoActual}".`,
      );
    }
    await legalRepository.updateJuicioEstado(id, nuevoEstado);
    await this.registrarCambioEstado(
      "legal_juicio",
      id,
      estadoActual,
      nuevoEstado,
      contexto,
    );
  }

  async actualizarEstadoAuditoria(
    id: string,
    estadoActual: string,
    nuevoEstado: string,
    contexto: ContextoAuditoria,
  ): Promise<void> {
    if (esEstadoTerminal(estadoActual)) {
      throw new Error(
        `No se puede modificar la auditoría ${id}: está en estado terminal "${estadoActual}".`,
      );
    }
    await legalRepository.updateAuditoriaEstado(id, nuevoEstado);
    await this.registrarCambioEstado(
      "legal_auditoria",
      id,
      estadoActual,
      nuevoEstado,
      contexto,
    );
  }

  /**
   * Regla de negocio 2: vigencia automática de garantías vencidas.
   *
   * No escribe en Firestore en cada lectura (escribir en cada `list` sería un
   * side effect peligroso: reintentos, lecturas concurrentes o SSR re-render
   * dispararían escrituras redundantes sin ningún control de idempotencia).
   * En su lugar calcula un `estadoEfectivo` derivado, reutilizando
   * `calcularDiasRestantes` de `alertasVencimientoService.ts` (ya existente y
   * ya usado para las alertas), y lo entrega listo para pintar en la UI.
   */
  async listarGarantiasConVigencia(orgId: string): Promise<GarantiaConVigencia[]> {
    const garantias = await legalRepository.listGarantias<{
      estado?: string;
      fechaVencimiento?: string;
    }>(orgId);

    return garantias.map((g) => {
      if (!g.fechaVencimiento || g.estado === "Devuelta") {
        return {
          ...g,
          estadoEfectivo: g.estado ?? "Vigente",
          vencida: false,
          diasRestantes: null,
        };
      }
      const diasRestantes = calcularDiasRestantes(g.fechaVencimiento);
      const vencida = diasRestantes < 0;
      return {
        ...g,
        estadoEfectivo: vencida ? "Vencida" : (g.estado ?? "Vigente"),
        vencida,
        diasRestantes,
      };
    });
  }

  /**
   * Regla de negocio 3: las garantías no se eliminan, solo se "devuelven".
   *
   * `LegalRepository` nunca expuso un `deleteGarantia`: no hay borrado posible
   * hoy, por diseño. Este método es el único camino sancionado para cerrar
   * una garantía (equivalente a lo que antes se hacía llamando
   * `updateGarantiaEstado(id, "Devuelta")` directo).
   *
   * Es justamente por ser irreversible-por-diseño que la devolución se audita:
   * al no existir borrado, la bitácora es el único lugar donde queda quién
   * decidió cerrar el instrumento y cuándo.
   *
   * `estadoAnterior` es opcional porque el llamador no siempre tiene el estado
   * previo cargado; se registra `"desconocido"` antes que omitir el registro.
   */
  async devolverGarantia(
    garantiaId: string,
    contexto: ContextoAuditoria,
    estadoAnterior?: string,
  ): Promise<void> {
    await legalRepository.updateGarantia(garantiaId, { estado: "Devuelta" });
    await this.registrarCambioEstado(
      "legal_garantia",
      garantiaId,
      estadoAnterior ?? "desconocido",
      "Devuelta",
      contexto,
    );
  }
}

export const legalApplicationService = new LegalApplicationService();
