"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import type { Oportunidad } from "@/lib/stores/useLicitacionesStore";


export async function getLicitaciones() {
  try {
    const snapshot = await adminDb().collection("licitaciones").get();
    const docs = snapshot.docs.map(doc => doc.data() as Oportunidad);
    return { success: true, data: docs };
  } catch (error) {
    console.error("Error getLicitaciones:", error);
    return { success: false, data: [] };
  }
}

export async function sincronizarMercadoPublico(organizacionId?: string) {
  try {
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
  licitacionId,
  objeto,
  monto,
}: {
  licitacionId: string;
  objeto: string;
  monto: number;
}) {
  const db = adminDb();
  
  try {
    console.log(`[E2E] Iniciando Transacción Atómica para: ${licitacionId}`);
    
    // Generar IDs para las nuevas entidades
    const proyectoRef = db.collection("proyectos").doc();
    const centroCostoRef = db.collection("centros_costo").doc();
    const licitacionRef = db.collection("licitaciones").doc(licitacionId);

    // Ejecutar Transacción Atómica
    await db.runTransaction(async (transaction) => {
      // 1. Marcar Licitación como Adjudicada y enlazar IDs
      transaction.set(licitacionRef, {
        estadoMP: "Adjudicada",
        etapaLocal: "Adjudicado",
        proyectoRefId: proyectoRef.id,
        centroCostoRefId: centroCostoRef.id,
        fechaAdjudicacion: new Date().toISOString(),
      }, { merge: true });

      // 2. Crear Proyecto (Operaciones)
      transaction.set(proyectoRef, {
        nombre: objeto,
        presupuestoMeta: monto,
        estado: "Inicio",
        origenLicitacionId: licitacionId,
        fechaCreacion: new Date().toISOString(),
      });

      // 3. Crear Centro de Costo (Finanzas)
      transaction.set(centroCostoRef, {
        proyectoId: proyectoRef.id,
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
      error: "Rollback ejecutado. Error al conectar los módulos del ERP."
    };
  }
}
