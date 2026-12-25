import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import {
  HRRepository,
  type RegistroAsistenciaInput,
} from "@/lib/repositories/HRRepository";
import { AsistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import type { Trabajador } from "@/types/rrhh";
import type {
  AsistenciaDiaria,
  LiquidacionSueldo,
} from "@/lib/domain/hr/remuneracionesTypes";
import type { ResumenJornada } from "@/types/asistencia";
import {
  conciliarJornada,
  resumirConciliacion,
  resumirPeriodoParaLiquidacion,
  type JornadaConciliada,
  type JornadaManual,
  type JornadaMarcada,
  type DiaJornadaPeriodo,
  type ResumenPeriodoAsistencia,
} from "@/lib/domain/hr/conciliacionJornada";
import type { User } from "firebase/auth";

// ─── Conciliación marcaje ↔ asistencia (gap G-02) ────────────────────────────

/** Fila del panel: la conciliación de un trabajador más ambos lados en crudo. */
export interface JornadaConciliadaTrabajador {
  trabajadorId: string;
  trabajadorNombre: string;
  /** Lo que dice el marcaje QR. `null` = ese día no hubo ningún marcaje suyo. */
  marcaje: JornadaMarcada | null;
  /** Lo que digitó el capataz. `null` = nadie registró el día. */
  manual: JornadaManual | null;
  conciliacion: JornadaConciliada;
}

export interface ConciliacionDelDia {
  proyectoId: string;
  fecha: string;
  jornadas: JornadaConciliadaTrabajador[];
  resumen: ReturnType<typeof resumirConciliacion>;
  /**
   * Distingue "ese día no marcó nadie" de "todo cuadra": sin este flag la UI
   * mostraría el mismo estado vacío para un día sin sistema de marcaje operando
   * y para un día perfectamente conciliado, que son problemas opuestos.
   */
  huboMarcajes: boolean;
}

/**
 * Traduce `ResumenJornada` (marcaje legal) al contrato del motor de conciliación.
 *
 * Los nombres están INVERTIDOS entre los dos modelos de la misma jornada:
 * `ResumenJornada` usa `horasExtra` (singular) y `minutosAtraso`, mientras que
 * `AsistenciaDiaria` usa `horasExtras` (plural) y `atrasoMinutos`. Sin este
 * mapeo explícito, un `{...resumen}` compilaría igual y compararía `undefined`
 * contra el valor manual — el motor los leería como "sin dato" y la conciliación
 * jamás reportaría una diferencia de horas extras.
 */
export function aJornadaMarcada(resumen: ResumenJornada): JornadaMarcada {
  return {
    horasOrdinarias: resumen.horasOrdinarias,
    horasExtra: resumen.horasExtra,
    minutosAtraso: resumen.minutosAtraso,
    estadoJornada: resumen.estadoJornada,
    anomalias: resumen.anomalias,
  };
}

/** Traduce `AsistenciaDiaria` (registro del capataz) al contrato del motor. */
function aJornadaManual(registro: AsistenciaDiaria): JornadaManual {
  return {
    estado: registro.estado,
    horasOrdinarias: registro.horasOrdinarias,
    horasExtras: registro.horasExtras,
    atrasoMinutos: registro.atrasoMinutos,
    partidaId: registro.partidaId,
  };
}

/**
 * RRHH Application Service
 *
 * Responsabilidades:
 * - Orquestar las lecturas y escrituras de RRHH
 * - Encapsular las reglas de negocio y validaciones
 * - Ocultar los múltiples repositorios (HRRepository, RRHHRepo) a la capa de UI
 */
export class RRHHApplicationService {
  private rrhhRepo = new RRHHRepository();
  private hrRepo = new HRRepository();
  private asistenciaRepo = new AsistenciaRepository();

  /**
   * Carga la nómina de trabajadores activos y su asistencia (si existe) para una fecha específica.
   */
  async getNominaConAsistencia(
    organizationId: string,
    proyectoId: string,
    fecha: string,
  ): Promise<{
    activos: Trabajador[];
    existentes: (AsistenciaDiaria | null)[];
  }> {
    const lista = await this.rrhhRepo.listTrabajadores(
      organizationId,
      proyectoId,
    );
    const activos = lista.filter((t) => t.estado !== "finiquitado");

    const existentes = await Promise.all(
      activos.map((t) =>
        this.hrRepo.getAsistencia(t.id, fecha, organizationId),
      ),
    );

    return { activos, existentes };
  }

  async listLiquidaciones(orgId: string): Promise<LiquidacionSueldo[]> {
    return await this.hrRepo.listLiquidaciones(orgId);
  }

  async listLiquidacionesPorTrabajador(
    trabajadorId: string,
    orgId: string,
  ): Promise<LiquidacionSueldo[]> {
    const all = await this.hrRepo.listLiquidaciones(orgId);
    return all.filter((l) => l.trabajadorId === trabajadorId);
  }

  /**
   * Guarda la asistencia del día aplicando reglas de negocio y delegando al repositorio canónico.
   */
  async guardarAsistenciaDelDia(
    proyectoId: string,
    registros: Array<
      Omit<Partial<RegistroAsistenciaInput>, "estado"> & {
        estado: string;
        partidaId?: string;
      }
    >,
    user: User,
  ): Promise<AsistenciaDiaria[]> {
    // Regla de Negocio: Trabajadores 'Presentes' deben tener partidaId asignado
    const faltanPartidas = registros.filter(
      (r) => r.estado === "presente" && !r.partidaId,
    );
    if (faltanPartidas.length > 0) {
      throw new Error(
        "Trabajadores 'Presentes' deben tener un Centro de Costo / Partida asignada.",
      );
    }

    return await this.hrRepo.registrarAsistenciaDiaMasivo(
      proyectoId,
      registros as RegistroAsistenciaInput[],
      user,
    );
  }

  /**
   * Concilia, para un día y proyecto, el marcaje con respaldo legal
   * (`resumen_jornada`, derivado del QR: timestamp de servidor, cadena de hashes
   * y geocerca — Res. Ex. N°38 DT) contra el registro que efectivamente paga
   * (`asistencia_diaria`, digitado por el capataz).
   *
   * Por qué existe: hasta ahora `resumen_jornada` no tenía ningún consumidor.
   * Las horas acreditables se calculaban y se archivaban, y la liquidación se
   * hacía con las horas tecleadas. Ante un reclamo en la Inspección del Trabajo
   * la empresa tendría que explicar por qué pagó cifras distintas de las que su
   * propio sistema registró. Este método es el puente que faltaba.
   *
   * SOLO INFORMA: no escribe nada, no corrige nada y no bloquea la liquidación.
   * Bloquear es una decisión de negocio pendiente (una anomalía de geocerca
   * podría detener una nómina completa), así que la decisión queda en manos de
   * quien mira el panel.
   *
   * El cruce es por `trabajadorId` sobre la UNIÓN de ambos lados, no sobre su
   * intersección: los casos de un solo lado son justamente los interesantes
   * —marcaje sin registro manual = horas sin partida a la que imputar el costo;
   * registro sin marcaje = día pagado sin respaldo—, y un `inner join` los
   * habría hecho invisibles, que es exactamente el problema que se está
   * cerrando.
   */
  async conciliarJornadaDelDia(
    orgId: string,
    proyectoId: string,
    fecha: string,
  ): Promise<ConciliacionDelDia> {
    const [resumenes, dotacion] = await Promise.all([
      this.asistenciaRepo.getResumenesPorFecha(orgId, fecha, proyectoId),
      this.rrhhRepo.listTrabajadores(orgId, proyectoId),
    ]);

    const resumenPorTrabajador = new Map<string, ResumenJornada>(
      resumenes.map((r) => [r.trabajadorId, r]),
    );
    const trabajadorPorId = new Map<string, Trabajador>(
      dotacion.map((t) => [t.id, t]),
    );

    // La dotación del proyecto entra al universo porque el registro manual no
    // guarda `proyectoId`: es la única forma de saber a quién preguntarle su
    // `asistencia_diaria` del día. Los marcajes aportan además a quien marcó en
    // esta obra sin figurar en su nómina (traslado entre faenas, por ejemplo).
    const trabajadorIds = Array.from(
      new Set<string>([
        ...resumenPorTrabajador.keys(),
        ...trabajadorPorId.keys(),
      ]),
    );

    const registrosManuales = await Promise.all(
      trabajadorIds.map((id) => this.hrRepo.getAsistencia(id, fecha, orgId)),
    );

    const jornadas: JornadaConciliadaTrabajador[] = [];
    trabajadorIds.forEach((trabajadorId, i) => {
      const resumen = resumenPorTrabajador.get(trabajadorId) ?? null;
      const registro = registrosManuales[i];

      // Un trabajador de la nómina sin marcaje NI registro no es un hallazgo:
      // es un día que nadie tocó. Incluirlo llenaría el panel de filas en cero
      // y escondería las pocas que sí exigen una decisión humana.
      if (!resumen && !registro) return;

      const marcaje = resumen ? aJornadaMarcada(resumen) : null;
      const manual = registro ? aJornadaManual(registro) : null;
      const trabajador = trabajadorPorId.get(trabajadorId);

      jornadas.push({
        trabajadorId,
        trabajadorNombre:
          resumen?.trabajadorNombre ??
          (trabajador
            ? `${trabajador.nombres} ${trabajador.apellidos}`.trim()
            : trabajadorId),
        marcaje,
        manual,
        conciliacion: conciliarJornada(marcaje, manual),
      });
    });

    // Las filas que exigen una decisión primero; dentro de cada bloque, alfabético.
    jornadas.sort((a, b) => {
      const pesoA = a.conciliacion.requiereRevision ? 0 : 1;
      const pesoB = b.conciliacion.requiereRevision ? 0 : 1;
      if (pesoA !== pesoB) return pesoA - pesoB;
      return a.trabajadorNombre.localeCompare(b.trabajadorNombre, "es");
    });

    return {
      proyectoId,
      fecha,
      jornadas,
      resumen: resumirConciliacion(jornadas.map((j) => j.conciliacion)),
      huboMarcajes: resumenes.length > 0,
    };
  }

  /**
   * Resume la asistencia REAL con respaldo legal (`resumen_jornada`, marcaje
   * GPS/hash-chain) de un trabajador en un periodo mensual — la pieza que
   * falta para que `LiquidacionFormModal` pueda precargar horas extra y días
   * trabajados desde el marcaje real en vez de que RRHH los teclee siempre a
   * mano (gap "asistencia → liquidación").
   *
   * SOLO INFORMA: no escribe nada y no decide nada por sí sola. Mismo
   * criterio que `conciliarJornadaDelDia` — el marcaje manda en las horas,
   * pero quien liquida sigue siendo quien confirma, ajusta o descarta la
   * sugerencia antes de guardar.
   */
  async resumenAsistenciaParaLiquidacion(
    orgId: string,
    trabajadorId: string,
    periodoYYYYMM: string,
  ): Promise<ResumenPeriodoAsistencia & { periodo: string }> {
    const desde = `${periodoYYYYMM}-01`;
    const hasta = ultimoDiaDelPeriodo(periodoYYYYMM);

    const resumenes =
      await this.asistenciaRepo.getResumenesPorTrabajadorEnPeriodo(
        orgId,
        trabajadorId,
        desde,
        hasta,
      );

    const dias: DiaJornadaPeriodo[] = resumenes.map((r) => ({
      fecha: r.fecha,
      jornada: aJornadaMarcada(r),
      estadoHorasExtra: r.estadoHorasExtra,
      horasExtraAprobadas: r.horasExtraAprobadas,
    }));

    return { periodo: periodoYYYYMM, ...resumirPeriodoParaLiquidacion(dias) };
  }
}

/** Último día ISO ("YYYY-MM-DD") de un periodo "YYYY-MM", sin asumir 30/31 fijo. */
function ultimoDiaDelPeriodo(periodoYYYYMM: string): string {
  const [anio, mes] = periodoYYYYMM.split("-").map(Number);
  const ultimoDia = new Date(anio, mes, 0).getDate(); // día 0 del mes siguiente = último día de este mes
  return `${periodoYYYYMM}-${String(ultimoDia).padStart(2, "0")}`;
}

export const rrhhApplicationService = new RRHHApplicationService();
