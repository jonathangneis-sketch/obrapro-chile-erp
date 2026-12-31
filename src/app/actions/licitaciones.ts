"use server";

import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";
import type { Oportunidad } from "@/lib/stores/useLicitacionesStore";
import { quitarAnalisisIAGlobal } from "@/lib/domain/licitaciones/analisisBasesOrg";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { invalidarCacheLicitaciones, leerCatalogoLicitaciones } from "@/lib/services/catalogoLicitaciones";
import { crearProyectoDesdeOrigen } from "@/lib/services/proyectoDesdeOrigen";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import type { RolObrasPro } from "@/types/core";

/**
 * ⚠ CORREGIDO 2026-09-16 — auditoría de seguridad encontró que ninguna de las
 * tres acciones de este archivo verificaba sesión: `getLicitaciones` era de
 * lectura totalmente abierta (cualquiera sin sesión podía leer toda la
 * colección), y `sincronizarMercadoPublico`/`pasarAEjecucionE2E` tomaban el
 * `organizacionId` directo del cliente sin validarlo — exactamente el mismo
 * patrón que ya se corrigió antes en /api/integraciones/previred/generate
 * ("el orgId NUNCA se toma del body"). Ahora las tres exigen `idToken` y
 * derivan la organización del token verificado, nunca de un parámetro.
 *
 * `licitaciones` sigue siendo un catálogo COMPARTIDO (viene de la API
 * pública de Mercado Público, no es dato propio de ninguna organización), así
 * que `getLicitaciones` no filtra por organización — solo exige sesión
 * válida para dejar de ser un endpoint abierto a internet.
 *
 * ⚠ PENDIENTE CONOCIDO: `etapaLocal`, `tareas`, `foro`, `resumenIA`,
 * `matchScore`, etc. de cada licitación se guardan en el MISMO documento
 * compartido — dos organizaciones que usan ObraPro y siguen la misma
 * licitación pública ven y pisan las notas/tareas de seguimiento de la otra.
 * Esto requiere separar "catálogo público" de "seguimiento por organización"
 * en una subcolección — no se resuelve con una validación de auth, queda
 * fuera del alcance de este parche.
 */

export async function getLicitaciones(idToken: string) {
  try {
    if (!idToken) return { success: false, data: [] };
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true || esSesionAnonima(decodedToken)) {
      return { success: false, data: [] };
    }
    // Catálogo compartido con caché breve (EST-10): ver catalogoLicitaciones.ts.
    // SEC-04: el análisis IA ya no se lee del documento global (ver
    // `analisisBasesOrg.ts`); cada organización lo recibe con `getAnalisisBases`.
    // La caché guarda el documento tal cual; el filtro se aplica a cada copia.
    const docs = (await leerCatalogoLicitaciones()).map(
      (doc) => quitarAnalisisIAGlobal(doc as unknown as Record<string, unknown>) as unknown as Oportunidad,
    );
    return { success: true, data: docs };
  } catch (error) {
    console.error("Error getLicitaciones:", error);
    return { success: false, data: [] };
  }
}

export async function sincronizarMercadoPublico(idToken: string) {
  try {
    if (!idToken) {
      return { success: false, error: "No autorizado: falta token de autenticación." };
    }
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true) {
      return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
    }
    if (esSesionAnonima(decodedToken)) return { success: false, error: MENSAJE_SESION_ANONIMA };
    if (decodedToken.role === "lector") {
      return { success: false, error: "No autorizado: tu rol es de solo lectura." };
    }
    // Sincronizar gasta el ticket de Mercado Público de la organización: solo quien
    // gestiona licitaciones (mismo permiso que la pantalla).
    if (!PERMISSIONS.licitaciones.includes(decodedToken.rolAplicacion as RolObrasPro)) {
      return { success: false, error: "No autorizado: tu rol no gestiona licitaciones." };
    }
    const organizacionId = decodedToken.organizationId as string | undefined;

    const { syncMercadoPublico } = await import("@/lib/services/mercadoPublicoSyncService");
    const result = await syncMercadoPublico("publicada", 3, organizacionId);
    // El catálogo cambió: la próxima lectura debe ir a Firestore.
    invalidarCacheLicitaciones();

    return {
      success: true,
      count: result.nuevas + result.actualizadas,
      nuevas: result.nuevas,
      actualizadas: result.actualizadas,
      sinCambios: result.sinCambios,
      errores: result.errores.length,
      deadLetters: result.deadLetters.length,
    };
  } catch (error: unknown) {
    console.error("Error sincronizando MP:", error);
    return { success: false, error: mensajeErrorUsuario(error, "No se pudo sincronizar con Mercado Público.") };
  }
}

export type ResultadoPasarAEjecucion =
  | {
      success: true;
      proyectoId: string;
      /** Solo cuando se creó en esta llamada (hoy nadie lo lee: ver nota en el código). */
      centroCostoId?: string;
      /** true si la licitación ya tenía proyecto y se devolvió ese mismo. */
      yaExistia: boolean;
      clienteId?: string;
      clienteCreado: boolean;
      avisos: string[];
    }
  | { success: false; error: string; upgrade?: boolean };

