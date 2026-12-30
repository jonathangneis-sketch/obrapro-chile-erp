"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { assertAccesoProyecto } from "@/lib/auth/assertAccesoProyecto";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";
import {
  trazabilidadPreciosRepository,
} from "@/lib/repositories/TrazabilidadPreciosRepository";
import type {
  AdicionalObra,
  EstadoAdicional,
  HistorialPrecioItem,
} from "@/lib/domain/precios/trazabilidadPrecios";
import { ESTADOS_ADICIONAL } from "@/lib/domain/precios/trazabilidadPrecios";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

// Sin `export`: un archivo "use server" solo puede exportar funciones asíncronas.
const ROLES_APROBACION_ADICIONALES = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "administrador",
  "director_obra",
] as const;

// Quién puede registrar un adicional (modifica el monto del contrato). Quedan
// fuera CLIENTE, SUBCONTRATISTA, ITO, RRHH, CONTADOR y BODEGUERO.
const ROLES_CREAR_ADICIONAL = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
] as const;

// Quién puede ver los adicionales: lo anterior más ITO y CONTADOR. CLIENTE y
// SUBCONTRATISTA no ven montos de adicionales de obras ajenas por esta vía.
const ROLES_VER_ADICIONAL = [
  ...ROLES_CREAR_ADICIONAL,
  "ITO",
  "CONTADOR",
] as const;

/**
 * Valida acceso y pertenencia de un presupuesto a la organización del usuario.
 */
async function assertAccesoPresupuesto(
  idToken: string,
  presupuestoId: string,
  rolesPermitidos: readonly string[],
  escritura: boolean,
) {
  if (!idToken) throw new Error("No autorizado: falta token de autenticación.");
  if (!presupuestoId) throw new Error("Falta el identificador del presupuesto.");

  const decoded = await verificarTokenConRevocacion(idToken);
  if (decoded.portal === true) {
    throw new Error("Esta sección no está disponible para cuentas del portal.");
  }
  const organizationId = decoded.organizationId as string | undefined;
  if (!organizationId) {
    throw new Error("No autorizado: la sesión no tiene organización asociada.");
  }

  const emailNoVerificado = motivoEmailNoVerificado(decoded);
  if (emailNoVerificado) throw new Error(emailNoVerificado);

  if (escritura && decoded.role === "lector") {
    throw new Error("No autorizado: tu rol es de solo lectura.");
  }

  const rolAplicacion = decoded.rolAplicacion as string | undefined;
  if (rolesPermitidos.length > 0) {
    if (!rolAplicacion || !rolesPermitidos.includes(rolAplicacion)) {
      throw new Error(
        `No autorizado: se requiere uno de estos roles (${rolesPermitidos.join(", ")}).`,
      );
    }
  }

  const snap = await adminDb().collection("presupuestos").doc(presupuestoId).get();
  if (!snap.exists) throw new Error("Presupuesto no encontrado.");

  const orgDelPresupuesto = snap.data()?.organizationId as string | undefined;
  if (!orgDelPresupuesto) {
    throw new Error("El presupuesto no tiene organización asignada.");
  }
  if (orgDelPresupuesto !== organizationId) {
    throw new Error("No autorizado: el presupuesto pertenece a otra organización.");
  }

  return {
    uid: decoded.uid,
    organizationId,
    rolAplicacion,
    role: decoded.role as string | undefined,
  };
}

/**
 * Registra un cambio en el precio unitario de una partida (append-only).
 */
export async function registrarCambioPrecioAction(
  idToken: string,
  presupuestoId: string,
  item: Omit<HistorialPrecioItem, "id" | "usuarioId">,
): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const sesion = await assertAccesoPresupuesto(
      idToken,
      presupuestoId,
      ROLES_CREAR_ADICIONAL,
      true,
    );
    const id = await trazabilidadPreciosRepository.registrarCambioPrecio(
      presupuestoId,
      sesion.organizationId,
      {
        ...item,
        usuarioId: sesion.uid,
      },
    );
    return { success: true, id };
  } catch (err) {
    return {
      success: false,
      error: mensajeErrorUsuario(err, "Error al registrar cambio de precio."),
    };
  }
}

