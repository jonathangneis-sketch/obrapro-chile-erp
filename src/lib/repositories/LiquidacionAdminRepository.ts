/**
 * OBRAPRO CHILE — Repositorio server-side de Liquidaciones (Admin SDK).
 *
 * SERVER-ONLY. Cumple la regla dura del proyecto: "Firestore solo desde
 * repositorios" (ver cabecera de `auditLogService.ts`). Las rutas API y los
 * servicios de aplicación NO hablan con `adminDb()` directamente — de lo
 * contrario se repite el problema que la auditoría marcó como riesgo #1
 * (operaciones sueltas a Firestore fuera de la capa de repositorios, ver
 * `docs/audit/19_RECOMMENDATIONS.md`).
 *
 * Diferencia con `HRRepository`: aquel usa el SDK de CLIENTE y opera bajo las
 * Firestore Rules con la sesión del usuario del ERP. Éste usa Admin SDK y por
 * definición SALTA las reglas, así que cada método asume que el llamador YA
 * verificó identidad y pertenencia. Por eso todos los métodos que leen o
 * escriben datos de una organización reciben `organizationId` explícito y
 * comprueban que el documento pertenezca a ella antes de devolverlo: en
 * multi-tenant, confiar en que "el id ya venía filtrado" es cómo se filtran
 * datos entre empresas.
 */
import { esSolicitudDeFeriado } from "@/lib/domain/hr/feriadoLegal";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import type {
  EnvioCorreoLiquidacion,
  LiquidacionSueldo,
} from "@/lib/domain/hr/remuneracionesTypes";
import type { ContratoDelTrabajador } from "@/lib/domain/hr/fichaDesdeContrato";
import { motivoNoPagable } from "@/lib/domain/hr/liquidacionPago";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import type { Trabajador } from "@/types/rrhh";
import type { Organizacion } from "@/types/organizacion";

const LIQUIDACIONES = "liquidaciones_sueldo";
const TRABAJADORES = "trabajadores";
const ORGANIZACIONES = "organizaciones";
const VACACIONES = "vacaciones";
const CONTRATOS_TRABAJO = "contratos_trabajo";
/** Búsqueda de fichas por RUT: tamaño de página y techo anti-abuso. */
const LOTE_FICHAS_POR_RUT = 300;
const MAX_FICHAS_POR_RUT = 3000;

/** Cuentas por pagar (sueldo y Previred) que nacieron de una liquidación. */
function cuentasDeLaLiquidacion(
  db: ReturnType<typeof adminDb>,
  organizationId: string,
  liquidacionId: string,
) {
  return db
    .collection("finanzas_facturacion")
    .where("organizationId", "==", organizationId)
    .where("liquidacionId", "==", liquidacionId);
}

export interface DatosOrganizacion {
  id: string;
  nombre: string;
  rut: string;
}

export class LiquidacionAdminRepository {
  /**
   * Lee una liquidación y verifica que pertenezca a la organización indicada.
   * Devuelve null si no existe O si es de otro tenant — deliberadamente el
   * mismo resultado en ambos casos: distinguirlos permitiría a un usuario
   * sondear qué ids existen en otras empresas.
   */
  async getLiquidacion(
    id: string,
    organizationId: string,
  ): Promise<LiquidacionSueldo | null> {
    const snap = await adminDb().collection(LIQUIDACIONES).doc(id).get();
    if (!snap.exists) return null;
    const data = snap.data() as LiquidacionSueldo;
    if (data.organizationId !== organizationId) return null;
    return data;
  }

  /**
   * Lectura SIN filtro de organización, exclusiva para la verificación pública
   * de un documento impreso (`/portal/verificar/[id]`).
   *
   * Es la única lectura del sistema que no exige tenant, y por eso el llamador
   * está obligado a validar antes el código de verificación impreso en el
   * documento: sin ese código no se revela absolutamente nada. Devolver aquí el
   * documento completo no expone datos por sí solo — la ruta decide qué
   * campos publica, y publica un subconjunto mínimo y enmascarado.
   */
  async getLiquidacionParaVerificacion(
    id: string,
  ): Promise<LiquidacionSueldo | null> {
    const snap = await adminDb().collection(LIQUIDACIONES).doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as LiquidacionSueldo;
  }