export async function pasarAEjecucionE2E({
  idToken,
  licitacionId,
  objeto,
  monto,
  mandante,
}: {
  idToken: string;
  licitacionId: string;
  objeto: string;
  monto: number;
  /** Organismo mandante de la licitación (opcional). */
  mandante?: string;
}): Promise<ResultadoPasarAEjecucion> {
  let orgId: string | undefined;
  let rol: unknown;
  let rolAplicacion: unknown;
  let uid = "";
  let esPortal = false;
  let esInvitado = false;
  try {
    // Con revocación: una cuenta dada de baja no puede adjudicar con un token que aún no vence.
    const decodedToken = await verificarTokenConRevocacion(idToken);
    esPortal = decodedToken.portal === true;
    esInvitado = esSesionAnonima(decodedToken);
    orgId = decodedToken.organizationId as string | undefined;
    rol = decodedToken.role;
    rolAplicacion = decodedToken.rolAplicacion;
    uid = decodedToken.uid;
  } catch (error) {
    console.error("[E2E] Token inválido:", error);
    return { success: false, error: "Sesión inválida o expirada. Vuelve a iniciar sesión." };
  }
  if (esPortal) {
    return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
  }
  if (esInvitado) return { success: false, error: MENSAJE_SESION_ANONIMA };
  if (!orgId) {
    return { success: false, error: "Tu cuenta no tiene una organización activa." };
  }

  if (rol === "lector") {
    return { success: false, error: "No autorizado: tu rol es de solo lectura." };
  }

  // Adjudicar crea el proyecto, un centro de costo y consume cupo del plan: es decisión de quien
  // maneja licitaciones (mismo permiso que la pantalla). Un bodeguero o un ITO no debe poder
  // invocarla a mano con montos libres.
  if (!PERMISSIONS.licitaciones.includes(rolAplicacion as RolObrasPro)) {
    return { success: false, error: "No autorizado: tu rol no puede adjudicar licitaciones." };
  }

  // Validación de entrada: la acción es invocable con cualquier payload.
  if (typeof licitacionId !== "string" || !licitacionId.trim() || licitacionId.length > 200 || licitacionId.includes("/")) {
    return { success: false, error: "Licitación inválida." };
  }
  if (typeof objeto !== "string" || !objeto.trim()) {
    return { success: false, error: "Falta el objeto de la licitación." };
  }
  objeto = objeto.trim().slice(0, 500);
  mandante = typeof mandante === "string" ? mandante.trim().slice(0, 200) : undefined;
  monto = Number.isFinite(monto) && monto > 0 ? monto : 0;

  const db = adminDb();

  try {
    // Roles que pueden leer y escribir el CRM (espejo de PERMISSIONS.crm y de
    // firestore.rules): solo ellos enlazan o crean el cliente. Quien no lo es
    // igualmente crea el proyecto, sin cliente enlazado.
    const puedeUsarCRM = PERMISSIONS.crm.includes(rolAplicacion as RolObrasPro);

    const seguimientoRef = db
      .collection("organizaciones")
      .doc(orgId)
      .collection("oportunidades_seguimiento")
      .doc(licitacionId);
    const centroCostoRef = db.collection("centros_costo").doc();

    // Reutiliza la creación común (idempotente, con límite de plan y cliente del
    // CRM). La adjudicación es PRIVADA por organización: el seguimiento vive en
    // `organizaciones/{org}/oportunidades_seguimiento`.
    let centroCostoCreado = false;
    const r = await crearProyectoDesdeOrigen({
      organizationId: orgId,
      uid,
      origen: { tipo: "licitacion", id: licitacionId },
      vinculos: { licitacionId },
      nombre: objeto,
      monto,
      cliente: { nombre: mandante },
      puedeUsarCRM,
      // Licitaciones convertidas antes de este cambio: su proyecto tiene id
      // aleatorio y está anotado en el seguimiento.
      buscarExistente: async (leer) => {
        const ref = (await leer(seguimientoRef)).data()?.proyectoRefId;
        return typeof ref === "string" ? ref : undefined;
      },
      alCrear: (transaction, { proyectoId, ahora }) => {
        // Se guarda etapa y vínculo al proyecto de forma PRIVADA para esta org.
        transaction.set(
          seguimientoRef,
          {
            etapaLocal: "Adjudicadas", // Alineado con la constante del store
            proyectoRefId: proyectoId,
            centroCostoRefId: centroCostoRef.id,
            fechaAdjudicacion: ahora,
          },
          { merge: true },
        );
        // Centro de costo (Finanzas). OJO: hoy NINGUNA pantalla lo lee y las
        // reglas lo declaran solo-servidor; se sigue escribiendo para no perder
        // el dato si se retoma. Ver docs: decisión pendiente del dueño.
        transaction.set(centroCostoRef, {
          proyectoId,
          organizationId: orgId,
          nombreCosto: `CC - ${objeto.substring(0, 30)}`,
          presupuestoAprobado: monto,
          saldoDisponible: monto,
          gastosTotales: 0,
          estado: "Abierto",
          origenLicitacionId: licitacionId,
          fechaApertura: ahora,
        });
        centroCostoCreado = true;
      },
    });

    if (!r.ok) {
      return { success: false, error: r.error, ...(r.upgrade ? { upgrade: true } : {}) };
    }
    console.log(`[E2E] Proyecto ${r.yaExistia ? "ya existente" : "creado"}: ${r.proyectoId}`);

    return {
      success: true,
      proyectoId: r.proyectoId,
      centroCostoId: centroCostoCreado ? centroCostoRef.id : undefined,
      yaExistia: r.yaExistia,
      clienteId: r.clienteId,
      clienteCreado: r.clienteCreado,
      avisos: r.yaExistia
        ? r.avisos
        : [
            ...r.avisos,
            "El precio quedó en el monto estimado por el mandante. En la ficha, usa «Editar datos» para poner el de tu oferta (sin IVA), el inicio y el plazo.",
          ],
    };
  } catch (error) {
    console.error("[E2E] Fallo en Transacción:", error);
    return {
      success: false,
      error: mensajeErrorUsuario(error, "Rollback ejecutado. Error al conectar los módulos del ERP."),
    };
  }
}