/**
 * Lista el historial de precios de un presupuesto o una partida específica.
 */
export async function obtenerHistorialPreciosAction(
  idToken: string,
  presupuestoId: string,
  partidaId?: string,
): Promise<{ success: boolean; historial: HistorialPrecioItem[]; error?: string }> {
  try {
    const sesion = await assertAccesoPresupuesto(
      idToken,
      presupuestoId,
      ROLES_VER_ADICIONAL,
      false,
    );
    const historial = await trazabilidadPreciosRepository.obtenerHistorialPrecios(
      presupuestoId,
      sesion.organizationId,
      partidaId,
    );
    return { success: true, historial };
  } catch (err) {
    return {
      success: false,
      historial: [],
      error: mensajeErrorUsuario(err, "Error al obtener historial de precios."),
    };
  }
}

/**
 * Registra un nuevo adicional de obra.
 */
export async function crearAdicionalAction(
  idToken: string,
  proyectoId: string,
  adicional: Omit<AdicionalObra, "id">,
): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    const sesion = await assertAccesoProyecto(
      idToken,
      proyectoId,
      ROLES_CREAR_ADICIONAL,
    );
    if (sesion.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }
    // El estado y quién aprobó NO se aceptan del cliente: todo adicional nace
    // "solicitado" y solo `cambiarEstadoAdicionalAction` (con rol aprobador)
    // puede aprobarlo.
    const { aprobadoPor: _ignorado, ...resto } = adicional;
    void _ignorado;
    const id = await trazabilidadPreciosRepository.crearAdicional(
      proyectoId,
      sesion.organizationId,
      { ...resto, estado: "solicitado" },
    );
    return { success: true, id };
  } catch (err) {
    return {
      success: false,
      error: mensajeErrorUsuario(err, "Error al registrar adicional."),
    };
  }
}

/**
 * Actualiza el estado de un adicional.
 * Solo administradores o directores de obra pueden aprobar.
 */
export async function cambiarEstadoAdicionalAction(
  idToken: string,
  proyectoId: string,
  adicionalId: string,
  nuevoEstado: EstadoAdicional,
): Promise<{ success: boolean; error?: string }> {
  try {
    const sesion = await assertAccesoProyecto(
      idToken,
      proyectoId,
      ROLES_CREAR_ADICIONAL,
    );
    if (sesion.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }

    if (!ESTADOS_ADICIONAL.includes(nuevoEstado)) {
      throw new Error("Estado de adicional no válido.");
    }

    const tieneRolAprobador = Boolean(
      sesion.role === "owner" ||
        (sesion.rolAplicacion &&
          ROLES_APROBACION_ADICIONALES.includes(
            sesion.rolAplicacion as (typeof ROLES_APROBACION_ADICIONALES)[number],
          )),
    );

    if (nuevoEstado === "aprobado") {
      if (!tieneRolAprobador) {
        throw new Error(
          "No tienes permisos para aprobar adicionales. Se requiere rol administrador o director de obra.",
        );
      }
    }

    await trazabilidadPreciosRepository.cambiarEstadoAdicional(
      proyectoId,
      adicionalId,
      sesion.organizationId,
      nuevoEstado,
      nuevoEstado === "aprobado" ? sesion.uid : undefined,
      { puedeCambiarAprobado: tieneRolAprobador },
    );
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: mensajeErrorUsuario(err, "Error al actualizar estado del adicional."),
    };
  }
}

/**
 * Lista los adicionales de una obra.
 */
export async function obtenerAdicionalesAction(
  idToken: string,
  proyectoId: string,
): Promise<{ success: boolean; adicionales: AdicionalObra[]; error?: string }> {
  try {
    const sesion = await assertAccesoProyecto(
      idToken,
      proyectoId,
      ROLES_VER_ADICIONAL,
    );
    const adicionales = await trazabilidadPreciosRepository.obtenerAdicionales(
      proyectoId,
      sesion.organizationId,
    );
    return { success: true, adicionales };
  } catch (err) {
    return {
      success: false,
      adicionales: [],
      error: mensajeErrorUsuario(err, "Error al obtener adicionales."),
    };
  }
}

