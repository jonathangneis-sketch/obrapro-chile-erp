import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
const esFecha = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [year, month, day] = s.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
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
  const dias =
    (Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) /
    86_400_000;
  if (!esFecha(desde) || !esFecha(hasta) || dias < 0)
    return NextResponse.json(
      { error: "Indica un rango de fechas válido." },
      { status: 400 },
    );
  if (dias > 366)
    return NextResponse.json(
      { error: "El historial admite hasta 366 días por consulta." },
      { status: 413 },
    );
  try {
    const db = adminDb();
    const proyecto = await db.collection("proyectos").doc(id).get();
    if (
      !proyecto.exists ||
      proyecto.data()?.organizationId !== auth.sesion.organizationId
    )
      return NextResponse.json(
        { error: "Proyecto no encontrado." },
        { status: 404 },
      );
    const snap = await db
      .collection("proyectos")
      .doc(id)
      .collection("partes_diarios")
      .where("fecha", ">=", desde)
      .where("fecha", "<=", hasta)
      .orderBy("fecha", "desc")
      .limit(400)
      .get();
    return NextResponse.json({
      partes: snap.docs.map((d) => {
        const p = d.data();
        return {
          fecha: String(p.fecha ?? d.id),
          estado: p.estado === "cerrado" ? "cerrado" : "borrador",
          numero: Number.isFinite(p.numero) ? p.numero : null,
          autor: String(
            p.cerradoPor?.nombre ?? p.creadoPorNombre ?? "Sin registro",
          ),
          busqueda: [
            p.observaciones,
            p.actividades,
            p.restricciones,
            ...Object.values(p.operativo ?? {}),
            ...(p.clima?.novedades ?? []).map(
              (n: { texto?: string }) => n.texto,
            ),
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 8000),
        };
      }),
    });
  } catch (error) {
    console.error(
      "[api/proyectos/partes-diarios GET collection] Error:",
      error,
    );
    return NextResponse.json(
      { error: "No se pudo cargar el historial." },
      { status: 500 },
    );
  }
}
