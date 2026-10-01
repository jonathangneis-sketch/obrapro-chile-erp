/**
 * OBRAPRO CHILE — Escrituras de Finanzas que se originan en RRHH (Admin SDK).
 *
 * SERVER-ONLY. Nunca importar desde un componente "use client": arrastra
 * `firebase-admin`, que no puede empaquetarse para el navegador.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────
 * `FinanzasRepository` (src/lib/repositories/FinanzasRepository.ts) usa el
 * SDK de CLIENTE (`@/lib/firebase`) — igual que `HRRepository` antes del
 * arreglo de Previred. No se puede importar desde un route handler por el
 * mismo motivo documentado en `NominaAdminRepository`: sin `window`,
 * `authInstance` queda `undefined` y la escritura sale sin autenticar.
 *
 * Nace junto con el puente nómina → finanzas: al generar el archivo
 * Previred del mes, las cotizaciones previsionales (AFP + Salud + AFC +
 * Mutual + SIS) que ese archivo declara deben aparecer como una Cuenta por
 * Pagar en Finanzas. Antes no pasaba nada — el archivo se descargaba y la
 * obligación de pagarle a Previred no quedaba registrada en ninguna parte
 * del sistema financiero.
 *
 * Escribe en la misma colección que `FinanzasRepository.crearFactura`
 * (`finanzas_facturacion`) para que aparezca en `dashboard/finanzas/cxp`
 * sin que esa pantalla necesite saber que esta fila vino de nómina — solo
 * lleva `origen: "nomina"` y `periodo` de más, que la UI puede usar para
 * mostrar un distintivo si quiere (ver Fase 1, punto 2: todo lo que no es
 * una factura real de un tercero se marca visualmente).
 *
 * ── Regla de multi-tenancy ──────────────────────────────────────────────
 * El Admin SDK SALTA las Firestore Rules. `organizationId` viene siempre de
 * quien llama (el route handler ya lo resolvió del token verificado) —
 * nunca de un parámetro que pueda venir del cliente.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

const COL_FACT = "finanzas_facturacion";

export interface ObligacionPrevisionalInput {
  organizationId: string;
  periodo: string; // "YYYY-MM" — período de remuneraciones que origina la obligación
  monto: number;
  cantidadTrabajadores: number;
  fechaEmision: string; // ISO YYYY-MM-DD
  fechaVencimiento: string; // ISO YYYY-MM-DD — plazo legal de pago a Previred
}

class FinanzasAdminRepositoryImpl {
  /**
   * Crea (o actualiza, si ya existe una para el mismo período) la Cuenta por
   * Pagar de cotizaciones previsionales de un período de nómina.
   *
   * Idempotente por `(organizationId, periodo)`: generar el archivo Previred
   * dos veces para el mismo mes (algo que sí pasa — un reintento, o corregir
   * un RUT y regenerar) actualiza el monto de la misma fila en vez de crear
   * una duplicada que doblaría la cifra en el flujo de caja.
   */
  async registrarObligacionPrevisional(data: ObligacionPrevisionalInput): Promise<string> {
    if (!data.organizationId) {
      throw new Error("registrarObligacionPrevisional requiere organizationId.");
    }
    const db = adminDb();
    const col = db.collection(COL_FACT);
    const idDeterministico = `nomina_${data.organizationId}_${data.periodo}`;
    const ref = col.doc(idDeterministico);

    // Regenerar el archivo no puede "des-pagar" la obligación: si ya se marcó
    // Pagada (o Anulada) se conserva tal cual. Antes el `set` con
    // `estado: "Pendiente"` la devolvía a Pendiente y la deuda reaparecía.
    const existente = await ref.get();
    if (existente.exists && existente.data()?.estado !== "Pendiente") {
      return ref.id;
    }

    await ref.set(
      {
        organizationId: data.organizationId,
        numeroFactura: `PREVIRED-${data.periodo}`,
        entidad: "Previred (AFP / Isapre / Mutual / AFC)",
        tipo: "Recibida (Cotizaciones Previsionales)",
        monto: data.monto,
        fechaEmision: data.fechaEmision,
        fechaVencimiento: data.fechaVencimiento,
        estado: "Pendiente",
        // Distintivo para que Finanzas sepa que esta fila no es una factura
        // de un proveedor sino una obligación generada desde RRHH — ver
        // Fase 1, punto 2 de EQUIPO.md: lo que no es un dato de terceros no
        // se presenta igual que una factura real.
        origen: "nomina",
        periodo: data.periodo,
        cantidadTrabajadores: data.cantidadTrabajadores,
        actualizadoEn: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    // La CxP agregada del archivo Previred reemplaza a las CxP de Previred que
    // cada liquidación pudo generar por separado: si ambas quedaran
    // Pendientes, la obligación se contaría dos veces en CxP y en flujo de caja.
    // Solo se anulan las que siguen Pendientes (las pagadas no se tocan).
    const porLiquidacion = await col
      .where("organizationId", "==", data.organizationId)
      .where("periodo", "==", data.periodo)
      .where("concepto", "==", "previred_liquidacion")
      .get();
    const pendientes = porLiquidacion.docs.filter((d) => d.data().estado === "Pendiente");
    if (pendientes.length > 0) {
      const batch = db.batch();
      for (const d of pendientes) {
        batch.update(d.ref, {
          estado: "Anulada",
          anuladaPor: idDeterministico,
          actualizadoEn: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return ref.id;
  }
}

export const financeAdminRepository = new FinanzasAdminRepositoryImpl();
