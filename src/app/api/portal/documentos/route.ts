/**
 * GET /api/portal/documentos
 *
 * Centro de documentos del trabajador autenticado: lo que debe firmar, sus
 * contratos y anexos, finiquitos, documentos de seguridad (ODI y entrega de EPP)
 * y comprobantes de feriado. Todo sale de la sesión (`organizationId` y
 * `trabajadorId` del token), nunca del cliente.
 *
 * ── Qué cambió respecto de la versión anterior ──────────────────────────────
 *  - Las fechas salen como texto ISO o `null` (antes `Timestamp` serializado,
 *    que la pantalla mostraba como «Invalid Date»).
 *  - Ya no se entregan rutas ni URLs de Storage: cada documento trae la ruta de
 *    la API que lo sirve con sesión (`rutaArchivo`) y la que lo firma
 *    (`rutaFirma`), o `null` si no corresponde.
 *  - El comprobante de feriado apuntaba a una ruta de personal de RR.HH. que un
 *    trabajador no podía abrir; ahora se sirve desde `/archivo`.
 *  - Las liquidaciones pendientes de firma se listan con un enlace a
 *    Remuneraciones, donde se revisan y firman.
 *
 * Los contratos en borrador no se muestran: son trabajo interno de RR.HH.
 *
 * Las liquidaciones, contratos y finiquitos se cuentan igual que en el inicio
 * del portal (`contarPorFirmar`), para que ambos números coincidan.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { CAUSAL_FINIQUITO_LABELS, type CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { aIso, aMilis } from "@/lib/portal/documentos/fechasApi";
import { tieneCopiaDigital, tipoContratoTexto, unirDetalle, type DocumentoPortal } from "@/lib/portal/documentos/modelo";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

/** Qué significa firmar un finiquito desde el portal. No reemplaza la ratificación ante ministro de fe. */
const NOTA_FINIQUITO =
  "Al firmar dejas constancia de que revisaste las cifras. Esta firma no reemplaza la ratificación ante un ministro de fe (por ejemplo, un inspector del trabajo o un notario): pregunta a tu empresa cómo se hará.";

const NOTA_SIN_COPIA = "Todavía no hay copia digital para revisar. Pídela a Recursos Humanos antes de firmar.";