  /** Liquidaciones de un trabajador, más reciente primero. */
  async listLiquidacionesPorTrabajador(
    organizationId: string,
    trabajadorId: string,
  ): Promise<LiquidacionSueldo[]> {
    const snap = await adminDb()
      .collection(LIQUIDACIONES)
      .where("organizationId", "==", organizationId)
      .where("trabajadorId", "==", trabajadorId)
      .limit(120) // ~10 años de liquidaciones mensuales: suficiente y acotado
      .get();

    return snap.docs
      .map((d) => d.data() as LiquidacionSueldo)
      .sort((a, b) => b.periodo.localeCompare(a.periodo));
  }

  /**
   * Registra la emisión del PDF oficial.
   *
   * `update` (no `set merge`) a propósito: si el documento desapareció entre la
   * lectura y la escritura, esto falla en vez de resucitarlo con datos
   * parciales — una liquidación reconstruida a medias es peor que un error.
   */
  async registrarEmision(
    id: string,
    organizationId: string,
    datos: {
      pdfStoragePath: string;
      pdfHash: string;
      contenidoHash: string;
      pdfPresentacion?: string;
      emitidaEn: string;
      notificadaEn?: string;
      estado: LiquidacionSueldo["estado"];
    },
  ): Promise<void> {
    const payload: Record<string, unknown> = {
      pdfStoragePath: datos.pdfStoragePath,
      pdfHash: datos.pdfHash,
      contenidoHash: datos.contenidoHash,
      emitidaEn: datos.emitidaEn,
      estado: datos.estado,
    };
    if (datos.pdfPresentacion) payload.pdfPresentacion = datos.pdfPresentacion;
    if (datos.notificadaEn) payload.notificadaEn = datos.notificadaEn;
    // Sus cuentas por pagar dejan de ser «borrador» en la misma escritura.
    const db = adminDb();
    const cuentas = await cuentasDeLaLiquidacion(db, organizationId, id).get();
    const lote = db.batch();
    lote.update(db.collection(LIQUIDACIONES).doc(id), payload);
    for (const c of cuentas.docs) {
      if (c.data().liquidacionBorrador === true) lote.update(c.ref, { liquidacionBorrador: false });
    }
    await lote.commit();
  }

  /**
   * El PDF de una liquidación ya emitida se volvió a generar con otro aspecto
   * (logo nuevo, diseño nuevo o la firma del trabajador). Las cifras son las
   * mismas — quien llama ya comprobó que `contenidoHash` no cambió —, así que
   * solo se actualizan la huella del archivo y la de su presentación.
   */
  async registrarPdfRehecho(
    id: string,
    datos: { pdfHash: string; pdfPresentacion: string; pdfRehechoEn: string },
  ): Promise<void> {
    await adminDb().collection(LIQUIDACIONES).doc(id).update({
      pdfHash: datos.pdfHash,
      pdfPresentacion: datos.pdfPresentacion,
      pdfRehechoEn: datos.pdfRehechoEn,
    });
  }

