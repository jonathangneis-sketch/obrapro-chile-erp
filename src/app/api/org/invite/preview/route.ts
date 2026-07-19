import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";

/**
 * GET /api/org/invite/preview?token=<uuid>
 *
 * Devuelve los datos visibles de una invitación (nombre org, rol, email)
 * sin exponer el documento completo. Reemplaza el acceso directo a Firestore
 * desde el cliente, eliminando la necesidad de "allow read: if true" en las
 * reglas — que permitía listar todos los tokens sin autenticación.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");

  if (!token || token.length < 10) {
    return NextResponse.json(
      { error: "Token no proporcionado" },
      { status: 400 },
    );
  }

  try {
    const snap = await adminDb()
      .collection("invitaciones")
      .where("token", "==", token)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json({ error: "invalida" }, { status: 404 });
    }

    const data = snap.docs[0].data();

    if (data.estado === "aceptada" || data.estado === "cancelada") {
      return NextResponse.json({ error: "usada" }, { status: 409 });
    }

    if (
      data.estado === "expirada" ||
      (data.expiresAt &&
        new Date(data.expiresAt as string).getTime() < Date.now())
    ) {
      await snap.docs[0].ref.update({ estado: "expirada" }).catch(() => {});
      return NextResponse.json({ error: "expirada" }, { status: 410 });
    }

    // Solo exponer los campos que el usuario necesita ver en la pantalla.
    // Nunca exponer: token, creadoPor, organizationId, ni otros campos internos.
    return NextResponse.json({
      organizacionNombre:
        (data.organizacionNombre as string) ?? "la organización",
      rol: (data.rol as string) ?? "editor",
      email: (data.email as string) ?? "",
    });
  } catch (error) {
    console.error("[invite/preview] Error:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
