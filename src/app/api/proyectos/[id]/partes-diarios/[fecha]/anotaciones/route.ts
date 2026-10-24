import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { esRutValido } from "@/lib/rut";

export const runtime = "nodejs";
const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; fecha: string }> },
) {
  const auth = await verificarSesionStaff(request, [
    "SUPER_ADMIN",
    "ADMIN",
    "ITO",
    "JEFE_TERRENO",
  ]);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id: proyectoId, fecha } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }
  const entrada = body as { texto?: unknown; motivo?: unknown };
  const contenido = texto(entrada?.texto);
  const motivo = texto(entrada?.motivo);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
    !contenido ||
    contenido.length > 2000 ||
    !motivo ||
    motivo.length > 300
  ) {
    return NextResponse.json(
      { error: "Indica una fecha, texto y motivo válidos." },
      { status: 400 },
    );
  }
  try {
    const db = adminDb();
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const parteRef = proyectoRef.collection("partes_diarios").doc(fecha);
    const [proyecto, parte, usuario, perfil] = await Promise.all([
      proyectoRef.get(),
      parteRef.get(),
      adminAuth().getUser(auth.sesion.uid),
      db.collection("usuarios").doc(auth.sesion.uid).get(),
    ]);
    if (
      !proyecto.exists ||
      proyecto.data()?.organizationId !== auth.sesion.organizationId ||
      !parte.exists
    ) {
      return NextResponse.json(
        { error: "Reporte diario no encontrado." },
        { status: 404 },
      );
    }
    if (parte.data()?.estado !== "cerrado")
      return NextResponse.json(
        { error: "Las anotaciones se agregan después del cierre." },
        { status: 409 },
      );
    const d = perfil.data() ?? {};
    const autor = {
      uid: auth.sesion.uid,
      nombre:
        texto(usuario.displayName) ||
        texto(d.nombreCompleto) ||
        texto(d.nombre),
      rut: texto(d.rut),
      cargo: texto(d.cargo) || texto(d.cargoId),
    };
    if (!autor.nombre || !autor.rut || !autor.cargo)
      return NextResponse.json(
        {
          error:
            "Completa nombre, RUT y cargo en tu perfil antes de firmar una anotación.",
        },
        { status: 422 },
      );
    if (!esRutValido(autor.rut))
      return NextResponse.json(
        { error: "El RUT de tu perfil no es válido." },
        { status: 422 },
      );
    const referencia = await parteRef.collection("anotaciones").add({
      texto: contenido,
      motivo,
      autor,
      fecha: FieldValue.serverTimestamp(),
      creadoEn: FieldValue.serverTimestamp(),
    });
    return NextResponse.json({ ok: true, id: referencia.id }, { status: 201 });
  } catch (error) {
    console.error("[api/proyectos/partes-diarios/anotaciones] Error:", error);
    return NextResponse.json(
      { error: "No se pudo guardar la anotación." },
      { status: 500 },
    );
  }
}
