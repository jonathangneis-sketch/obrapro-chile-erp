import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { renderPeriodoParteDiarioPdf } from "@/lib/services/parteDiarioPdfService";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";
const fechaValida = (fecha: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [y, m, d] = fecha.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
};

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await context.params;
  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") ?? "";
  const hasta = url.searchParams.get("hasta") ?? "";
  if (!fechaValida(desde) || !fechaValida(hasta) || hasta < desde)
    return NextResponse.json(
      { error: "Indica un rango de fechas válido." },
      { status: 400 },
    );
  const dias =
    (Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) /
    86_400_000;
  if (dias > 92)
    return NextResponse.json(
      {
        error:
          "El consolidado admite hasta 93 días; reduce el rango para evitar truncar el expediente.",
      },
      { status: 413 },
    );
  try {
    const db = adminDb();
    const projectRef = db.collection("proyectos").doc(id);
    const project = await projectRef.get();
    if (
      !project.exists ||
      project.data()?.organizationId !== auth.sesion.organizationId
    )
      return NextResponse.json(
        { error: "Proyecto no encontrado." },
        { status: 404 },
      );
    const [snapshot, organization] = await Promise.all([
      projectRef
        .collection("partes_diarios")
        .where("fecha", ">=", desde)
        .where("fecha", "<=", hasta)
        .orderBy("fecha", "asc")
        .limit(400)
        .get(),
      db.collection("organizaciones").doc(auth.sesion.organizationId).get(),
    ]);
    if (snapshot.size >= 400)
      return NextResponse.json(
        {
          error:
            "El período supera el límite de partes por descarga; reduce el rango.",
        },
        { status: 413 },
      );
    const bytesFotos = snapshot.docs.reduce((total, doc) => {
      const fotos = (doc.data().clima?.fotos ?? []) as Array<{
        bytes?: number;
      }>;
      return (
        total +
        fotos.reduce(
          (suma, foto) =>
            suma + (Number.isFinite(foto.bytes) ? Number(foto.bytes) : 0),
          0,
        )
      );
    }, 0);
    if (bytesFotos > 30_000_000)
      return NextResponse.json(
        {
          error:
            "Las fotografías del período exceden el límite de 30 MB; reduce el rango de fechas.",
        },
        { status: 413 },
      );
    const buffer = await renderPeriodoParteDiarioPdf(
      snapshot.docs.map((d) => d.data()),
      organization.data() ?? {},
      desde,
      hasta,
    );
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoSeguro(`RDO-${desde}-${hasta}.pdf`, "RDO.pdf")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios/pdf-periodo] Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar el consolidado del período." },
      { status: 500 },
    );
  }
}
