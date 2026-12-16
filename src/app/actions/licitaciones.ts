"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { Oportunidad } from "@/lib/stores/useLicitacionesStore";
import { quitarAnalisisIAGlobal } from "@/lib/domain/licitaciones/analisisBasesOrg";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { invalidarCacheLicitaciones, leerCatalogoLicitaciones } from "@/lib/services/catalogoLicitaciones";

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
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    if (decodedToken.portal === true) {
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
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    if (decodedToken.portal === true) {
      return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
    }
    if (decodedToken.role === "lector") {
      return { success: false, error: "No autorizado: tu rol es de solo lectura." };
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
}) {
  let orgId: string | undefined;
  let rol: unknown;
  let esPortal = false;
  try {
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    esPortal = decodedToken.portal === true;
    orgId = decodedToken.organizationId as string | undefined;
    rol = decodedToken.role;
  } catch (error) {
    console.error("[E2E] Token inválido:", error);
    return { success: false, error: "Sesión inválida o expirada. Vuelve a iniciar sesión." };
  }
  if (esPortal) {
    return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
  }
  if (!orgId) {
    return { success: false, error: "Tu cuenta no tiene una organización activa." };
  }

  if (rol === "lector") {
    return { success: false, error: "No autorizado: tu rol es de solo lectura." };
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
    console.log(`[E2E] Iniciando Transacción Atómica para: ${licitacionId} (org ${orgId})`);

    // Generar IDs para las nuevas entidades
    const proyectoRef = db.collection("proyectos").doc();
    const centroCostoRef = db.collection("centros_costo").doc();

    // Ejecutar Transacción Atómica
    await db.runTransaction(async (transaction) => {
      // Ya no leemos licitacionRef para verificar si fue adjudicada por otra org,
      // porque ahora la adjudicación es PRIVADA por organización.
      const seguimientoRef = db
        .collection("organizaciones")
        .doc(orgId)
        .collection("oportunidades_seguimiento")
        .doc(licitacionId);

      const seguimientoSnap = await transaction.get(seguimientoRef);
      if (seguimientoSnap.exists && seguimientoSnap.data()?.proyectoRefId) {
        throw new Error(
          "Tu organización ya adjudicó y convirtió esta licitación en proyecto anteriormente.",
        );
      }

      // 1. Guardar etapaLocal e IDs de proyectos de forma PRIVADA para esta org.
      transaction.set(seguimientoRef, {
        etapaLocal: "Adjudicadas", // Alineado con la constante del store
        proyectoRefId: proyectoRef.id,
        centroCostoRefId: centroCostoRef.id,
        fechaAdjudicacion: new Date().toISOString(),
      }, { merge: true });

      // 2. Crear Proyecto (Operaciones) — CON organizationId: antes se creaba
      //    sin él, así que quedaba huérfano e invisible para cualquier
      //    pantalla del ERP que filtra proyectos por organización (todas).
      //    Forma del modelo de dominio (`Proyecto`): antes se guardaba `estado:
      //    "Inicio"`, `presupuestoMeta` y `fechaCreacion`, campos que ninguna
      //    pantalla lee, y el proyecto aparecía con presupuesto $0 y sin fechas.
      const ahora = new Date().toISOString();
      transaction.set(proyectoRef, {
        nombre: objeto,
        codigo: `P-${new Date().getFullYear()}-${proyectoRef.id.slice(0, 5).toUpperCase()}`,
        estado: "ADJUDICADO",
        moneda: "CLP",
        presupuestoVenta: Number.isFinite(monto) && monto > 0 ? monto : 0,
        costoDirectoEstimado: 0,
        ...(mandante ? { mandante } : {}),
        organizationId: orgId,
        licitacionOrigenId: licitacionId,
        origenLicitacionId: licitacionId,
        creadoEn: ahora,
        actualizadoEn: ahora,
        fechaCreacion: ahora,
      });

      // 3. Crear Centro de Costo (Finanzas) — mismo fix de organizationId.
      transaction.set(centroCostoRef, {
        proyectoId: proyectoRef.id,
        organizationId: orgId,
        nombreCosto: `CC - ${objeto.substring(0, 30)}`,
        presupuestoAprobado: monto,
        saldoDisponible: monto,
        gastosTotales: 0,
        estado: "Abierto",
        origenLicitacionId: licitacionId,
        fechaApertura: new Date().toISOString(),
      });

      // 4. Se inyecta en RRHH de forma indirecta:
      // El Módulo de RRHH lee la colección "proyectos" para mostrar a dónde asignar a los trabajadores.
    });

    console.log(`[E2E] Transacción Exitosa. Proyecto creado: ${proyectoRef.id}`);

    return {
      success: true,
      proyectoId: proyectoRef.id,
      centroCostoId: centroCostoRef.id
    };

  } catch (error) {
    console.error("[E2E] Fallo en Transacción:", error);
    return {
      success: false,
      error: mensajeErrorUsuario(error, "Rollback ejecutado. Error al conectar los módulos del ERP.")
    };
  }
}
