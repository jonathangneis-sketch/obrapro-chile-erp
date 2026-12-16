import { RrhhComplianceService } from "./RrhhComplianceService";
import { publishEvent } from "../events/eventBus";
import { HRRepository } from "../repositories/HRRepository";
import type { LiquidacionSueldo } from "../domain/hr/remuneracionesTypes";
import type { User } from "firebase/auth";
import { costoTotalEmpleadorNormalizado, sisPagadoAparte } from "../domain/hr/costoEmpleador";

export type ComplianceCheck = {
  codigo: string;
  ok: boolean;
  mensaje?: string;
  obligatorio: boolean;
};

export type ComplianceResult = {
  ok: boolean;
  checks: ComplianceCheck[];
  faltantes: string[];
};

/**
 * Valida que un trabajador cumpla con los requisitos mínimos
 * para ser activado o liquidado en Chile.
 */
export async function validarComplianceTrabajador(
  trabajadorId: string,
  organizationId: string,
): Promise<ComplianceResult> {
  void organizationId;
  // Usamos el servicio que ya existe
  const resultado = await RrhhComplianceService.validar(trabajadorId);

  // Normalizamos y forzamos los checks críticos según normativa chilena
  const checksCriticos: ComplianceCheck[] = [
    {
      codigo: "CONTRATO",
      ok: resultado.tieneContrato ?? false,
      mensaje: "Debe existir contrato de trabajo vigente",
      obligatorio: true,
    },
    {
      codigo: "AFP",
      ok: resultado.tieneAfp ?? false,
      mensaje: "Debe tener AFP registrada (DL 3.500)",
      obligatorio: true,
    },
    {
      codigo: "SALUD",
      ok: resultado.tieneSalud ?? false,
      mensaje: "Debe tener Isapre o Fonasa",
      obligatorio: true,
    },
    {
      codigo: "SEGURO_CESANTIA",
      ok: resultado.tieneSeguroCesantia ?? false,
      mensaje: "Debe tener Seguro de Cesantía",
      obligatorio: true,
    },
    {
      codigo: "MUTUAL",
      ok: resultado.tieneMutual ?? false,
      mensaje: "Debe estar afiliado a Mutual (Ley 16.744)",
      obligatorio: true,
    },
    {
      codigo: "ODI",
      ok: resultado.tieneOdi ?? false,
      mensaje: "Debe tener ODI (Obligación de Informar) firmada",
      obligatorio: true,
    },
    {
      codigo: "EPP",
      ok: resultado.tieneEpp ?? false,
      mensaje: "Debe tener entrega de EPP registrada",
      obligatorio: true,
    },
    {
      codigo: "RUT_VALIDO",
      ok: resultado.rutValido ?? true,
      mensaje: "RUT inválido o no validado",
      obligatorio: true,
    },
  ];

  // Si el servicio original ya trae checks, los fusionamos
  const checksFinales = checksCriticos.map((critico) => {
    const existente = resultado.checks?.find(
      (c: ComplianceCheck) => c.codigo === critico.codigo,
    );
    return existente ? { ...critico, ...existente } : critico;
  });

  const faltantes = checksFinales
    .filter((c) => c.obligatorio && !c.ok)
    .map((c) => c.codigo);

  return {
    ok: faltantes.length === 0,
    checks: checksFinales,
    faltantes,
  };
}

/**
 * GATE DE ACTIVACIÓN
 * Solo permite activar si el compliance está 100% OK.
 */
