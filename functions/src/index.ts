// @ts-ignore
import * as functions from 'firebase-functions';
// @ts-ignore
import * as admin from 'firebase-admin';

admin.initializeApp();

exports.verificacionDiaria = functions.pubsub
  .schedule('0 8 * * *')
  .timeZone('America/Santiago')
  .onRun(async (context: any) => {
    console.log("Ejecutando verificación diaria de Obra Pro...");
    // 1. verificarPermisosDOM()
    // 2. verificarFacturasVencidas()
    // 3. verificarLiquidacionesPendientes()
    // 4. verificarTrabajadoresSinContrato()
  });
