import { NextRequest, NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';

/**
 * GET /api/org/invitations
 *
 * Lista las invitaciones PENDIENTES de la organización del usuario. La colección
 * `invitaciones` es read:false desde el cliente (anti-enumeración de tokens), así
 * que la lectura ocurre server-side tras verificar membresía. Nunca devuelve el
 * `token` de cada invitación.
 *
 * Auth: header `Authorization: Bearer <idToken>`.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const idToken = authHeader.slice(7);

  let uid: string;
  let organizationId: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    organizationId = decoded.organizationId as string | undefined;
  } catch {
    return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
  }

  if (!organizationId) {
    return NextResponse.json({ error: 'Sin organización activa' }, { status: 403 });
  }

  // Defensa en profundidad: confirmar que el uid es miembro de la org.
  const orgSnap = await adminDb().collection('organizaciones').doc(organizationId).get();
  if (!orgSnap.exists) {
    return NextResponse.json({ error: 'Organización no encontrada' }, { status: 404 });
  }
  const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
  if (!members[uid]) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const snap = await adminDb()
    .collection('invitaciones')
    .where('organizationId', '==', organizationId)
    .where('estado', '==', 'pendiente')
    .get();

  const invitaciones = snap.docs.map((d) => {
    const v = d.data();
    return {
      id: d.id,
      email: (v.email as string) ?? '',
      rol: (v.rol as string) ?? 'editor',
      expiresAt: (v.expiresAt as string | undefined) ?? null,
      // token NUNCA se expone.
    };
  });

  return NextResponse.json({ invitaciones });
}

/**
 * POST /api/org/invitations
 *
 * Genera una nueva invitación para la organización.
 * Body: { rol: "editor" | "lector" | "owner", email?: string }
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  const idToken = authHeader.slice(7);

  let uid: string;
  let organizationId: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    organizationId = decoded.organizationId as string | undefined;
  } catch {
    return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
  }

  if (!organizationId) {
    return NextResponse.json({ error: 'Sin organización activa' }, { status: 403 });
  }

  // Defensa en profundidad: confirmar que el uid es owner o editor
  const orgSnap = await adminDb().collection('organizaciones').doc(organizationId).get();
  if (!orgSnap.exists) {
    return NextResponse.json({ error: 'Organización no encontrada' }, { status: 404 });
  }
  const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
  const userRole = members[uid];
  if (userRole !== 'owner' && userRole !== 'editor') {
    return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { rol = 'editor', email = '' } = body;

    // Generar un token único y seguro
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    const docRef = await adminDb().collection('invitaciones').add({
      organizationId,
      createdBy: uid,
      rol,
      email,
      token, // Este es el secreto
      estado: 'pendiente',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // Expira en 7 días
    });

    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invite?token=${token}`;

    return NextResponse.json({ id: docRef.id, inviteUrl, rol, email });
  } catch (error) {
    console.error("Error creando invitación:", error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