export async function activarTrabajadorConGate(params: {
  trabajadorId: string;
  organizationId: string;
  userId: string;
  contratoId: string; // Requerido por HRRepository
  obraId?: string;
  centroCostoId?: string;
  user: User; // Usuario autenticado de Firebase
}) {
  const {
    trabajadorId,
    organizationId,
    userId,
    contratoId,
    obraId,
    centroCostoId,
    user,
  } = params;

  const compliance = await validarComplianceTrabajador(
    trabajadorId,
    organizationId,
  );

  if (!compliance.ok) {
    try {
      await publishEvent(
        "rrhh.compliance.fallido.v1",
        {
          trabajadorId,
          resultado: "fallido",
          checks: compliance.checks,
          faltantes: compliance.faltantes,
        },
        {
          tenantId: organizationId,
          obraId: obraId || null,
          actor: { userId, source: "ui" },
        },
      );
    } catch (e) {
      console.error("No se pudo publicar evento de compliance fallido", e);
    }

    throw new Error(
      `No se puede activar al trabajador. Faltan requisitos obligatorios: ${compliance.faltantes.join(", ")}`,
    );
  }

  // Activación real mediante el repositorio existente
  const hrRepo = new HRRepository();
  await hrRepo.activateWorker(trabajadorId, contratoId, user);

  // Eventos de éxito
  try {
    await publishEvent(
      "rrhh.compliance.validado.v1",
      {
        trabajadorId,
        resultado: "ok",
        checks: compliance.checks,
      },
      {
        tenantId: organizationId,
        obraId: obraId || null,
        actor: { userId, source: "system" },
      },
    );

    await publishEvent(
      "rrhh.trabajador.activado.v1",
      {
        trabajadorId,
        obraId: obraId || null,
        centroCostoId: centroCostoId || null,
        fechaActivacion: new Date().toISOString(),
      },
      {
        tenantId: organizationId,
        obraId: obraId || null,
        centroCostoId: centroCostoId || null,
        actor: { userId, source: "ui" },
      },
    );
  } catch (e) {
    console.error("No se pudo publicar eventos de activación", e);
  }

  return { success: true, compliance };
}

/**
 * GATE DE LIQUIDACIÓN
 * No permite liquidar si el trabajador no cumple compliance.
 */
export async function liquidarConGate(params: {
  trabajadorId: string;
  organizationId: string;
  userId: string;
  liquidacionData: Parameters<HRRepository["saveLiquidacion"]>[0] & {
    id?: string;
    obraId?: string;
    costoEmpresa?: number;
    liquido?: number;
  };
  user: User; // Usuario autenticado de Firebase
}) {
  const { trabajadorId, organizationId, userId, liquidacionData, user } =
    params;

  const compliance = await validarComplianceTrabajador(
    trabajadorId,
    organizationId,
  );

  if (!compliance.ok) {
    try {
      await publishEvent(
        "rrhh.compliance.fallido.v1",
        {
          trabajadorId,
          resultado: "fallido",
          checks: compliance.checks,
          faltantes: compliance.faltantes,
          contexto: "liquidacion",
        },
        {
          tenantId: organizationId,
          actor: { userId, source: "ui" },
        },
      );
    } catch (e) {
      console.error(e);
    }

    throw new Error(
      `No se puede liquidar. El trabajador tiene requisitos pendientes: ${compliance.faltantes.join(", ")}`,
    );
  }

  // Liquidación real mediante el repositorio existente
  const hrRepo = new HRRepository();
  const liquidacion = await hrRepo.saveLiquidacion(liquidacionData, user);

  // Evento de liquidación
  try {
    await publishEvent(
      "rrhh.remuneracion.liquidada.v1",
      {
        liquidacionId: liquidacion.id || liquidacionData.id || "temp-id",
        trabajadorId,
        obraId: liquidacionData.obraId || liquidacionData.proyectoId,
        periodo: liquidacionData.periodo,
        costoEmpresa:
          liquidacionData.costoEmpresa || liquidacionData.totalHaberes,
        liquido: liquidacionData.liquido || liquidacionData.alcanceLiquido,
      },
      {
        tenantId: organizationId,
        obraId: liquidacionData.obraId || liquidacionData.proyectoId,
        actor: { userId, source: "ui" },
      },
    );
  } catch (e) {
    console.error(e);
  }

  return liquidacion;
}

