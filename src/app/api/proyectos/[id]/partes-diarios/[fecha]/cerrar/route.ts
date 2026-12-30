import { NextResponse } from "next/server";
import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { guardarPdfTolerante } from "@/lib/services/pdf/storageTolerante";
import {
  renderParteDiarioPdf,
  sha256BufferParteDiario,
  sha256ParteDiario,
} from "@/lib/services/parteDiarioPdfService";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { direccionDeObra } from "@/lib/domain/obra/parteDiario";
import { esRutValido } from "@/lib/rut";

export const runtime = "nodejs";
const ROLES_CIERRE = ["SUPER_ADMIN", "ADMIN", "ITO", "JEFE_TERRENO"] as const;
const texto = (valor: unknown) =>
  typeof valor === "string" ? valor.trim() : "";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; fecha: string }> },
) {
  const auth = await verificarSesionStaff(request, ROLES_CIERRE);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: proyectoId, fecha } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha))
    return NextResponse.json({ error: "Fecha inválida." }, { status: 400 });

  try {
    const db = adminDb();
    const [authUser, perfil] = await Promise.all([
      adminAuth().getUser(auth.sesion.uid),
      db.collection("usuarios").doc(auth.sesion.uid).get(),
    ]);
    const perfilData = perfil.data() ?? {};
    const cerradoPor = {
      uid: auth.sesion.uid,
      nombre:
        texto(authUser.displayName) ||
        texto(perfilData.nombreCompleto) ||
        texto(perfilData.nombre),
      rut: texto(perfilData.rut),
      cargo: texto(perfilData.cargo) || texto(perfilData.cargoId),
      cerradoEn: new Date().toISOString(),
    };
    const faltan = [
      !cerradoPor.nombre && "nombre",
      !cerradoPor.rut && "RUT",
      !cerradoPor.cargo && "cargo",
    ].filter(Boolean);
    if (faltan.length) {
      return NextResponse.json(
        {
          error: `Completa tu perfil para firmar el cierre: falta ${faltan.join(", ")}.`,
        },
        { status: 422 },
      );
    }
    if (!esRutValido(cerradoPor.rut))
      return NextResponse.json(
        {
          error: "El RUT de tu perfil no es válido; corrígelo antes de cerrar.",
        },
        { status: 422 },
      );

    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const parteRef = proyectoRef.collection("partes_diarios").doc(fecha);
    const organizacion = await db
      .collection("organizaciones")
      .doc(auth.sesion.organizationId)
      .get();
    const empresaSnapshot = empresaDocumentoDesdeOrganizacion(
      organizacion.data() ?? {},
    );
    const ultimoParte = await proyectoRef
      .collection("partes_diarios")
      .orderBy("numero", "desc")
      .limit(1)
      .get();
    const maxHistorico = Number(ultimoParte.docs[0]?.data().numero ?? 0);
    const resultado = await db.runTransaction(async (tx) => {
      const [proyectoSnap, parteSnap] = await Promise.all([
        tx.get(proyectoRef),
        tx.get(parteRef),
      ]);
      if (
        !proyectoSnap.exists ||
        proyectoSnap.data()?.organizationId !== auth.sesion.organizationId
      ) {
        return {
          ok: false as const,
          status: 404,
          error: "Proyecto no encontrado.",
        };
      }
      if (!parteSnap.exists)
        return {
          ok: false as const,
          status: 404,
          error: "Guarda el parte como borrador antes de cerrarlo.",
        };
      const actual = parteSnap.data()!;
      if (actual.estado === "cerrado")
        return { ok: true as const, parte: actual };
      const proyecto = proyectoSnap.data()!;
      const numero = Math.max(
        Number(proyecto.contadorParteDiario ?? 1),
        maxHistorico + 1,
      );
      const parte = {
        ...actual,
        estado: "cerrado",
        numero,
        proyecto: {
          nombre: texto(proyecto.nombre),
          direccion: direccionDeObra(proyecto),
          mandante: texto(proyecto.mandante),
          contrato: texto(proyecto.numeroContrato ?? proyecto.contrato),
          fechaInicio: texto(proyecto.fechaInicio ?? proyecto.inicio),
          fechaTermino: texto(proyecto.fechaTermino ?? proyecto.termino),
        },
        empresa: empresaSnapshot,
        cerradoPor: {
          ...cerradoPor,
          cerradoEn: Timestamp.fromDate(new Date(cerradoPor.cerradoEn)),
        },
        cerradoEn: Timestamp.fromDate(new Date(cerradoPor.cerradoEn)),
      };
      tx.set(parteRef, parte, { merge: true });
      tx.set(proyectoRef, { contadorParteDiario: numero + 1 }, { merge: true });
      return { ok: true as const, parte };
    });
    if (!resultado.ok)
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.status },
      );

    const parte = resultado.parte as DocumentData;
    const cerradoISO =
      parte.cerradoPor?.cerradoEn instanceof Timestamp
        ? parte.cerradoPor.cerradoEn.toDate().toISOString()
        : cerradoPor.cerradoEn;
    const normalizado = {
      ...parte,
      cerradoPor: { ...parte.cerradoPor, cerradoEn: cerradoISO },
      cerradoEn: cerradoISO,
    };
    const contenidoSha256 =
      texto(parte.contenidoSha256) || sha256ParteDiario(normalizado);
    const snapshot = { ...normalizado, contenidoSha256 };
    const buffer = await renderParteDiarioPdf(
      snapshot,
      (parte.empresa ?? empresaSnapshot) as Record<string, unknown>,
    );
    const pdfSha256 = texto(parte.pdfSha256) || sha256BufferParteDiario(buffer);
    const storagePath = `obras/${auth.sesion.organizationId}/${proyectoId}/parte-diario/${fecha}/RDO-${String(parte.numero).padStart(5, "0")}.pdf`;
    const almacenado = parte.pdfSha256
      ? true
      : await guardarPdfTolerante(storagePath, buffer, {
          organizationId: auth.sesion.organizationId,
          proyectoId,
          fecha,
          contenidoSha256,
          pdfSha256,
        });
    if (!parte.contenidoSha256) {
      await parteRef.update({
        contenidoSha256,
        pdfSha256,
        pdfStoragePath: storagePath,
        pdfArchivado: almacenado,
      });
    }
    return NextResponse.json({
      ok: true,
      numero: parte.numero,
      contenidoSha256,
      pdfSha256,
      pdfArchivado: almacenado,
    });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios/cerrar] Error:", error);
    return NextResponse.json(
      { error: "No se pudo cerrar el reporte diario." },
      { status: 500 },
    );
  }
}
