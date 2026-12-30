import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import {
  guardarPdfTolerante,
  leerPdfTolerante,
} from "@/lib/services/pdf/storageTolerante";
import {
  renderParteDiarioPdf,
  sha256BufferParteDiario,
} from "@/lib/services/parteDiarioPdfService";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";
import { direccionDeObra } from "@/lib/domain/obra/parteDiario";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; fecha: string }> },
) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: proyectoId, fecha } = await context.params;
  const db = adminDb();
  try {
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const [proyecto, parteSnap] = await Promise.all([
      proyectoRef.get(),
      proyectoRef.collection("partes_diarios").doc(fecha).get(),
    ]);
    if (
      !proyecto.exists ||
      proyecto.data()?.organizationId !== auth.sesion.organizationId ||
      !parteSnap.exists
    ) {
      return NextResponse.json(
        { error: "Reporte diario no encontrado." },
        { status: 404 },
      );
    }
    const parte = parteSnap.data()!;
    const copiaAnotada =
      new URL(request.url).searchParams.get("anotaciones") === "1";
    if (copiaAnotada) {
      const anotaciones = await parteSnap.ref
        .collection("anotaciones")
        .orderBy("creadoEn", "asc")
        .get();
      const parteAnotada = {
        ...parte,
        anotaciones: anotaciones.docs.map((d) => {
          const a = d.data();
          const autor = a.autor ?? {};
          return {
            texto: String(a.texto ?? ""),
            motivo: String(a.motivo ?? ""),
            autor: {
              nombre: String(autor.nombre ?? ""),
              rut: String(autor.rut ?? ""),
              cargo: String(autor.cargo ?? ""),
            },
            fecha: a.creadoEn?.toDate?.().toISOString?.() ?? "Sin registro",
          };
        }),
      };
      const organizacion = await db
        .collection("organizaciones")
        .doc(auth.sesion.organizationId)
        .get();
      const buffer = await renderParteDiarioPdf(
        parteAnotada,
        (parte.empresa ?? organizacion.data() ?? {}) as Record<string, unknown>,
        false,
      );
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="RDO-${String(parte.numero).padStart(5, "0")}-anotaciones.pdf"`,
          "Cache-Control": "private, no-store",
          "X-Documento-Copia-Anotada": "true",
        },
      });
    }
    if (
      parte.estado === "cerrado" &&
      typeof parte.pdfStoragePath === "string"
    ) {
      const archivado = await leerPdfTolerante(parte.pdfStoragePath);
      if (archivado && sha256BufferParteDiario(archivado) === parte.pdfSha256) {
        return new NextResponse(new Uint8Array(archivado), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `inline; filename="RDO-${String(parte.numero).padStart(5, "0")}.pdf"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
    }
    const organizacion = await db
      .collection("organizaciones")
      .doc(auth.sesion.organizationId)
      .get();
    const obra = proyecto.data()!;
    const snapshot = {
      ...parte,
      proyecto: parte.proyecto ?? { ...obra, direccion: direccionDeObra(obra) },
    };
    const buffer = await renderParteDiarioPdf(
      snapshot,
      (parte.empresa ?? organizacion.data() ?? {}) as Record<string, unknown>,
      parte.estado !== "cerrado",
    );
    if (parte.estado === "cerrado") {
      const hash = sha256BufferParteDiario(buffer);
      if (parte.pdfSha256 && hash !== parte.pdfSha256) {
        return NextResponse.json(
          {
            error:
              "El PDF regenerado no coincide con el hash archivado; requiere revisión.",
          },
          { status: 409 },
        );
      }
      const storagePath =
        typeof parte.pdfStoragePath === "string"
          ? parte.pdfStoragePath
          : `obras/${auth.sesion.organizationId}/${proyectoId}/parte-diario/${fecha}/RDO-${String(parte.numero).padStart(5, "0")}.pdf`;
      await guardarPdfTolerante(storagePath, buffer, {
        organizationId: auth.sesion.organizationId,
        proyectoId,
        fecha,
        pdfSha256: hash,
        contenidoSha256: String(parte.contenidoSha256 ?? ""),
      });
      if (!parte.pdfSha256) {
        await parteSnap.ref.update({
          pdfSha256: hash,
          pdfStoragePath: storagePath,
        });
      }
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="RDO-${String(parte.numero).padStart(5, "0")}.pdf"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="RDO-BORRADOR-${nombreArchivoSeguro(fecha, "sin-fecha")}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios/pdf] Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar el PDF." },
      { status: 500 },
    );
  }
}
