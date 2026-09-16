"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { Oportunidad } from "@/lib/stores/useLicitacionesStore";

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
    await adminAuth().verifyIdToken(idToken);
    const snapshot = await adminDb().collection("licitaciones").get();
    const docs = snapshot.docs.map(doc => doc.data() as Oportunidad);
    return { success: true, data: docs };
  } catch (error) {
    console.error("Error getLicitaciones:", error);
    return { success: false, data: [] };
  }
}

export async function sincronizarMercadoPublico(idToken: string) {
  try {
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    const organizacionId = decodedToken.organizationId as string | undefined;

    const { syncMercadoPublico } = await import("@/lib/services/mercadoPublicoSyncService");
    const result = await syncMercadoPublico("publicada", 3, organizacionId);

    return {
      success: true,
      count: result.nuevas + result.actualizadas,
      nuevas: result.nuevas,
      actualizadas: result.actualizadas,
      sinCambios: result.sinCambios,
      errores: result.errores.length,
      deadLetters: result.deadLetters.length,
    };
  } catch (error: any) {
    console.error("Error sincronizando MP:", error);
    return { success: false, error: error.message };
  }
}

export async function pasarAEjecucionE2E({
  idToken,
  licitacionId,
  objeto,
  monto,
}: {
  idToken: string;
  licitacionId: string;
  objeto: string;
  monto: number;
}) {
  let orgId: string | undefined;
  try {
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    orgId = decodedToken.organizationId as string | undefined;
  } catch (error) {
    console.error("[E2E] Token inválido:", error);
    return { success: false, error: "Sesión inválida o expirada. Vuelve a iniciar sesión." };
  }
  if (!orgId) {
    return { success: false, error: "Tu cuenta no tiene una organización activa." };
  }

  const db = adminDb();

  try {
    console.log(`[E2E] Iniciando Transacción Atómica para: ${licitacionId} (org ${orgId})`);

    // Generar IDs para las nuevas entidades
    const proyectoRef = db.collection("proyectos").doc();
    const centroCostoRef = db.collection("centros_costo").doc();
    const licitacionRef = db.collection("licitaciones").doc(licitacionId);

    // Ejecutar Transacción Atómica
    await db.runTransaction(async (transaction) => {
      // Todas las lecturas van ANTES que cualquier escritura (regla de
      // Firestore transactions). Evita que dos organizaciones distintas
      // conviertan la misma licitación compartida en dos proyectos
      // duplicados — la primera en llegar gana, la segunda ve un error claro
      // en vez de pisar silenciosamente el proyecto ya creado.
      const licitacionSnap = await transaction.get(licitacionRef);
      if (licitacionSnap.exists && licitacionSnap.data()?.proyectoRefId) {
        throw new Error(
          "Esta licitación ya fue adjudicada y convertida en proyecto anteriormente.",
        );
      }

      // 1. Marcar Licitación como Adjudicada y enlazar IDs
      transaction.set(licitacionRef, {
        estadoMP: "Adjudicada",
        etapaLocal: "Adjudicado",
        proyectoRefId: proyectoRef.id,
        centroCostoRefId: centroCostoRef.id,
        organizationId: orgId,
        fechaAdjudicacion: new Date().toISOString(),
      }, { merge: true });

      // 2. Crear Proyecto (Operaciones) — CON organizationId: antes se creaba
      //    sin él, así que quedaba huérfano e invisible para cualquier
      //    pantalla del ERP que filtra proyectos por organización (todas).
      transaction.set(proyectoRef, {
        nombre: objeto,
        presupuestoMeta: monto,
        estado: "Inicio",
        organizationId: orgId,
        origenLicitacionId: licitacionId,
        fechaCreacion: new Date().toISOString(),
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
      error: error instanceof Error ? error.message : "Rollback ejecutado. Error al conectar los módulos del ERP."
    };
  }
}