/**
 * ── Por qué `liquidarConGate` (arriba) NO se conectó tal cual al flujo real
 *    de guardado (auditoría 2026-08-21) ──────────────────────────────────
 *
 * El objetivo del gap era que el evento `rrhh.remuneracion.liquidada.v1`
 * SÍ se dispare en producción — de él depende el reporte de costo por obra
 * (`CostLedgerApplicationService.getObraCostSummary`, vía
 * `CostControlSubscriber.onRemuneracionLiquidada`). Eso no exige que el
 * GUARDADO se bloquee si falla el compliance.
 *
 * `liquidarConGate` hace dos cosas a la vez: (1) valida compliance y LANZA
 * si falla, (2) si pasa, hace su PROPIO `hrRepo.saveLiquidacion(...)` y
 * publica el evento. Conectarlo directo a `handleSaveModal`/`handleCerrarNomina`
 * en `liquidaciones/page.tsx` habría significado:
 *
 *   1. Reemplazar el guardado real por uno paralelo con un payload distinto
 *      (`liquidacionData: any` no es `ResultadoLiquidacionCompleta` mapeado
 *      por `construirPayloadLiquidacion` — dos formas de armar el mismo
 *      documento es exactamente el bug que unificó `liquidacionEngine.ts`).
 *   2. Bloquear con `throw` cualquier liquidación de un trabajador sin
 *      `seguridad.tieneODI`/`eppEntregado` en `true` — chequeos reales que
 *      HOY nadie exige antes de guardar. `RrhhComplianceService.validar()`
 *      además marca `tieneContrato`/`tieneSeguroCesantia` como
 *      "simulado hasta chequear collection" (siempre `true`), así que ni
 *      siquiera el propio gate está completo — endurecer el guardado real
 *      con un chequeo parcialmente simulado, sin poder auditar antes cuántos
 *      trabajadores activos hoy tienen ODI/EPP registrados, es el tipo de
 *      efecto secundario que el pedido pidió explícitamente no arriesgar a
 *      ciegas: un cierre de nómina mensual completo podría quedar bloqueado
 *      por un campo de seguridad que nunca fue obligatorio para liquidar.
 *
 * Decisión: se separa el evento del bloqueo. `registrarEventoLiquidacion`
 * (abajo) se llama DESPUÉS de un `hrRepo.saveLiquidacion` real y exitoso —
 * nunca reemplaza el guardado ni lo condiciona — y hace el compliance check
 * en modo INFORMATIVO: si falla, igual publica `rrhh.remuneracion.liquidada.v1`
 * (la plata ya se liquidó, el evento debe reflejar la realidad) y ADEMÁS
 * publica `rrhh.compliance.fallido.v1` para que quede trazado, devolviendo el
 * resultado a quien llama para que la UI avise a RRHH sin impedir nada — el
 * mismo criterio de "solo informa, no bloquea" que ya se usó para
 * `conciliacionJornada.ts`. Volver esto un bloqueo duro queda para cuando se
 * pueda confirmar que el dato de ODI/EPP está poblado en la dotación real.
 */
/**
 * Lo que el empleador debe pagar a Previred por una liquidación: SIS, mutual,
 * seguro de cesantía del empleador, CCAF y la cotización de la reforma
 * previsional (Ley 21.735). Las liquidaciones anteriores a la reforma no
 * traen `reformaPrevisional`: ahí aporta 0.
 */
export function aporteEmpleadorPrevired(
  costo: LiquidacionSueldo["costoEmpleador"] | undefined,
  periodo?: string,
): number {
  if (!costo) return 0;
  // Desde ago-2026 el SIS ya está dentro del 3,5 % de la reforma: no se cuenta
  // dos veces (aunque el snapshot guardado lo traiga por separado).
  return (
    sisPagadoAparte(periodo, costo.sis) +
    (costo.mutual || 0) +
    (costo.afcEmpleador || 0) +
    (costo.ccaf || 0) +
    (costo.reformaPrevisional?.total || 0)
  );
}

