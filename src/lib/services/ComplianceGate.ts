import { RrhhComplianceService } from "./RrhhComplianceService"
import { publishEvent } from "../events/eventBus"
import { HRRepository } from "../repositories/HRRepository"

export type ComplianceCheck = {
  codigo: string
  ok: boolean
  mensaje?: string
  obligatorio: boolean
}

export type ComplianceResult = {
  ok: boolean
  checks: ComplianceCheck[]
  faltantes: string[]
}

/**
 * Valida que un trabajador cumpla con los requisitos mínimos
 * para ser activado o liquidado en Chile.
 */
export async function validarComplianceTrabajador(
  trabajadorId: string,
  organizationId: string
): Promise<ComplianceResult> {
  // Usamos el servicio que ya existe
  const resultado = await RrhhComplianceService.validar(trabajadorId)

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
  ]

  // Si el servicio original ya trae checks, los fusionamos
  const checksFinales = checksCriticos.map((critico) => {
    const existente = resultado.checks?.find((c: any) => c.codigo === critico.codigo)
    return existente ? { ...critico, ...existente } : critico
  })

  const faltantes = checksFinales
    .filter((c) => c.obligatorio && !c.ok)
    .map((c) => c.codigo)

  return {
    ok: faltantes.length === 0,
    checks: checksFinales,
    faltantes,
  }
}

/**
 * GATE DE ACTIVACIÓN
 * Solo permite activar si el compliance está 100% OK.
 */
export async function activarTrabajadorConGate(params: {
  trabajadorId: string
  organizationId: string
  userId: string
  contratoId: string // Requerido por HRRepository
  obraId?: string
  centroCostoId?: string
  user: any // Usuario autenticado de Firebase
}) {
  const { trabajadorId, organizationId, userId, contratoId, obraId, centroCostoId, user } = params

  const compliance = await validarComplianceTrabajador(trabajadorId, organizationId)

  if (!compliance.ok) {
    try {
      await publishEvent("rrhh.compliance.fallido.v1", {
        trabajadorId,
        resultado: "fallido",
        checks: compliance.checks,
        faltantes: compliance.faltantes,
      }, {
        tenantId: organizationId,
        obraId,
        actor: { userId, source: "ui" },
      })
    } catch (e) {
      console.error("No se pudo publicar evento de compliance fallido", e)
    }

    throw new Error(
      `No se puede activar al trabajador. Faltan requisitos obligatorios: ${compliance.faltantes.join(", ")}`
    )
  }

  // Activación real mediante el repositorio existente
  const hrRepo = new HRRepository();
  await hrRepo.activateWorker(trabajadorId, contratoId, user);

  // Eventos de éxito
  try {
    await publishEvent("rrhh.compliance.validado.v1", {
      trabajadorId,
      resultado: "ok",
      checks: compliance.checks,
    }, {
      tenantId: organizationId,
      obraId,
      actor: { userId, source: "system" },
    })

    await publishEvent("rrhh.trabajador.activado.v1", {
      trabajadorId,
      obraId,
      centroCostoId,
      fechaActivacion: new Date().toISOString(),
    }, {
      tenantId: organizationId,
      obraId,
      centroCostoId,
      actor: { userId, source: "ui" },
    })
  } catch (e) {
    console.error("No se pudo publicar eventos de activación", e)
  }

  return { success: true, compliance }
}

/**
 * GATE DE LIQUIDACIÓN
 * No permite liquidar si el trabajador no cumple compliance.
 */
export async function liquidarConGate(params: {
  trabajadorId: string
  organizationId: string
  userId: string
  liquidacionData: any
  user: any // Usuario autenticado de Firebase
}) {
  const { trabajadorId, organizationId, userId, liquidacionData, user } = params

  const compliance = await validarComplianceTrabajador(trabajadorId, organizationId)

  if (!compliance.ok) {
    try {
      await publishEvent("rrhh.compliance.fallido.v1", {
        trabajadorId,
        resultado: "fallido",
        checks: compliance.checks,
        faltantes: compliance.faltantes,
        contexto: "liquidacion",
      }, {
        tenantId: organizationId,
        actor: { userId, source: "ui" },
      })
    } catch (e) {
      console.error(e)
    }

    throw new Error(
      `No se puede liquidar. El trabajador tiene requisitos pendientes: ${compliance.faltantes.join(", ")}`
    )
  }

  // Liquidación real mediante el repositorio existente
  const hrRepo = new HRRepository();
  const liquidacion = await hrRepo.saveLiquidacion(liquidacionData, user);

  // Evento de liquidación
  try {
    await publishEvent("rrhh.remuneracion.liquidada.v1", {
      liquidacionId: liquidacion.id || liquidacionData.id || "temp-id",
      trabajadorId,
      obraId: liquidacionData.obraId || liquidacionData.proyectoId,
      periodo: liquidacionData.periodo,
      costoEmpresa: liquidacionData.costoEmpresa || liquidacionData.totalHaberes,
      liquido: liquidacionData.liquido || liquidacionData.alcanceLiquido,
    }, {
      tenantId: organizationId,
      obraId: liquidacionData.obraId || liquidacionData.proyectoId,
      actor: { userId, source: "ui" },
    })
  } catch (e) {
    console.error(e)
  }

  return liquidacion
}
