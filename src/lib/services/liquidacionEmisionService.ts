/**
 * OBRAPRO CHILE — Servicio de aplicación: emisión de Liquidaciones de Sueldo.
 *
 * SERVER-ONLY. Orquesta el caso de uso completo "emitir la liquidación oficial
 * y avisarle al trabajador": validaciones de negocio, generación del PDF,
 * persistencia y notificación.
 *
 * Vive en la capa de servicios y no dentro de la ruta API por la razón que
 * marca `docs/audit/19_RECOMMENDATIONS.md` (#4): las rutas no deben contener
 * lógica transaccional ni hablar con Firestore. La ruta se limita a autenticar,
 * validar el input y traducir el resultado a HTTP.
 */
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import {
  generarYSubirLiquidacionPdf,
  descargarPdfLiquidacion,
  numeroDocumento,
  huellaPresentacionLiquidacion,
  contenidoHashLiquidacion,
} from "@/lib/services/pdf/liquidacionPdfService";
import { enviarEmailLiquidacion } from "@/lib/services/email/liquidacion";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import type {
  EnvioCorreoLiquidacion,
  LiquidacionSueldo,
} from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";
import { adminDb } from "@/lib/firebaseAdmin";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";

/** Nombre de la obra para el documento (nunca el id). Vacío si no se encuentra. */
async function nombreProyecto(
  proyectoId: string | undefined,
): Promise<string | undefined> {
  if (!proyectoId) return undefined;
  try {
    const snap = await adminDb().collection("proyectos").doc(proyectoId).get();
    const nombre = snap.exists
      ? (snap.data()?.nombre as string | undefined)
      : undefined;
    return nombre?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * El estado de entrega es información de apoyo: si no se puede guardar, la
 * emisión (que ya ocurrió) no debe fallar por eso.
 */
async function guardarEnvio(
  liquidacionId: string,
  envio: EnvioCorreoLiquidacion,
): Promise<void> {
  try {
    await liquidacionAdminRepository.registrarEnvioCorreo(liquidacionId, envio);
  } catch (err) {
    console.warn("[liquidacionEmisionService] No se guardó envioCorreo:", err);
  }
}

/** Cuántos periodos anteriores se grafican en el histórico del documento. */
const MESES_HISTORICO = 6;

export type MotivoRechazo =
  "no_encontrada" | "ya_firmada" | "sin_datos_trabajador";

export interface EmitirLiquidacionInput {
  liquidacionId: string;
  organizationId: string;
  /** uid del usuario de RRHH que ejecuta la emisión (para la bitácora). */
  actorUid: string;
  actorRol?: string;
  /** Origen público de la app, para los enlaces del correo y del QR. */
  appOrigin: string;
  ipCliente?: string;
  /** Si es false, se emite el PDF pero no se envía correo. */
  notificar: boolean;
}

export interface EmitirLiquidacionResultado {
  ok: boolean;
  motivo?: MotivoRechazo;
  liquidacionId?: string;
  codigoVerificacion?: string;
  pdfHash?: string;
  /** Estado real del envío — nunca se reporta "enviado" sin haberlo enviado. */
  correo?: {
    intentado: boolean;
    enviado: boolean;
    destinatario?: string;
    adjuntoIncluido?: boolean;
    error?: string;
  };
}

const fmtCLP = (n: number) => formatCLPCanonical(Math.round(n));

/**
 * Dirección de contacto del trabajador, en orden de preferencia.
 *
 * Delegado en `correoDeTrabajador` (Parte D, 2026-10-21): antes prefería
 * `portalEmail`, que para las cuentas habilitadas por RUT es el correo
 * SINTÉTICO `rut@portal.obrapro.cl` — un buzón que no existe. Enviar ahí la
 * liquidación hacía que nunca llegara y que Resend la aceptara igual (así que
 * `notificadaEn` quedaba marcado y nadie reintentaba). Ahora el orden es
 * personal → empresa → portal (solo si el del portal es real).
 */
export function resolverEmailTrabajador(t: Trabajador): string | undefined {
  return correoDeTrabajador(t) ?? undefined;
}

/** Serie de líquidos anteriores, del más antiguo al más reciente. */
function construirHistorico(
  todas: LiquidacionSueldo[],
  periodoActual: string,
): { periodo: string; monto: number }[] {
  return todas
    .filter((l) => l.periodo < periodoActual && l.estado !== "borrador")
    .sort((a, b) => a.periodo.localeCompare(b.periodo))
    .slice(-MESES_HISTORICO)
    .map((l) => ({ periodo: l.periodo, monto: l.alcanceLiquido }));
}

export const liquidacionEmisionService = {
  /**
   * Emite el PDF oficial de una liquidación y (opcionalmente) se lo envía al
   * trabajador.
   *
   * Reglas de negocio aplicadas aquí y no en la UI:
   *  - Una liquidación YA FIRMADA no se re-emite. Regenerar el documento que el
   *    trabajador declaró recibir conforme dejaría una firma apuntando a un
   *    archivo que ya no existe; para corregir, se emite el periodo de nuevo
   *    como un documento distinto.
   *  - El estado nunca retrocede: emitir una liquidación "pagada" no la
   *    devuelve a "emitida".
   */
  async emitirYNotificar(
    input: EmitirLiquidacionInput,
  ): Promise<EmitirLiquidacionResultado> {
    const { liquidacionId, organizationId, appOrigin } = input;

    const liq = await liquidacionAdminRepository.getLiquidacion(
      liquidacionId,
      organizationId,
    );
    if (!liq) return { ok: false, motivo: "no_encontrada" };
    if (liq.firmadaEn) return { ok: false, motivo: "ya_firmada" };

    const [trabajador, empresa, todasDelTrabajador] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(
        liq.trabajadorId,
        organizationId,
      ),
      liquidacionAdminRepository.getOrganizacionCompleta(organizationId),
      liquidacionAdminRepository.listLiquidacionesPorTrabajador(
        organizationId,
        liq.trabajadorId,
      ),
    ]);

    // El PDF se arma con el SNAPSHOT guardado en la liquidación (nombre y RUT
    // al momento de emitir), no con la ficha viva: así el documento no cambia
    // si el trabajador se cambia el apellido después. La ficha solo aporta
    // datos de contexto no legales (cargo, proyecto) y el correo de contacto.
    const [nombresSnap, ...apellidosSnap] = liq.trabajadorNombre
      .trim()
      .split(/\s+/);

    const pdf = await generarYSubirLiquidacionPdf({
      liquidacion: liq,
      trabajador: {
        nombres: nombresSnap ?? liq.trabajadorNombre,
        apellidos: apellidosSnap.join(" "),
        rut: liq.trabajadorRut,
        cargo: trabajador?.cargoId,
        // Antes se imprimía el ID del proyecto en vez de su nombre.
        proyectoNombre: await nombreProyecto(
          liq.proyectoId ?? trabajador?.proyectoId,
        ),
        fechaIngreso: trabajador?.fechaIngreso,
      },
      // Membrete completo con el logo que la empresa subió en su perfil.
      empresa: empresaDocumentoDesdeOrganizacion(
        empresa as unknown as Record<string, unknown>,
      ),
      historico: construirHistorico(todasDelTrabajador, liq.periodo),
      appOrigin,
    });

    const emitidaEn = new Date().toISOString();
    const nuevoEstado: LiquidacionSueldo["estado"] =
      liq.estado === "pagada" ? "pagada" : "emitida";

    await liquidacionAdminRepository.registrarEmision(liq.id, organizationId, {
      pdfStoragePath: pdf.storagePath,
      pdfHash: pdf.pdfHash,
      contenidoHash: pdf.contenidoHash,
      pdfPresentacion: pdf.presentacionHash,
      emitidaEn,
      estado: nuevoEstado,
    });

    // ── Notificación ────────────────────────────────────────────────────────
    const correo: NonNullable<EmitirLiquidacionResultado["correo"]> = {
      intentado: false,
      enviado: false,
    };

    const destinatario = trabajador
      ? resolverEmailTrabajador(trabajador)
      : undefined;

    if (input.notificar && destinatario) {
      correo.intentado = true;
      correo.destinatario = destinatario;

      const envio = await enviarEmailLiquidacion({
        destinatario,
        trabajadorNombre: liq.trabajadorNombre,
        organizacionNombre:
          empresa?.razonSocial ?? empresa?.nombre ?? "Tu empleador",
        periodo: liq.periodo,
        liquidoFormateado: fmtCLP(liq.alcanceLiquido),
        portalUrl: `${appOrigin.replace(/\/+$/, "")}/portal`,
        codigoVerificacion: pdf.codigoVerificacion,
        pdfBuffer: pdf.buffer,
        nombreArchivoPdf: `Liquidacion_${liq.periodo}_${liq.trabajadorRut}.pdf`,
        liquidacionId,
        organizationId,
      });

      correo.enviado = envio.ok;
      correo.adjuntoIncluido = envio.adjuntoIncluido;
      if (!envio.ok) correo.error = envio.error;

      // `notificadaEn` SOLO se escribe si el proveedor aceptó el envío. Un
      // campo que dice "notificado" sin correo enviado es peor que vacío:
      // nadie vuelve a intentarlo y el trabajador nunca se entera.
      if (envio.ok) {
        await liquidacionAdminRepository.registrarNotificacion(
          liq.id,
          new Date().toISOString(),
        );
      }
      await guardarEnvio(liq.id, {
        estado: envio.ok ? "enviada" : "error",
        en: new Date().toISOString(),
        destinatario,
        motivo: envio.ok ? undefined : (envio.error ?? "Error de envío"),
      });
    } else if (input.notificar && !destinatario) {
      correo.intentado = true;
      correo.error =
        "El trabajador no tiene un correo real registrado (personal o de empresa). La cuenta del portal por RUT no recibe correo.";
      await guardarEnvio(liq.id, {
        estado: "sin_correo",
        en: new Date().toISOString(),
        motivo: correo.error,
      });
    }

    await registrarAuditoria({
      organizationId,
      entidad: "liquidacion_sueldo",
      entidadId: liq.id,
      accion: "emitida",
      realizadoPor: input.actorUid,
      rolUsuario: input.actorRol,
      valorNuevo: {
        periodo: liq.periodo,
        estado: nuevoEstado,
        pdfHash: pdf.pdfHash,
        contenidoHash: pdf.contenidoHash,
        correoEnviado: correo.enviado,
      },
      motivo: `Emisión de liquidación ${numeroDocumento(liq)}`,
      ipCliente: input.ipCliente,
    });

    return {
      ok: true,
      liquidacionId: liq.id,
      codigoVerificacion: pdf.codigoVerificacion,
      pdfHash: pdf.pdfHash,
      correo,
    };
  },

  /**
   * Obtiene los bytes del PDF de una liquidación.
   *
   * Sirve el PDF guardado en Storage mientras siga vigente. Se vuelve a generar
   * (y se guarda en el mismo lugar) cuando:
   *   - no hay PDF guardado o Storage no responde, o
   *   - cambió su presentación: la empresa subió o cambió su logo o su
   *     domicilio después de emitir, el trabajador firmó, o cambió el diseño
   *     (`VERSION_FORMATO_LIQUIDACION`).
   *
   * Antes el portal entregaba para siempre el archivo de la emisión: una
   * liquidación emitida antes de subir el logo nunca lo mostraba.
   *
   * Nunca se rehace un documento emitido si sus CIFRAS cambiaron desde la
   * emisión (`contenidoHash` distinto): ahí se sirve el archivo original, que
   * es el que recibió el trabajador.
   */
  async obtenerPdf(
    liquidacionId: string,
    organizationId: string,
    appOrigin: string,
  ): Promise<{ buffer: Buffer; rut: string; periodo: string } | null> {
    const liq = await liquidacionAdminRepository.getLiquidacion(
      liquidacionId,
      organizationId,
    );
    if (!liq) return null;

    const organizacion =
      await liquidacionAdminRepository.getOrganizacionCompleta(organizationId);
    const empresa = empresaDocumentoDesdeOrganizacion(
      organizacion as unknown as Record<string, unknown>,
    );
    const presentacionActual = huellaPresentacionLiquidacion(liq, empresa);
    const cifrasIntactas =
      !liq.contenidoHash || contenidoHashLiquidacion(liq) === liq.contenidoHash;

    if (liq.pdfStoragePath) {
      const vigente = liq.pdfPresentacion === presentacionActual;
      if (vigente || !cifrasIntactas) {
        const almacenado = await descargarPdfLiquidacion(liq.pdfStoragePath);
        if (almacenado) {
          return {
            buffer: almacenado,
            rut: liq.trabajadorRut,
            periodo: liq.periodo,
          };
        }
      }
    }

    // Regenerar con los mismos datos y la presentación de hoy.
    const [trabajador, todasDelTrabajador] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(
        liq.trabajadorId,
        organizationId,
      ),
      liquidacionAdminRepository.listLiquidacionesPorTrabajador(
        organizationId,
        liq.trabajadorId,
      ),
    ]);

    const [nombresSnap, ...apellidosSnap] = liq.trabajadorNombre
      .trim()
      .split(/\s+/);

    const pdf = await generarYSubirLiquidacionPdf({
      liquidacion: liq,
      trabajador: {
        nombres: nombresSnap ?? liq.trabajadorNombre,
        apellidos: apellidosSnap.join(" "),
        rut: liq.trabajadorRut,
        cargo: trabajador?.cargoId,
        proyectoNombre: await nombreProyecto(
          liq.proyectoId ?? trabajador?.proyectoId,
        ),
        fechaIngreso: trabajador?.fechaIngreso,
      },
      empresa,
      historico: construirHistorico(todasDelTrabajador, liq.periodo),
      appOrigin,
    });

    // Solo una liquidación ya emitida tiene un PDF oficial que actualizar. Si
    // anotarlo falla, igual se entrega el documento: la próxima descarga lo
    // vuelve a intentar.
    if (liq.pdfStoragePath && cifrasIntactas) {
      try {
        await liquidacionAdminRepository.registrarPdfRehecho(liq.id, {
          pdfHash: pdf.pdfHash,
          pdfPresentacion: pdf.presentacionHash,
          pdfRehechoEn: new Date().toISOString(),
        });
      } catch (err) {
        console.warn(
          "[liquidacionEmisionService] No se pudo anotar el PDF rehecho:",
          err instanceof Error ? err.message : err,
        );
      }
    }

    return { buffer: pdf.buffer, rut: liq.trabajadorRut, periodo: liq.periodo };
  },
};