type Registro = Record<string, unknown>;

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const db = adminDb();
    const docs: DocumentoPortal[] = [];

    const [contratos, finiquitos, liquidaciones, trabajadorSnap, vacacionesSnap] = await Promise.all([
      documentosLaboralesAdminRepository.listContratosPorTrabajador(sesion.organizationId, sesion.trabajadorId),
      documentosLaboralesAdminRepository.listFiniquitosPorTrabajador(sesion.organizationId, sesion.trabajadorId),
      liquidacionAdminRepository.listLiquidacionesPorTrabajador(sesion.organizationId, sesion.trabajadorId),
      db.collection("trabajadores").doc(sesion.trabajadorId).get(),
      db
        .collection("vacaciones")
        .where("organizationId", "==", sesion.organizationId)
        .where("trabajadorId", "==", sesion.trabajadorId)
        .where("estado", "==", "Aprobado")
        .get(),
    ]);

    // ── Contratos y sus anexos ────────────────────────────────────────────
    for (const c of contratos) {
      if (c.estadoContrato === "borrador") continue;
      const firmado = Boolean(c.firmado || c.firmadaEn);
      const tienePdf = tieneCopiaDigital(c);
      docs.push({
        clave: `contrato_${c.id}`,
        id: c.id,
        categoria: "contrato",
        titulo: "Contrato de trabajo",
        detalle: unirDetalle(tipoContratoTexto(c.tipoContrato), c.cargo, c.proyectoNombre),
        fecha: aIso(c.fechaInicio),
        fechaEtiqueta: "Inicio",
        estado: firmado ? "firmado" : "por_firmar",
        firmadaEn: aIso(c.firmadaEn),
        rutaFirma: firmado ? null : `/api/portal/contratos/${c.id}/firmar`,
        rutaArchivo: tienePdf ? `/api/portal/contratos/${c.id}/pdf` : null,
        enlace: null,
        nota: !firmado && !tienePdf ? NOTA_SIN_COPIA : null,
      });

      (c.anexosFaena ?? []).forEach((a, i) => {
        docs.push({
          clave: `anexo_${c.id}_${a.id ?? i}`,
          id: a.id ?? String(i),
          categoria: "contrato",
          titulo: "Anexo de contrato",
          detalle: unirDetalle(a.descripcion),
          fecha: aIso(a.fecha),
          fechaEtiqueta: "Fecha",
          // Los anexos no se firman desde el portal: se muestran para consulta.
          estado: a.firmado ? "firmado" : "disponible",
          firmadaEn: null,
          rutaFirma: null,
          rutaArchivo: null,
          enlace: null,
          nota: null,
        });
      });
    }

    // ── Finiquitos ────────────────────────────────────────────────────────
    for (const f of finiquitos) {
      const firmado = Boolean(f.firmado || f.firmadaEn);
      const tienePdf = tieneCopiaDigital(f);
      docs.push({
        clave: `finiquito_${f.id}`,
        id: f.id,
        categoria: "finiquito",
        titulo: "Finiquito",
        detalle: CAUSAL_FINIQUITO_LABELS[f.causal as CausalFiniquito] ?? null,
        fecha: aIso(f.fechaTermino),
        fechaEtiqueta: "Término del contrato",
        estado: firmado ? "firmado" : "por_firmar",
        firmadaEn: aIso(f.firmadaEn),
        rutaFirma: firmado ? null : `/api/portal/finiquitos/${f.id}/firmar`,
        rutaArchivo: tienePdf ? `/api/portal/finiquitos/${f.id}/pdf` : null,
        enlace: null,
        nota: firmado ? null : tienePdf ? NOTA_FINIQUITO : `${NOTA_FINIQUITO} ${NOTA_SIN_COPIA}`,
      });
    }

    // ── Liquidaciones que esperan firma (se firman en Remuneraciones) ─────
    for (const l of liquidaciones) {
      if (l.estado === "borrador" || l.firmadaEn || !l.pdfStoragePath) continue;
      docs.push({
        clave: `liquidacion_${l.id}`,
        id: l.id,
        categoria: "liquidacion",
        titulo: "Liquidación de sueldo",
        detalle: l.periodo,
        fecha: aIso(l.emitidaEn) ?? (l.periodo ? `${l.periodo}-01` : null),
        fechaEtiqueta: "Emitida",
        estado: "por_firmar",
        firmadaEn: null,
        rutaFirma: null,
        rutaArchivo: `/api/portal/liquidaciones/${l.id}/pdf`,
        enlace: "/portal/remuneraciones",
        nota: null,
      });
    }

    // ── Seguridad y copia escaneada del contrato (ficha del trabajador) ───
    const ficha = trabajadorSnap.exists ? (trabajadorSnap.data() as Registro) : null;
    if (ficha && ficha.organizationId === sesion.organizationId) {
      const d = (ficha.documentos ?? {}) as Registro;
      const hay = (valor: unknown) => typeof valor === "string" && valor.trim() !== "";

      if (hay(d.odiUrl)) {
        docs.push({
          clave: "odi",
          id: "odi",
          categoria: "seguridad",
          titulo: "ODI: obligación de informar los riesgos",
          detalle: "Te explica los riesgos de tu trabajo y cómo prevenirlos.",
          fecha: aIso(d.odiFecha),
          fechaEtiqueta: "Registrado",
          estado: "disponible",
          firmadaEn: null,
          rutaFirma: null,
          rutaArchivo: "/api/portal/documentos/odi/archivo?tipo=odi",
          enlace: null,
          nota: null,
        });
      }
      if (hay(d.eppUrl)) {
        docs.push({
          clave: "epp",
          id: "epp",
          categoria: "seguridad",
          titulo: "Entrega de elementos de protección (EPP)",
          detalle: "Constancia de los elementos de protección personal que te entregaron.",
          fecha: aIso(d.eppFecha),
          fechaEtiqueta: "Registrado",
          estado: "disponible",
          firmadaEn: null,
          rutaFirma: null,
          rutaArchivo: "/api/portal/documentos/epp/archivo?tipo=epp",
          enlace: null,
          nota: null,
        });
      }
      if (hay(d.contratoUrl)) {
        docs.push({
          clave: "contrato_escaneado",
          id: "contrato_escaneado",
          categoria: "contrato",
          titulo: "Contrato de trabajo (copia escaneada)",
          detalle: "Copia del contrato firmado en papel.",
          fecha: aIso(d.contratoFecha),
          fechaEtiqueta: "Registrado",
          estado: "disponible",
          firmadaEn: null,
          rutaFirma: null,
          rutaArchivo: "/api/portal/documentos/contrato_escaneado/archivo?tipo=contrato_escaneado",
          enlace: null,
          nota: null,
        });
      }
    }

    // ── Comprobantes de feriado aprobados ─────────────────────────────────
    vacacionesSnap.forEach((doc) => {
      const v = doc.data() as Registro;
      if (!v.comprobantePath && !v.comprobanteUrl) return;
      const dias = typeof v.dias === "number" && Number.isFinite(v.dias) ? v.dias : null;
      docs.push({
        clave: `feriado_${doc.id}`,
        id: doc.id,
        categoria: "feriado",
        titulo: "Comprobante de feriado",
        detalle: dias !== null ? `${dias} ${dias === 1 ? "día" : "días"}` : null,
        fecha: aIso(v.aprobadoEn) ?? aIso(v.creadoEn),
        fechaEtiqueta: "Aprobado",
        estado: "disponible",
        firmadaEn: null,
        rutaFirma: null,
        rutaArchivo: `/api/portal/documentos/${doc.id}/archivo?tipo=feriado`,
        enlace: null,
        nota: null,
      });
    });

    // Lo más reciente primero; los que no tienen fecha, al final.
    docs.sort((a, b) => aMilis(b.fecha) - aMilis(a.fecha));

    return json({ ok: true, documentos: docs });
  } catch (error) {
    console.error("[api/portal/documentos] Error:", error);
    return json({ error: "No se pudieron cargar tus documentos." }, 500);
  }
}
