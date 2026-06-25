import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from '@/lib/infrastructure/rateLimiter';

// Mensaje genérico para evitar enumeración de tokens.
const ERR_INVALID = { error: 'Invitación inválida o expirada' } as const;

/**
 * POST /api/org/join
 *
 * Acepta una invitación: agrega al usuario autenticado como miembro de la
 * organización y le otorga el custom claim de tenancy. TODO server-side con
 * Admin SDK (salta las reglas de forma controlada y atómica).
 *
 * Flujo:
 *   1. Verifica el idToken → uid.
 *   2. Busca la invitación por token; valida estado=pendiente y no expirada.
 *   3. Agrega uid a organizaciones/{orgId}.members con el rol invitado.
 *   4. Marca la invitación como aceptada.
 *   5. Escribe users/{uid}.organizationId + role.
 *   6. Setea el custom claim { organizationId, role }.
 *
 * El cliente debe luego llamar a getIdToken(true) para refrescar el claim.
 *
 * Body: { idToken: string, token: string }
 */
export async function POST(request: NextRequest) {
  // Rate limiting — 10 intentos/min por IP para dificultar brute-force de tokens.
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`join:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Espera un momento.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } }
    );
  }

  try {
    const body = (await request.json()) as { idToken?: string; token?: string };
    const { idToken, token } = body;

    if (!idToken || !token) {
      return NextResponse.json(ERR_INVALID, { status: 400 });
    }

    // 1. Verificar token de sesión → uid del invitado.
    let uid: string;
    let emailUsuario: string | undefined;
    try {
      const decoded = await adminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
      emailUsuario = decoded.email;
    } catch {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    // 2. Buscar la invitación por su token UUID.
    const invQuery = await adminDb()
      .collection('invitaciones')
      .where('token', '==', token)
      .limit(1)
      .get();

    if (invQuery.empty) {
      // Respuesta genérica — no revelar si el token existe o no.
      return NextResponse.json(ERR_INVALID, { status: 404 });
    }

    const invDoc = invQuery.docs[0];
    const inv = invDoc.data();

    if (inv.estado !== 'pendiente') {
      // No distinguir entre "usada" y "cancelada" — misma respuesta genérica.
      return NextResponse.json(ERR_INVALID, { status: 409 });
    }
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
      await invDoc.ref.update({ estado: 'expirada' }).catch(() => {});
      return NextResponse.json(ERR_INVALID, { status: 410 });
    }

    const organizationId = inv.organizationId as string;
    const rol = (inv.rol as string) ?? 'editor';

    // 3-5. Escribir membresía, marcar invitación y persistir el user — atómico.
    const orgRef = adminDb().collection('organizaciones').doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      return NextResponse.json(ERR_INVALID, { status: 404 });
    }

    const batch = adminDb().batch();
    batch.update(orgRef, { [`members.${uid}`]: rol });
    batch.update(invDoc.ref, {
      estado: 'aceptada',
      aceptadaPor: uid,
      aceptadaEn: new Date().toISOString(),
    });
    batch.set(
      adminDb().collection('users').doc(uid),
      {
        organizationId,
        role: rol,
        email: emailUsuario ?? FieldValue.delete(),
      },
      { merge: true }
    );
    await batch.commit();

    // 6. Otorgar el custom claim de tenancy.
    await adminAuth().setCustomUserClaims(uid, { organizationId, role: rol });

    return NextResponse.json({
      ok: true,
      organizationId,
      role: rol,
      message: 'Te uniste a la organización. Refresca el token con getIdToken(true).',
    });
  } catch (error) {
    console.error('Error aceptando invitación:', error);
    return NextResponse.json({ error: 'Error interno al aceptar la invitación' }, { status: 500 });
  }
}
