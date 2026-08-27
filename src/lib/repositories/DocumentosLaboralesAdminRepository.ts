/**
 * OBRAPRO CHILE — Repositorio server-side (Admin SDK) para los documentos
 * laborales que el trabajador firma desde el Portal: contratos de trabajo y
 * finiquitos.
 *
 * SERVER-ONLY, mismo criterio que `LiquidacionAdminRepository` (ver su
 * cabecera): usa Admin SDK y por lo tanto SALTA las Firestore Rules, así que
 * cada método verifica `organizationId` (y, para firmar, `trabajadorId`)
 * explícitamente antes de devolver o modificar un documento.
 *
 * AGREGADO 2026-08-21 (auditoría de Documentación Laboral, gap #1): hasta
 * ahora solo `liquidaciones_sueldo` tenía firma electrónica simple real.
 * `ContratoTrabajo.firmado` y `Finiquito.firmado` existían en el tipo pero
 * ningún endpoint los activaba — `ContratoFormModal`/`FiniquitoFormModal`
 * siempre creaban el documento con `firmado: false` y ahí se quedaba para
 * siempre. Este repositorio replica exactamente el patrón de
 * `LiquidacionAdminRepository.firmarLiquidacion`: transacción condicional
 * (no pisa una firma ya puesta) con fecha e IP puestas por el servidor.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { ContratoTrabajo, Finiquito } from "@/types/rrhh";

const CONTRATOS = "contratos_trabajo";
const FINIQUITOS = "finiquitos";

export type MotivoRechazoFirma = "no_encontrado" | "ya_firmado" | "no_disponible_para_firma";

export interface DatosFirma {
  firmadaEn: string;
  firmaIp: string;
}

export class DocumentosLaboralesAdminRepository {
  // ── Contratos de trabajo ──────────────────────────────────────────────

  async getContrato(id: string, organizationId: string): Promise<ContratoTrabajo | null> {
    const snap = await adminDb().collection(CONTRATOS).doc(id).get();
    if (!snap.exists) return null;
    const data = { id: snap.id, ...snap.data() } as ContratoTrabajo;
    if (data.organizationId !== organizationId) return null;
    return data;
  }

  /** Contratos de un trabajador, más reciente primero. */
  async listContratosPorTrabajador(
    organizationId: string,
    trabajadorId: string,
  ): Promise<ContratoTrabajo[]> {
    const snap = await adminDb()
      .collection(CONTRATOS)
      .where("organizationId", "==", organizationId)
      .where("trabajadorId", "==", trabajadorId)
      .limit(50)
      .get();

    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as ContratoTrabajo)
      .sort((a, b) => (b.fechaInicio?.toMillis?.() ?? 0) - (a.fechaInicio?.toMillis?.() ?? 0));
  }

  /**
   * Firma "recibí conforme" del trabajador sobre su contrato.
   *
   * Solo se puede firmar un contrato que ya salió de "borrador": uno en
   * borrador es trabajo interno de RRHH que aún puede cambiar (mismo
   * criterio que liquidaciones — ver `firmarLiquidacion`).
   */
  async firmarContrato(
    id: string,
    organizationId: string,
    trabajadorId: string,
    firma: DatosFirma,
  ): Promise<{ ok: boolean; motivo?: MotivoRechazoFirma }> {
    const db = adminDb();
    const ref = db.collection(CONTRATOS).doc(id);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { ok: false as const, motivo: "no_encontrado" as const };

      const data = snap.data() as ContratoTrabajo;
      if (data.organizationId !== organizationId || data.trabajadorId !== trabajadorId) {
        return { ok: false as const, motivo: "no_encontrado" as const };
      }
      if (data.estadoContrato === "borrador") {
        return { ok: false as const, motivo: "no_disponible_para_firma" as const };
      }
      if (data.firmadaEn || data.firmado) {
        return { ok: false as const, motivo: "ya_firmado" as const };
      }

      tx.update(ref, {
        firmado: true,
        firmadaEn: firma.firmadaEn,
        firmaIp: firma.firmaIp,
      });
      return { ok: true as const };
    });
  }

  // ── Finiquitos ─────────────────────────────────────────────────────────

  async getFiniquito(id: string, organizationId: string): Promise<Finiquito | null> {
    const snap = await adminDb().collection(FINIQUITOS).doc(id).get();
    if (!snap.exists) return null;
    const data = { id: snap.id, ...snap.data() } as Finiquito;
    if (data.organizationId !== organizationId) return null;
    return data;
  }

  /** Finiquitos de un trabajador, más reciente primero. */
  async listFiniquitosPorTrabajador(
    organizationId: string,
    trabajadorId: string,
  ): Promise<Finiquito[]> {
    const snap = await adminDb()
      .collection(FINIQUITOS)
      .where("organizationId", "==", organizationId)
      .where("trabajadorId", "==", trabajadorId)
      .limit(20)
      .get();

    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Finiquito)
      .sort((a, b) => (b.fechaTermino?.toMillis?.() ?? 0) - (a.fechaTermino?.toMillis?.() ?? 0));
  }

  /**
   * Firma "recibí conforme" del trabajador sobre su finiquito.
   *
   * ⚠ Esto NO reemplaza la ratificación ante ministro de fe que exige el
   * Art. 177 CT cuando el finiquito da derecho a indemnización — es la misma
   * salvedad que ya muestra `dashboard/rrhh/finiquitos/page.tsx`. Lo que
   * queda registrado aquí es la declaración electrónica de conformidad del
   * trabajador con las cifras (Ley 19.799), útil como evidencia adicional,
   * no como sustituto del trámite legal cuando este aplica.
   */
  async firmarFiniquito(
    id: string,
    organizationId: string,
    trabajadorId: string,
    firma: DatosFirma,
  ): Promise<{ ok: boolean; motivo?: MotivoRechazoFirma }> {
    const db = adminDb();
    const ref = db.collection(FINIQUITOS).doc(id);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { ok: false as const, motivo: "no_encontrado" as const };

      const data = snap.data() as Finiquito;
      if (data.organizationId !== organizationId || data.trabajadorId !== trabajadorId) {
        return { ok: false as const, motivo: "no_encontrado" as const };
      }
      if (data.firmadaEn || data.firmado) {
        return { ok: false as const, motivo: "ya_firmado" as const };
      }

      tx.update(ref, {
        firmado: true,
        firmadaEn: firma.firmadaEn,
        firmaIp: firma.firmaIp,
      });
      return { ok: true as const };
    });
  }
}

export const documentosLaboralesAdminRepository = new DocumentosLaboralesAdminRepository();
