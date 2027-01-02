import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { trabajaEnOtraEmpresa } from "@/lib/org/empresaActivaAdmin";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  API_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { puedeGestionarEquipo } from "@/lib/auth/rolesOrg";
import { deleteRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";

/**
 * POST /api/org/remove
 *
 * Expulsa a un miembro de la organización y revoca sus tokens JWT activos de forma inmediata.
 * P0-2: Governance offboarding (Auditoría 06-ago-2026).
 *
 * Body: { targetUid: string }
 */
const ERROR_CIERRE_ACCESO =
  "Sacamos a la persona del equipo, pero no pudimos cerrar su acceso. Vuelve a intentarlo en unos minutos.";

/** Borra los claims con un reintento. `false` si sigue fallando. */
async function cerrarClaims(uid: string): Promise<boolean> {
  for (let intento = 0; intento < 2; intento++) {
    try {
      await adminAuth().setCustomUserClaims(uid, null);
      return true;
    } catch (err) {
      console.error("[/api/org/remove] No se pudieron borrar los claims", err);
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  // Antes usaba `verifyRequestAuth` (jose/JWKS), que NO comprueba revocación ni
  // el correo verificado. Expulsar a un miembro es una operación de máxima
  // sensibilidad (Parte C, punto 3): ahora verifica con `checkRevoked = true`.
  const idToken =
    req.headers
      .get("Authorization")
      ?.replace(/^Bearer\s+/, "")
      .trim() ?? "";
  const ses = await verificarSesionStaffPorIdToken(idToken);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  const authResult = {
    uid: ses.sesion.uid,
    organizationId: ses.sesion.organizationId,
    role: ses.sesion.role,
    rolAplicacion: ses.sesion.rolAplicacion,
    error: null as null,
  };

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`org-remove:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  // Autorización preliminar con el token (barata, antes de tocar Firestore).
  // La decisión final se toma abajo contra la membresía REAL de la organización:
  // el claim puede estar desactualizado (hasta 1 h) y este endpoint expulsa gente.
  if (
    !authResult.organizationId ||
    !(
      authResult.role === "owner" ||
      (authResult.role === "editor" &&
        (authResult.rolAplicacion === "SUPER_ADMIN" ||
          authResult.rolAplicacion === "ADMIN"))
    )
  ) {
    return NextResponse.json(
      { error: "No tienes permisos para remover miembros." },
      { status: 403, headers: rateLimitHeaders(rl) },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  if (!body || typeof body !== "object") {
    return badRequestResponse("Payload inválido.");
  }

  const { targetUid } = body as { targetUid?: string };
  if (!targetUid) {
    return badRequestResponse("targetUid es requerido.");
  }

  if (targetUid === authResult.uid) {
    return badRequestResponse("No puedes removerte a ti mismo de esta forma.");
  }

  const organizationId = authResult.organizationId;
  if (!organizationId) {
    return badRequestResponse(
      "El usuario no pertenece a ninguna organización.",
    );
  }

  try {
    // 1. Validar que el usuario sea miembro de la organización
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();

    if (!orgSnap.exists) {
      return badRequestResponse("Organización no encontrada.");
    }

    const orgData = orgSnap.data();
    const members = (orgData?.members ?? {}) as Record<string, string>;

    // Membresía REAL del solicitante (no el claim): quien ya fue expulsado o
    // degradado conserva su token hasta 1 h y no debe poder seguir expulsando.
    if (
      !puedeGestionarEquipo({
        rolTenancy: members[authResult.uid],
        rolAplicacion: authResult.rolAplicacion,
      })
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para remover miembros." },
        { status: 403, headers: rateLimitHeaders(rl) },
      );
    }

    if (!members[targetUid]) {
      // Reintento de una expulsión que quedó a medias (ene-2027): ya no está
      // en `members`, pero su token todavía dice esta empresa. Las reglas de
      // Firestore confían en ese claim, así que se termina de cerrar el acceso.
      let claims: Record<string, unknown> = {};
      try {
        claims = (await adminAuth().getUser(targetUid)).customClaims ?? {};
      } catch {
        // Sin poder leer sus claims no se repara nada: se responde como antes.
      }
      if (claims.organizationId === organizationId) {
        await adminAuth().revokeRefreshTokens(targetUid);
        if (!(await cerrarClaims(targetUid))) {
          return NextResponse.json(
            { error: ERROR_CIERRE_ACCESO },
            { status: 500, headers: rateLimitHeaders(rl) },
          );
        }
        return NextResponse.json(
          { ok: true, message: "Acceso cerrado." },
          { headers: rateLimitHeaders(rl) },
        );
      }
      return badRequestResponse("El usuario no pertenece a esta organización.");
    }

    // Proteger al owner principal si aplica
    if (members[targetUid] === "owner") {
      // Si el que expulsa no es owner, no puede expulsar a otro owner
      if (members[authResult.uid] !== "owner") {
        return NextResponse.json(
          { error: "No puedes expulsar a un propietario." },
          { status: 403 },
        );
      }
    }

    // 2. Eliminar del mapa members de la organización — operación crítica,
    // se hace SOLA (no en el mismo batch que los docs de usuario de abajo).
    await orgRef.update({
      [`members.${targetUid}`]: FieldValue.delete(),
    });

    // 3. Limpiar los claims en el documento de usuario — best-effort REAL.
    // BUGFIX (auditoría 06-ago-2026, P0-2): la versión original hacía esto
    // con `batch.update()` sobre `usuarios/{uid}` y `users/{uid}` dentro del
    // MISMO batch que el paso 2. `update()` rechaza si el doc no existe, y un
    // batch es atómico — así que remover a un miembro sin perfil en una de
    // esas dos colecciones (plausible: split-brain users/usuarios documentado
    // en DATA_MODEL.md, o un invitado que nunca completó el perfil) tiraba
    // TODO el batch, incluida la eliminación del mapa `members` de arriba: el
    // miembro NO quedaba removido pese al 200/toast de éxito en la UI. Ahora
    // cada doc se limpia con `set(..., {merge:true})` (crea si no existe, no
    // rechaza) y por separado, envuelto en catch — un perfil ausente ya no
    // bloquea la revocación de acceso, que es la parte que importa.
    //
    // Perfil y claims describen la empresa ACTIVA: si la persona está trabajando
    // en otra, se dejan como están para no sacarla también de esa.
    const activaEnOtra = await trabajaEnOtraEmpresa(targetUid, organizationId);
    if (!activaEnOtra) {
      const cleanupData = {
        organizationId: FieldValue.delete(),
        rolAplicacion: FieldValue.delete(),
        updatedAt: new Date().toISOString(),
      };
      // `usuarios/` es el hogar canónico; `users/` el puente legado (ver
      // AuthContext). Antes el segundo bloque repetía "usuarios" y nunca limpiaba
      // `users/`, así que un perfil legado conservaba organizationId/rolAplicacion.
      // `users/{uid}` no se crea si no existe: solo se limpia el que ya está.
      await adminDb()
        .collection("usuarios")
        .doc(targetUid)
        .set(cleanupData, { merge: true })
        .catch((err) =>
          console.error("[/api/org/remove] No se pudo limpiar usuarios/", err),
        );
      try {
        const legadoRef = adminDb().collection("users").doc(targetUid);
        const legado = await legadoRef.get();
        if (legado.exists) await legadoRef.set(cleanupData, { merge: true });
      } catch (err) {
        console.error("[/api/org/remove] No se pudo limpiar users/", err);
      }
    }

    // El rol registrado server-side ya no corresponde: sin esto, si la persona
    // vuelve a ser invitada a la organización heredaría el rol anterior.
    await deleteRolAplicacionMiembro(organizationId, targetUid);

    // 4. Revocar tokens JWT para invalidar sesiones activas de inmediato
    await adminAuth().revokeRefreshTokens(targetUid);

    // Además borramos los custom claims. No es opcional: las reglas de
    // Firestore confían solo en el claim `organizationId`, así que si esto
    // falla la persona expulsada seguiría leyendo la empresa directo desde la
    // consola. Antes el error se descartaba y la ruta respondía éxito.
    if (!activaEnOtra && !(await cerrarClaims(targetUid))) {
      await registrarAuditoria({
        organizationId,
        entidad: "membresia",
        entidadId: targetUid,
        accion: "miembro_removido",
        realizadoPor: authResult.uid,
        valorAnterior: { rolTenancy: members[targetUid] },
        motivo: `Usuario ${targetUid} expulsado; cierre de acceso pendiente (falló el borrado de claims)`,
        ipCliente: ip,
      }).catch(() => undefined);
      return NextResponse.json(
        { error: ERROR_CIERRE_ACCESO },
        { status: 500, headers: rateLimitHeaders(rl) },
      );
    }

    // 5. Log de auditoría
    await registrarAuditoria({
      organizationId,
      entidad: "membresia",
      entidadId: targetUid,
      accion: "miembro_removido",
      realizadoPor: authResult.uid,
      valorAnterior: { rolTenancy: members[targetUid] },
      motivo: `Usuario ${targetUid} expulsado de la organización`,
      ipCliente: ip,
    });

    return NextResponse.json(
      { ok: true, message: "Miembro removido exitosamente." },
      { headers: rateLimitHeaders(rl) },
    );
  } catch (err) {
    console.error("[/api/org/remove]", err);
    return NextResponse.json(
      { error: "Error interno al remover el miembro." },
      { status: 500 },
    );
  }
}
