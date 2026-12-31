import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { getActivePlan } from "@/lib/services/planService";
import { resolverRolAplicacion } from "@/lib/auth/rolesOrg";
import { getRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";
import {
  anularEmpresaActiva,
  conservarRolDeEmpresaActual,
  guardarEmpresaActiva,
} from "@/lib/org/empresaActivaAdmin";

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
 * Body: { idToken: string, organizationId: string, cambiarEmpresa?: boolean }
 *
 * `cambiarEmpresa: true` (selector de empresas) además deja la elección guardada
 * en el perfil. Sin eso, la recarga siguiente leía la empresa anterior y volvía
 * a ella. Los demás llamadores no lo envían: un usuario sin perfil debe seguir
 * pasando por el onboarding.
 */
export async function POST(request: NextRequest) {
  try {
    // Un body que no es JSON es error del cliente (400), no del servidor.
    const body = ((await request.json().catch(() => null)) ?? {}) as {
      idToken?: string;
      organizationId?: string;
      cambiarEmpresa?: boolean;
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
      const decoded = await verificarIdToken(idToken);

      /**
       * ⚠ CORREGIDO 28-ago-2026 — el agujero más grave de la frontera entre
       * las dos aplicaciones.
       *
       * Esta ruta asigna los claims de staff con `setCustomUserClaims`, que
       * REEMPLAZA el objeto completo de claims. Al no comprobar el origen del
       * token, un trabajador del Portal podía llamarla con su propio token y
       * `organizationId: "org_<su-uid>"` — condición que la rama de bootstrap
       * de más abajo acepta, creando la organización y nombrándolo `owner`.
       *
       * Resultado: su token pasaba de `{portal:true, portalOrgId,
       * trabajadorId}` a `{organizationId, role:"owner",
       * rolAplicacion:"SUPER_ADMIN"}`. Eso anula la decisión de seguridad
       * central del sistema (ver la cabecera de `lib/auth/apiSession.ts`):
       * `isAuth()` de firestore.rules —que excluye a las cuentas de portal
       * justamente por el claim `portal`— pasaba a devolver true para él.
       *
       * No llegaba a filtrar la nómina, porque `org_<uid>` es una
       * organización nueva y vacía. Pero rompía entera la separación de
       * identidades, y de paso expulsaba al trabajador de su propio portal.
       */
      if (decoded.portal === true) {
        return NextResponse.json(
          {
            error:
              "Esta cuenta pertenece al Portal del Trabajador y no puede tomar una identidad del ERP.",
          },
          { status: 403 },
        );
      }

      // Una sesión anónima no toma identidad de empresa: sin esto, la rama de
      // bootstrap de más abajo la nombraba `owner` de `org_{uid}`.
      const invitado = denyIfAnonimo(decoded);
      if (invitado) return invitado;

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

    // 3. Resolver rolAplicacion (RBAC granular).
    //
    // ⚠️ CORREGIDO 2026-08-13 — VULNERABILIDAD CRÍTICA DE ESCALADA DE PRIVILEGIOS.
    //
    // Antes este bloque leía `rolAplicacion` de `usuarios/{uid}` y lo estampaba
    // como custom claim TAL CUAL, sin validarlo. Ese documento es escribible por
    // el propio usuario (`firestore.rules`: `allow write: if isSelf(uid)`), así
    // que cualquier invitado podía hacer, desde la consola del navegador:
    //
    //   setDoc(doc(db,'usuarios',uid), {rolAplicacion:'SUPER_ADMIN'}, {merge:true})
    //   → POST /api/auth/claims  → getIdToken(true)
    //
    // y quedar con claim SUPER_ADMIN. El comentario anterior afirmaba que
    // "Firestore Rules solo usa `role`", lo cual dejó de ser cierto: las reglas
    // usan `tieneRolAplicacion()` para blindar liquidaciones_sueldo,
    // finanzas_facturacion, cuentas bancarias, cost_ledger, crm_*, legal_* y
    // permisos_dom. Es decir, el claim auto-asignable abría toda la nómina y las
    // finanzas de la organización.
    //
    // Ahora el rol solicitado se valida contra el enum canónico Y se acota por
    // el rol de tenancy, que sí es server-side (vive en `organizaciones/{id}.members`
    // y solo lo escriben /api/org/invite y /api/org/join tras validar invitación).
    // Un `lector` nunca puede obtener un rol de aplicación con permisos de
    // escritura, aunque manipule su propio documento.

    // Techo de privilegio por tenancy y rol por defecto: fuente única en
    // `@/lib/auth/rolesOrg` (la comparten /api/org/join, /api/org/members/role
    // y la matriz de la UI). SUPER_ADMIN queda reservado a `owner`.
    //
    // Fuente del rol: primero el registro SERVER-SIDE (`roles_miembros`, que solo
    // escriben /api/org/join y /api/org/members/role: el afectado no puede
    // deshacer un cambio de rol editando su propio documento). Solo si no existe
    // (miembros anteriores a ese registro) se cae a `usuarios/{uid}`.
    let solicitado: string | undefined;
    /** Rol del registro al empezar; `null` si no se pudo leer. */
    let registrado: string | undefined | null = null;
    try {
      registrado = await getRolAplicacionMiembro(organizationId, uid);
      solicitado = registrado;
      if (!solicitado) {
        const userSnap = await adminDb().collection("usuarios").doc(uid).get();
        const perfil = userSnap.data();
        // El rol del perfil es el de la empresa activa: no vale para otra.
        // Sin esto, el bodeguero de una empresa quedaba como bodeguero en la suya.
        if (!perfil?.organizationId || perfil.organizationId === organizationId) {
          solicitado = perfil?.rolAplicacion as string | undefined;
        }
      }
    } catch {
      // No-fatal: si Firestore falla se usa el default del tenancy, que es el
      // de MENOR privilegio compatible con la membresía.
      solicitado = undefined;
    }
    // Solo se honra si es un rol real Y está dentro del techo del tenancy.
    const rolAplicacion: string = resolverRolAplicacion(rolMiembro, solicitado);

    // 4. Resolver el PLAN activo de la organización.
    //
    // Va en el token —y no se consulta desde firestore.rules con get()— porque
    // las reglas se evalúan en cada operación: un get() por documento se cobra
    // y se paga en latencia. El costo de llevarlo en el claim es que queda
    // desactualizado hasta que el token se refresque (hasta 1 h, o de
    // inmediato con getIdToken(true), que es lo que hace /dashboard/billing al
    // volver del pago). Para un límite comercial ese desfase es aceptable;
    // para uno de seguridad no lo sería.
    const plan = await getActivePlan(organizationId);

    // El perfil va antes que los claims: si falla, nada cambió; si fallan los
    // claims, AuthContext los vuelve a pedir en la próxima carga.
    if (body.cambiarEmpresa === true) {
      await conservarRolDeEmpresaActual(uid, organizationId);
      await guardarEmpresaActiva(uid, organizationId, rolAplicacion);
    }

    // 5. Setear claims: `role` para Firestore Rules, `rolAplicacion` para la UI,
    //    `plan` para el candado de módulos por suscripción.
    await adminAuth().setCustomUserClaims(uid, {
      organizationId,
      role: rolMiembro,
      rolAplicacion,
      plan,
    });

    // 6. Volver a mirar la membresía. Si justo entonces quitaron a la persona o
    // le cambiaron el rol, /api/org/remove y /members/role pudieron verla todavía
    // "en otra empresa" y no tocar sus claims: los recién puestos serían de más.
    // Como ellos escriben la membresía ANTES de mirar los claims, uno de los dos
    // lados siempre detecta el cruce.
    if (orgSnap.exists) {
      let miembroFinal: string | undefined;
      let rolFinal = rolAplicacion;
      try {
        miembroFinal = (
          (await orgRef.get()).data()?.members as Record<string, string> | undefined
        )?.[uid];
        // Si el registro no se pudo leer al empezar, ya se dio el rol mínimo.
        if (registrado !== null) {
          rolFinal = resolverRolAplicacion(
            miembroFinal,
            (await getRolAplicacionMiembro(organizationId, uid)) ?? solicitado,
          );
        }
      } catch (err) {
        // Sin poder comprobarlo no se dejan los claims puestos.
        await adminAuth().setCustomUserClaims(uid, null);
        throw err;
      }
      if (!miembroFinal) {
        await anularEmpresaActiva(uid, organizationId);
        return NextResponse.json(
          { error: "No autorizado: el usuario no pertenece a esta organización" },
          { status: 403 },
        );
      }
      if (miembroFinal !== rolMiembro || rolFinal !== rolAplicacion) {
        await adminAuth().setCustomUserClaims(uid, null);
        if (body.cambiarEmpresa === true) {
          await guardarEmpresaActiva(uid, organizationId, rolFinal);
        }
        return NextResponse.json(
          { error: "Tus permisos en esta empresa acaban de cambiar. Vuelve a intentarlo." },
          { status: 409 },
        );
      }
    }

    return NextResponse.json({
      ok: true,
      organizationId,
      role: rolMiembro,
      rolAplicacion,
      plan,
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
