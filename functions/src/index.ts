import * as functions from "firebase-functions";
import * as scheduler from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";

admin.initializeApp();

/**
 * AlertWorker - Se ejecuta cada hora
 */
export const alertWorker = scheduler.onSchedule("every 1 hours", async (event) => {
  try {
    console.log("AlertWorker iniciando ejecución...");
    const { AlertWorker } = await import("../../src/lib/workers/AlertWorker");
    await AlertWorker.checkExpirationsDaily();
    console.log("AlertWorker ejecutado exitosamente");
    
    // Log de éxito en Firestore
    await admin.firestore().collection("logs").add({
      tipo: "alert_worker_success",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      mensaje: "AlertWorker ejecutado sin errores",
    });
  } catch (error) {
    console.error("AlertWorker falló:", error);
    
    // Log de error en Firestore
    await admin.firestore().collection("logs").add({
      tipo: "alert_worker_error",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
});

/**
 * PayrollWorker - Se ejecuta el día 1 de cada mes a las 00:00
 */
export const payrollWorker = scheduler.onSchedule("0 0 1 * *", async (event) => {
  try {
    console.log("PayrollWorker iniciando ejecución...");
    // Aquí iría la lógica de generación automática de liquidaciones
    await admin.firestore().collection("logs").add({
      tipo: "payroll_worker_success",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error("PayrollWorker falló:", error);
    await admin.firestore().collection("logs").add({
      tipo: "payroll_worker_error",
      error: error instanceof Error ? error.message : String(error),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
});

/**
 * LREWorker - Se ejecuta el día 5 de cada mes a las 00:00
 */
export const lreWorker = scheduler.onSchedule("0 0 5 * *", async (event) => {
  try {
    console.log("LREWorker iniciando ejecución...");
    // Aquí iría la generación automática de LRE
    await admin.firestore().collection("logs").add({
      tipo: "lre_worker_success",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error("LREWorker falló:", error);
    await admin.firestore().collection("logs").add({
      tipo: "lre_worker_error",
      error: error instanceof Error ? error.message : String(error),
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
});
