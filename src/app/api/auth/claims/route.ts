import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

/**
 * POST /api/auth/claims
 *
 * Setea el custom claim de tenancy (organizationId, role) que las Firestore
 * Rules v2 usan para aislar a cada organización.
 *
 * SEGURIDAD — el claim ES la llave del tenant. Esta route NUNCA confía en el
 * `organizationId` que manda el cliente: verifica server-side (Admin SDK) que
 * el uid del token ya figura en `organizaciones/{orgId}.members` ANTES de
 * entregar el claim. Sin esta verificación, cualquier usuario autenticado
 * podría reclamar la org de otro y leer todos sus datos.
 *
 * Precondición: el documento `organizaciones/{orgId}` ya existe y contiene al
 * uid en `members` (lo escribe el onboarding al crear la org, o la route de
 * invitaciones al aceptar — ambos server-side / vía reglas de bootstrap).
 *
 * Body: { idToken: string, organizationId: string }
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      idToken?: string;
      organizationId?: string;
    };
    const { idToken, organizationId } = body;

    if (!idToken || !organizationId) {
      return NextResponse.json(
        { error: "Faltan parámetros requeridos" },
        { status: 400 },
      );
    }

    // 1. Verificar el token y obtener el uid real (no se confía en el cliente).
    let uid: string;
    try {
      const decoded = await adminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
    } catch (e) {
      console.error("Error in verifyIdToken:", e);
      return NextResponse.json({ error: "Token inválido" }, { status: 401 });
    }

    // 2. Verificar MEMBRESÍA server-side: el uid debe estar en members del org.
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();

    let rolMiembro: string | undefined;

    if (orgSnap.exists) {
      const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
      rolMiembro = members[uid];
    } else if (organizationId === `org_${uid}`) {
      // Bootstrap de organización PERSONAL (convención org_{uid}): el usuario
      // solo puede auto-crear SU propia org personal, nunca una ajena. Se crea
      // server-side (Admin SDK) para evitar el círculo vicioso de las reglas
      // (no se puede leer/crear la org sin claim, y no hay claim sin org).
      await orgRef.set({
        id: organizationId,
        nombre: "Mi Organización",
        members: { [uid]: "owner" },
        creadoPor: uid,
        creadoEn: new Date().toISOString(),
      });
      rolMiembro = "owner";
    }

    if (!rolMiembro) {
      // Org compartida inexistente, o el uid NO pertenece → se niega el claim.
      // (Unirse a una org ajena solo es posible vía /api/org/invite, que agrega
      //  la membresía server-side tras validar el token de invitación.)
      return NextResponse.json(
        { error: "No autorizado: el usuario no pertenece a esta organización" },
        { status: 403 },
      );
    }

    // 3. Setear el claim solo tras verificar membresía. El `role` se deriva del
    //    mapa members (fuente de verdad), nunca de lo que mande el cliente.
    await adminAuth().setCustomUserClaims(uid, {
      organizationId,
      role: rolMiembro,
    });

    return NextResponse.json({
      ok: true,
      organizationId,
      role: rolMiembro,
      message:
        "Custom claims verificados y actualizados. Refresca el ID token en el cliente con getIdToken(true).",
    });
  } catch (error) {
    console.error("Error seteando custom claims:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar claims" },
      { status: 500 },
    );
  }
}