  /**
   * Transición emitida -> pagada, condicional dentro de una transacción para
   * que un doble clic no pise la fecha original ni se pague algo no emitido.
   * La cuenta por pagar del sueldo queda pagada en la misma transacción: antes
   * seguía «Pendiente» en Finanzas y el flujo de caja volvía a contarla.
   */
  async marcarPagada(
    id: string,
    organizationId: string,
    pagadaEn: string,
  ): Promise<
    | { ok: true }
    | { ok: false; motivo: "no_encontrada" | "no_pagable"; detalle?: string }
  > {
    const db = adminDb();
    const ref = db.collection(LIQUIDACIONES).doc(id);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists)
        return { ok: false as const, motivo: "no_encontrada" as const };
      const data = snap.data() as LiquidacionSueldo;
      if (data.organizationId !== organizationId) {
        return { ok: false as const, motivo: "no_encontrada" as const };
      }
      const motivo = motivoNoPagable(data);
      if (motivo)
        return {
          ok: false as const,
          motivo: "no_pagable" as const,
          detalle: motivo,
        };
      const cuentas = await tx.get(cuentasDeLaLiquidacion(db, organizationId, id));
      tx.update(ref, { estado: "pagada", pagadaEn });
      for (const c of cuentas.docs) {
        const cuenta = c.data();
        if (cuenta.concepto !== "sueldo_liquido" || cuenta.estado !== "Pendiente") continue;
        tx.update(c.ref, {
          estado: "Pagada",
          fechaPago: fechaISOChile(new Date(pagadaEn)),
          liquidacionBorrador: false,
          updatedAt: pagadaEn,
        });
      }
      return { ok: true as const };
    });
  }

  /** Guarda el resultado del último intento de aviso por correo (también fallos). */
  async registrarEnvioCorreo(
    id: string,
    envio: EnvioCorreoLiquidacion,
  ): Promise<void> {
    const limpio: Record<string, unknown> = { estado: envio.estado, en: envio.en };
    if (envio.destinatario) limpio.destinatario = envio.destinatario;
    if (envio.motivo) limpio.motivo = envio.motivo.slice(0, 300);
    await adminDb()
      .collection(LIQUIDACIONES)
      .doc(id)
      .update({ envioCorreo: limpio });
  }

  /** Liquidaciones de un periodo (`YYYY-MM`) de la organización. */
  async listLiquidacionesPorPeriodo(
    organizationId: string,
    periodo: string,
  ): Promise<LiquidacionSueldo[]> {
    const snap = await adminDb()
      .collection(LIQUIDACIONES)
      .where("organizationId", "==", organizationId)
      .where("periodo", "==", periodo)
      .limit(1000)
      .get();
    return snap.docs.map((d) => d.data() as LiquidacionSueldo);
  }

  /** Marca la notificación al trabajador (envío de correo efectivamente aceptado). */
  async registrarNotificacion(id: string, notificadaEn: string): Promise<void> {
    await adminDb().collection(LIQUIDACIONES).doc(id).update({ notificadaEn });
  }

  /**
   * Firma "recibí conforme" del trabajador.
   *
   * Condicional dentro de una transacción: si la liquidación YA estaba firmada,
   * no se sobrescribe. La firma es un acto único con fecha e IP propias; que un
   * segundo POST (doble clic, reintento del navegador) reescriba la fecha
   * original destruiría la evidencia de cuándo ocurrió realmente.
   */
  async firmarLiquidacion(
    id: string,
    organizationId: string,
    trabajadorId: string,
    firma: { firmadaEn: string; firmaIp: string },
  ): Promise<{ ok: boolean; motivo?: "no_encontrada" | "ya_firmada" }> {
    const db = adminDb();
    const ref = db.collection(LIQUIDACIONES).doc(id);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists)
        return { ok: false as const, motivo: "no_encontrada" as const };

      const data = snap.data() as LiquidacionSueldo;
      // Doble verificación de pertenencia: organización Y titular. Un
      // trabajador solo puede firmar SU liquidación, nunca la de un colega.
      if (
        data.organizationId !== organizationId ||
        data.trabajadorId !== trabajadorId
      ) {
        return { ok: false as const, motivo: "no_encontrada" as const };
      }
      if (data.firmadaEn) {
        return { ok: false as const, motivo: "ya_firmada" as const };
      }

      tx.update(ref, { firmadaEn: firma.firmadaEn, firmaIp: firma.firmaIp });
      return { ok: true as const };
    });
  }

  /** Lee un trabajador validando tenant. */
  async getTrabajador(
    trabajadorId: string,
    organizationId: string,
  ): Promise<Trabajador | null> {
    const snap = await adminDb()
      .collection(TRABAJADORES)
      .doc(trabajadorId)
      .get();
    if (!snap.exists) return null;
    const data = snap.data() as Trabajador;
    if (data.organizationId !== organizationId) return null;
    return { ...data, id: snap.id };
  }

  /**
   * Devuelve TODAS las fichas cuyo campo `rut` calza con el RUT (forma canónica
   * `12345678-5`), de cualquier organización.
   *
   * ── SEC-01 (auditoría 11-dic-2026) ───────────────────────────────────────
   * Antes este método devolvía "la primera ficha" y prefería la que tuviera
   * `portalUid` y `portalEmail`. Esos campos (y `rut`, y los correos) los puede
   * escribir desde el navegador cualquier usuario de RR.HH. de CUALQUIER
   * organización con plan Pro, así que una ficha inventada podía "ganarle" a la
   * real y quedarse con el enlace de recuperación de la cuenta de otra persona.
   *
   * Ahora el repositorio solo entrega los candidatos, SIN elegir. Quien decide
   * cuál es la ficha legítima es `resolverCuentaPortalPorRut`, que no confía en
   * la ficha sino en los claims de la cuenta de Firebase Auth (que solo escribe
   * el servidor). No hay `break` entre formas: se juntan las dos para que el
   * resultado no dependa del orden de las consultas.
   *
   * Se consultan DOS formas porque los RUT guardados no están garantizadamente
   * normalizados (con o sin puntos).
   */
  async buscarFichasPorRut(rutCanonico: string): Promise<Trabajador[]> {
    const [cuerpo, dv] = rutCanonico.split("-");
    if (!cuerpo || !dv) return [];

    // Con puntos: 12.345.678-5
    const conPuntos = `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;
    const formas = [rutCanonico, conPuntos];

    // Sin tope fijo de 10 (M-2, revisión 11-dic-2026): con `limit(10)` quien creara
    // muchas fichas con el RUT ajeno podía dejar fuera a la ficha legítima. Se
    // recorre por páginas ordenadas por id; el techo `MAX_FICHAS_POR_RUT` solo
    // acota el costo ante abuso y, si se alcanza, queda registrado.
    const porId = new Map<string, Trabajador>();
    for (const forma of formas) {
      let ultimo: FirebaseFirestore.QueryDocumentSnapshot | undefined;
      while (porId.size < MAX_FICHAS_POR_RUT) {
        let q = adminDb()
          .collection(TRABAJADORES)
          .where("rut", "==", forma)
          .orderBy(FieldPath.documentId())
          .limit(LOTE_FICHAS_POR_RUT);
        if (ultimo) q = q.startAfter(ultimo);
        const snap = await q.get();
        for (const doc of snap.docs) {
          porId.set(doc.id, { ...(doc.data() as Trabajador), id: doc.id });
        }
        if (snap.docs.length < LOTE_FICHAS_POR_RUT) break;
        ultimo = snap.docs[snap.docs.length - 1];
      }
    }
    if (porId.size >= MAX_FICHAS_POR_RUT) {
      console.warn(
        `[LiquidacionAdminRepository] Un RUT alcanzó el tope de ${MAX_FICHAS_POR_RUT} fichas al buscar la cuenta del portal.`,
      );
    }
    return [...porId.values()];
  }

  /** Vincula la cuenta de portal (uid de Firebase Auth) a la ficha del trabajador. */
  async vincularCuentaPortal(
    trabajadorId: string,
    datos: { portalUid: string; portalEmail: string; portalInvitadoEn: string },
  ): Promise<void> {
    await adminDb().collection(TRABAJADORES).doc(trabajadorId).update({
      portalUid: datos.portalUid,
      portalEmail: datos.portalEmail,
      portalInvitadoEn: datos.portalInvitadoEn,
    });
  }

  /**
   * Desvincula la cuenta de portal de la ficha (revocación de acceso).
   *
   * Antes la revocación solo deshabilitaba la cuenta en Firebase Auth y
   * dejaba `portalUid` puesto en la ficha: la tarjeta de RRHH seguía
   * diciendo «Habilitado» y desde la ficha no había forma de saber que el
   * acceso estaba cortado.
   *
   * La cuenta de Auth NO se borra: las firmas y liquidaciones ya firmadas
   * apuntan a ese uid y deben seguir siendo trazables. Solo se suelta el
   * vínculo con la ficha.
   */
  async desvincularCuentaPortal(
    trabajadorId: string,
    organizationId: string,
  ): Promise<void> {
    const ref = adminDb().collection(TRABAJADORES).doc(trabajadorId);
    const snap = await ref.get();
    if (!snap.exists) return;
    const data = snap.data() as { organizationId?: string };
    if (data.organizationId !== organizationId) {
      throw new Error("El trabajador no pertenece a la organización.");
    }
    await ref.update({
      portalUid: FieldValue.delete(),
      portalEmail: FieldValue.delete(),
      portalInvitadoEn: FieldValue.delete(),
    });
  }

  /**
   * Actualiza campos de la ficha del trabajador, validando tenant.
   *
   * Reemplaza a `RRHHDocumentosRepository.actualizarTrabajador`, que usa el
   * SDK cliente: llamado desde un route handler salía sin autenticar y
   * Firestore lo rechazaba, así que corregir la dirección desde el portal del
   * trabajador devolvía siempre "Error al actualizar el perfil".
   *
   * QUÉ campos se pueden tocar es decisión de QUIEN llama, no de acá: el
   * portal permite 7 campos de contacto y el panel de RRHH permitirá la ficha
   * completa. El repositorio solo garantiza que no se escriba en la ficha de
   * otra organización — el Admin SDK salta las Firestore Rules, así que esta
   * comprobación es la única que queda.
   *
   * Devuelve `false` si la ficha no existe o es de otro tenant, para que el
   * llamador responda 404 en vez de un éxito silencioso.
   */
  async actualizarTrabajador(
    trabajadorId: string,
    organizationId: string,
    cambios: Record<string, unknown>,
  ): Promise<boolean> {
    if (Object.keys(cambios).length === 0) return false;

    const ref = adminDb().collection(TRABAJADORES).doc(trabajadorId);
    const snap = await ref.get();
    if (!snap.exists) return false;
    if ((snap.data() as Trabajador).organizationId !== organizationId)
      return false;

    // `organizationId` e `id` nunca se sobrescriben: mover una ficha de
    // organización no es una edición de perfil, es una migración de datos.
    const {
      organizationId: _org,
      id: _id,
      ...seguros
    } = cambios as Record<string, unknown>;
    void _org;
    void _id;
    if (Object.keys(seguros).length === 0) return false;

    await ref.update({ ...seguros, actualizadoEn: new Date().toISOString() });
    return true;
  }

  /**
   * Suma de días de vacaciones aprobados de UN trabajador — usada dentro de
   * la transacción de aprobación, donde se necesita el saldo de una sola
   * persona antes de descontar la solicitud que se está aprobando.
   */
  async diasFeriadoUsados(
    trabajadorId: string,
    organizationId: string,
  ): Promise<number> {
    const snap = await adminDb()
      .collection(VACACIONES)
      .where("organizationId", "==", organizationId)
      .where("trabajadorId", "==", trabajadorId)
      .where("estado", "==", "Aprobado")
      .get();

    let total = 0;
    for (const doc of snap.docs) {
      if (!esSolicitudDeFeriado(doc.data().tipo)) continue;
      const dias = Number(doc.data().dias);
      if (Number.isFinite(dias) && dias > 0) total += dias;
    }
    return total;
  }

  /**
   * Igual que `diasFeriadoUsados`, pero para TODA la nómina de una
   * organización en una sola consulta — evita el N+1 de llamar al método de
   * arriba una vez por trabajador desde el cron diario, el badge de
   * notificaciones o el panel de vencimientos.
   */
  async diasFeriadoUsadosPorOrganizacion(
    organizationId: string,
  ): Promise<Map<string, number>> {
    const snap = await adminDb()
      .collection(VACACIONES)
      .where("organizationId", "==", organizationId)
      .where("estado", "==", "Aprobado")
      .get();

    const porTrabajador = new Map<string, number>();
    for (const doc of snap.docs) {
      const data = doc.data();
      if (!esSolicitudDeFeriado(data.tipo)) continue;
      const trabajadorId = data.trabajadorId as string | undefined;
      const dias = Number(data.dias);
      if (!trabajadorId || !Number.isFinite(dias) || dias <= 0) continue;
      porTrabajador.set(
        trabajadorId,
        (porTrabajador.get(trabajadorId) ?? 0) + dias,
      );
    }
    return porTrabajador;
  }

  /**
   * Contratos históricos de la organización (`contratos_trabajo`: uno por cada
   * alta o renovación). Alimentan las alertas de vencimiento: término pactado,
   * segunda renovación (Art. 159 N°4 CT) y contrato firmado (Art. 9 CT). Una
   * sola consulta para toda la nómina.
   */
  async contratosPorOrganizacion(organizationId: string): Promise<ContratoDelTrabajador[]> {
    const snap = await adminDb()
      .collection(CONTRATOS_TRABAJO)
      .where("organizationId", "==", organizationId)
      .get();
    return snap.docs.map((d) => d.data() as ContratoDelTrabajador);
  }

  /**
   * Datos de la organización para el membrete del documento.
   *
   * Si faltan, se devuelven vacíos en vez de inventar un RUT: un RUT ficticio
   * impreso en un documento laboral es peor que un campo en blanco.
   */
  /**
   * Perfil completo de la organización (razón social, RUT, giro…) para
   * documentos y correos. Las rutas API no pueden usar `organizacionService`
   * (SDK cliente): en el servidor no hay sesión y las reglas lo deniegan.
   */
  async getOrganizacionCompleta(
    organizationId: string,
  ): Promise<Organizacion | null> {
    const snap = await adminDb()
      .collection(ORGANIZACIONES)
      .doc(organizationId)
      .get();
    if (!snap.exists) return null;
    return { ...(snap.data() as Organizacion), id: snap.id };
  }

  async getOrganizacion(organizationId: string): Promise<DatosOrganizacion> {
    const snap = await adminDb()
      .collection(ORGANIZACIONES)
      .doc(organizationId)
      .get();
    const data = (snap.data() ?? {}) as Record<string, unknown>;
    return {
      id: organizationId,
      nombre: (data.nombre as string) ?? "Organización",
      rut: (data.rut as string) ?? "",
    };
  }
}

export const liquidacionAdminRepository = new LiquidacionAdminRepository();
