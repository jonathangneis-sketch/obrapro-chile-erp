import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const db = adminDb();
    const docs: any[] = [];

    // 1. Obtener Contratos
    //
    // Se excluyen los "borrador" (mismo criterio que `/api/portal/contratos`):
    // son trabajo interno de RRHH que todavía puede cambiar, no algo que el
    // trabajador deba ver ni pueda firmar.
    //
    // `estado`/`firmado` reflejan lo que de verdad hay en Firestore — antes
    // el front (`documentos/page.tsx`) directamente INVENTABA un "pendiente"
    // forzando el primer documento de la lista, porque esta ruta nunca
    // producía ese estado. Ahora si un contrato no está firmado, se ve como
    // "pendiente" de verdad, y si todos ya están firmados no se fuerza nada.
    const contratosSnap = await db.collection("contratos_trabajo")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();

    contratosSnap.forEach(doc => {
      const data = doc.data();
      if (data.estadoContrato === "borrador") return;
      const firmado = Boolean(data.firmado || data.firmadaEn);
      docs.push({
        id: doc.id,
        tipo: "Contrato",
        titulo: "Contrato de Trabajo",
        fecha: data.fechaInicio ?? data.creadoEn ?? null,
        url: data.urlDocumento ?? data.pdfStoragePath ?? null,
        estado: firmado ? "firmado" : "pendiente",
        firmado,
      });
    });

    // 2. Obtener Finiquitos (mismo criterio de `firmado` real que Contratos).
    const finiquitosSnap = await db.collection("finiquitos")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();

    finiquitosSnap.forEach(doc => {
      const data = doc.data();
      const firmado = Boolean(data.firmado || data.firmadaEn);
      docs.push({
        id: doc.id,
        tipo: "Finiquito",
        titulo: "Finiquito Laboral",
        fecha: data.fechaFiniquito ?? data.creadoEn ?? null,
        url: data.urlDocumento ?? data.pdfStoragePath ?? null,
        estado: firmado ? "firmado" : "pendiente",
        firmado,
      });
    });

    // 3. Documentos Adjuntos de RRHH (EPP, ODI, Contrato firmado físico)
    const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    if (trabajadorSnap.exists) {
      const data = trabajadorSnap.data();
      const docsRRHH = data?.documentos || {};
      
      if (docsRRHH.eppUrl) {
        docs.push({
          id: `epp_${sesion.trabajadorId}`,
          tipo: "EPP",
          titulo: "Comprobante Entrega EPP",
          fecha: docsRRHH.eppFecha ?? null,
          url: docsRRHH.eppUrl,
          estado: "firmado",
          firmado: true,
        });
      }
      if (docsRRHH.odiUrl) {
        docs.push({
          id: `odi_${sesion.trabajadorId}`,
          tipo: "ODI",
          titulo: "Obligación de Informar (ODI)",
          fecha: docsRRHH.odiFecha ?? null,
          url: docsRRHH.odiUrl,
          estado: "firmado",
          firmado: true,
        });
      }
      if (docsRRHH.contratoUrl) {
        docs.push({
          id: `contrato_fisico_${sesion.trabajadorId}`,
          tipo: "Contrato",
          titulo: "Contrato de Trabajo (Copia Física)",
          fecha: docsRRHH.contratoFecha ?? null,
          url: docsRRHH.contratoUrl,
          estado: "firmado",
          firmado: true,
        });
      }
    }
    // 4. Obtener Comprobantes de Vacaciones Aprobadas
    const vacacionesSnap = await db.collection("vacaciones")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .where("estado", "==", "Aprobado")
      .get();
      
    vacacionesSnap.forEach(doc => {
      const data = doc.data();
      if (data.comprobanteUrl) {
        docs.push({
          id: doc.id,
          tipo: "Permiso",
          titulo: "Comprobante de Feriado Legal",
          fecha: data.aprobadoEn ?? data.creadoEn ?? null,
          url: data.comprobanteUrl,
          estado: "aprobado",
          firmado: true,
        });
      }
    });

    // Sort by Date descending (most recent first)
    docs.sort((a, b) => {
      const dateA = a.fecha?.toDate ? a.fecha.toDate().getTime() : (new Date(a.fecha || 0)).getTime();
      const dateB = b.fecha?.toDate ? b.fecha.toDate().getTime() : (new Date(b.fecha || 0)).getTime();
      return dateB - dateA;
    });

    return NextResponse.json({ ok: true, documentos: docs });
  } catch (error) {
    console.error("[api/portal/documentos] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar tus documentos." }, { status: 500 });
  }
}
