import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";

/**
 * Guard de tenancy para Server Actions.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * Las Server Actions escriben con el **Admin SDK**, que por diseño IGNORA las
 * `firestore.rules`. Es decir: todo el modelo de aislamiento multi-tenant que
 * las reglas implementan queda anulado dentro de una action. La única defensa
 * posible es comprobar la pertenencia explícitamente, en código.
 *
 * La auditoría del 2026-08-13 encontró que 10 de 20 actions verificaban el
 * token (`await adminAuth().verifyIdToken(idToken)`) y **descartaban el
 * resultado**, sin comparar nunca la organización del llamador contra la del
 * recurso. Como el `proyectoId` viaja desde el cliente, cualquier usuario
 * autenticado —incluido un subcontratista invitado de otra empresa— podía
 * inyectar movimientos de stock y asientos de costo en la contabilidad de obra
 * de un tercero, o marcar como recibida una orden de compra ajena.
 *
 * Toda Server Action que reciba un id de recurso del cliente debe pasar por
 * aquí antes de tocar Firestore.
 */

export interface AccesoProyecto {
  uid: string;
  organizationId: string;
  rolAplicacion?: string;
  /** Rol de tenancy (`owner` | `editor` | `lector`). */
  role?: string;
}

/**
 * Verifica el token y que el proyecto pertenezca a la organización del
 * llamador. Lanza si algo no calza; devuelve la identidad y el `organizationId`
 * ya resuelto para que el llamador no tenga que releer el proyecto.
 *
 * @param rolesPermitidos Si se entrega, además exige que el `rolAplicacion` del
 *   usuario esté en la lista. Se usa para operaciones que mueven dinero o stock.
 */
export async function assertAccesoProyecto(
  idToken: string,
  proyectoId: string,
  rolesPermitidos?: readonly string[],
): Promise<AccesoProyecto> {
  if (!idToken) throw new Error("No autorizado: falta token de autenticación.");
  if (!proyectoId) throw new Error("Falta el identificador del proyecto.");

  // Revocación comprobada, con caché de 60 s por uid (Parte C, punto 3): si la
  // sesión fue revocada (despido, robo de equipo, cambio de rol), el token deja
  // de servir en cuanto pasa la ventana, en vez de seguir válido hasta que
  // expire por su cuenta. Antes se omitía el flag y esta era la brecha
  // documentada como SEC-05.
  const decoded = await verificarTokenConRevocacion(idToken);
  const organizationId = decoded.organizationId as string | undefined;
  if (!organizationId) {
    throw new Error("No autorizado: la sesión no tiene organización asociada.");
  }

  // Correo verificado (Parte C, punto 2): la interfaz bloquea al usuario sin
  // verificar, pero eso es cosmético; el token se puede pedir a mano.
  const emailNoVerificado = motivoEmailNoVerificado(decoded);
  if (emailNoVerificado) throw new Error(emailNoVerificado);

  const snap = await adminDb().collection("proyectos").doc(proyectoId).get();
  if (!snap.exists) throw new Error("Proyecto no encontrado.");

  const orgDelProyecto = snap.data()?.organizationId as string | undefined;
  if (!orgDelProyecto) {
    // Un proyecto sin organizationId no puede validarse: se rechaza en vez de
    // asumir que pertenece al llamador (fail-closed).
    throw new Error("El proyecto no tiene organización asignada.");
  }
  if (orgDelProyecto !== organizationId) {
    // Mismo mensaje que "no encontrado" sería más discreto, pero aquí interesa
    // que el operador entienda el rechazo; el id ya lo conocía el llamador.
    throw new Error(
      "No autorizado: el proyecto pertenece a otra organización.",
    );
  }

  const rolAplicacion = decoded.rolAplicacion as string | undefined;
  if (rolesPermitidos && rolesPermitidos.length > 0) {
    if (!rolAplicacion || !rolesPermitidos.includes(rolAplicacion)) {
      throw new Error(
        `No autorizado: se requiere uno de estos roles (${rolesPermitidos.join(", ")}).`,
      );
    }
  }

  return {
    uid: decoded.uid,
    organizationId,
    rolAplicacion,
    role: decoded.role as string | undefined,
  };
}

/**
 * Roles habilitados para mover stock e imputar costo de obra.
 * `lector`/CLIENTE/SUBCONTRATISTA quedan fuera por definición.
 */
export const ROLES_BODEGA = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "BODEGUERO",
] as const;