export interface RegistroEventoLiquidacionResult {
  compliance: ComplianceResult | null;
  eventoPublicado: boolean;
}

export async function registrarEventoLiquidacion(params: {
  liquidacion: LiquidacionSueldo;
  organizationId: string;
  userId: string;
}): Promise<RegistroEventoLiquidacionResult> {
  const { liquidacion, organizationId, userId } = params;

  let compliance: ComplianceResult | null = null;
  try {
    compliance = await validarComplianceTrabajador(
      liquidacion.trabajadorId,
      organizationId,
    );
    if (!compliance.ok) {
      await publishEvent(
        "rrhh.compliance.fallido.v1",
        {
          trabajadorId: liquidacion.trabajadorId,
          resultado: "fallido",
          checks: compliance.checks,
          faltantes: compliance.faltantes,
          contexto: "liquidacion",
        },
        {
          tenantId: organizationId,
          obraId: liquidacion.proyectoId || null,
          actor: { userId, source: "ui" },
        },
      );
    }
  } catch (e) {
    // El compliance check es informativo: si Firestore falla o el trabajador
    // no existe, no debe impedir que el evento de liquidación se publique.
    console.error(
      "[ComplianceGate] No se pudo evaluar compliance para el evento de liquidación:",
      e,
    );
  }

  let partidaId = "mo_general";
  try {
    const hrRepo = new HRRepository();
    const asis = await hrRepo.getAsistenciaPorTrabajadorYPeriodo(
      liquidacion.trabajadorId,
      liquidacion.periodo,
      organizationId,
    );

    // Contar días por partida
    const conteos = {} as Record<string, number>;
    let maxPartida = "mo_general";
    let maxCount = -1;

    for (const a of asis) {
      if (a.partidaId) {
        conteos[a.partidaId] = (conteos[a.partidaId] || 0) + 1;
        if (conteos[a.partidaId] > maxCount) {
          maxCount = conteos[a.partidaId];
          maxPartida = a.partidaId;
        }
      }
    }
    if (maxCount > 0) {
      partidaId = maxPartida;
    }
  } catch (err) {
    console.error(
      "[ComplianceGate] Error al resolver partidaId para liquidación:",
      err,
    );
  }

  let eventoPublicado = false;
  try {
    await publishEvent(
      "rrhh.remuneracion.liquidada.v1",
      {
        liquidacionId: liquidacion.id,
        trabajadorId: liquidacion.trabajadorId,
        trabajadorNombre: liquidacion.trabajadorNombre,
        trabajadorRut: liquidacion.trabajadorRut,
        obraId: liquidacion.proyectoId || null,
        periodo: liquidacion.periodo,
        partidaId,
        // Neto del SIS contado dos veces en las liquidaciones de ago-dic 2026.
        costoEmpresa:
          costoTotalEmpleadorNormalizado(liquidacion.periodo, liquidacion.costoEmpleador) ??
          liquidacion.totalHaberes,
        liquido: liquidacion.alcanceLiquido,
        previredTrabajador:
          (liquidacion.descuentoAFP?.monto || 0) +
          (liquidacion.descuentoSalud?.monto || 0) +
          (liquidacion.descuentoSeguroCesantia || 0),
        previredEmpleador: aporteEmpleadorPrevired(liquidacion.costoEmpleador, liquidacion.periodo),
      },
      {
        tenantId: organizationId,
        obraId: liquidacion.proyectoId || null,
        actor: { userId, source: "ui" },
      },
    );
    eventoPublicado = true;
  } catch (e) {
    console.error(
      "[ComplianceGate] No se pudo publicar rrhh.remuneracion.liquidada.v1:",
      e,
    );
  }

  return { compliance, eventoPublicado };
}
