import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { getRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";
import {
  esRolTenancy,
  puedeGestionarEquipo,
  resolverRolAplicacion,
  type RolTenancy,
} from "@/lib/auth/rolesOrg";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { handleApiError, tooManyRequests } from "@/lib/infrastructure/apiError";

/** Tope defensivo: `getUsers` del Admin SDK admite 100 identificadores por llamada. */
const MAX_MIEMBROS = 100;

export interface MiembroEquipo {
  uid: string;
  rolTenancy: RolTenancy;
  rolAplicacion: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

/**
 * GET /api/org/members
 *
 * Lista los miembros de la organización DEL SOLICITANTE (el `organizationId` sale
 * del claim verificado, nunca de la URL ni del body) con nombre, correo y rol.
 *
 * Existe porque la pantalla de Equipo leía `usuarios/{uid}` de cada miembro desde
 * el navegador, y las reglas solo permiten leer el propio documento
 * (`allow read: if isSelf(uid)`): para todos los demás la lectura fallaba en
 * silencio y la tabla mostraba "Usuario 4fQ9xZ2a…". Acá se resuelve con Admin SDK
 * (nombre/correo desde Firebase Auth, que es la fuente real) y solo para
 * miembros de la misma organización.
 *
 * Cualquier miembro puede ver el equipo; `puedeGestionar` le dice a la UI si
 * debe mostrar las acciones de invitar / remover / cambiar rol.
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`org-members:${ip}`, {
    ...RATE_LIMIT_CONFIGS.DEFAULT,
    maxRequests: 30,
  });
  if (!rl.allowed) return tooManyRequests(Math.ceil(rl.resetInMs / 1000));

  const ses = await verificarSesionStaff(request);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  const { uid, organizationId } = ses.sesion;

  try {
    const orgSnap = await adminDb().collection("organizaciones").doc(organizationId).get();
    if (!orgSnap.exists) {
      return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    }
    const orgData = orgSnap.data() ?? {};
    const members = (orgData.members ?? {}) as Record<string, string>;
    if (!members[uid]) {
      return NextResponse.json(
        { error: "No perteneces a esta organización" },
        { status: 403 },
      );
    }

    const uids = Object.keys(members).slice(0, MAX_MIEMBROS);

    // Nombre y correo: Firebase Auth es la fuente real.
    const perfiles = new Map<
      string,
      { displayName: string | null; email: string | null; photoURL: string | null }
    >();
    try {
      const res = await adminAuth().getUsers(uids.map((u) => ({ uid: u })));
      for (const u of res.users) {
        perfiles.set(u.uid, {
          displayName: u.displayName ?? null,
          email: u.email ?? null,
          photoURL: u.photoURL ?? null,
        });
      }
    } catch (err) {
      // No-fatal: la tabla se muestra igual, con el uid como respaldo.
      console.error("[/api/org/members] getUsers falló:", err);
    }

    const miembros: MiembroEquipo[] = await Promise.all(
      uids.map(async (mUid) => {
        const rolTenancy: RolTenancy = esRolTenancy(members[mUid]) ? members[mUid] : "lector";
        // Rol efectivo: registro server-side primero; si no existe, el documento
        // del usuario (miembros anteriores al registro) — siempre acotado por el
        // techo del tenancy, igual que `/api/auth/claims`.
        let solicitado: string | undefined;
        try {
          solicitado = await getRolAplicacionMiembro(organizationId, mUid);
          if (!solicitado) {
            const uSnap = await adminDb().collection("usuarios").doc(mUid).get();
            const perfil = uSnap.data();
            // El rol del perfil es el de la empresa activa: no vale para otra.
            if (!perfil?.organizationId || perfil.organizationId === organizationId) {
              solicitado = perfil?.rolAplicacion as string | undefined;
            }
          }
        } catch {
          solicitado = undefined;
        }
        const p = perfiles.get(mUid);
        return {
          uid: mUid,
          rolTenancy,
          rolAplicacion: resolverRolAplicacion(rolTenancy, solicitado),
          displayName: p?.displayName ?? null,
          email: p?.email ?? null,
          photoURL: p?.photoURL ?? null,
        };
      }),
    );

    miembros.sort((a, b) => {
      const pa = a.rolTenancy === "owner" ? 0 : 1;
      const pb = b.rolTenancy === "owner" ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return (a.displayName ?? a.email ?? a.uid).localeCompare(
        b.displayName ?? b.email ?? b.uid,
        "es-CL",
      );
    });

    return NextResponse.json({
      organizacion: {
        id: organizationId,
        nombre: (orgData.nombre as string | undefined) ?? "Organización",
      },
      miembros,
      yo: { uid, rolTenancy: members[uid] },
      puedeGestionar: puedeGestionarEquipo({
        rolTenancy: members[uid],
        rolAplicacion: ses.sesion.rolAplicacion,
      }),
    });
  } catch (error) {
    return handleApiError("org/members/list", error, request);
  }
}
