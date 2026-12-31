/**
 * POST /api/org/crear — crea la organización de una empresa o cuenta personal.
 *
 * ── Por qué esta ruta existe ──────────────────────────────────────────────────
 * Antes el registro escribía la organización DIRECTAMENTE desde el navegador
 * (`AuthRepository.createUserAndOrganization` con `setDoc`). Eso tenía dos
 * consecuencias que la Parte C corrige:
 *
 *  1. El RUT de empresa se validaba SOLO en el cliente y se guardaba tal como
 *     se escribió (`76.543.210-K` o `76543210k`), así que el mismo RUT podía
 *     quedar en dos organizaciones con dos formatos distintos. Ahora el RUT se
 *     valida con `esRutValido` en el SERVIDOR y se guarda NORMALIZADO.
 *  2. No había ninguna comprobación de unicidad: dos empresas con el mismo RUT
 *     se creaban sin problema. Ahora hay un documento reclamo determinístico
 *     (`rut_empresas/{rutCanonico}`) dentro de una TRANSACCIÓN: la segunda
 *     organización con el mismo RUT falla con 409.
 *
 * El documento reclamo es la única fuente de unicidad. Firestore no tiene
 * índices únicos, así que la transacción sobre un id derivado del RUT es la
 * forma real de que dos altas simultáneas no ganen las dos.
 *
 * ── 30-dic-2026 ───────────────────────────────────────────────────────────────
 *  · RUT tomado: con `reclamarRut: true` la empresa que choca con un 409 queda
 *    creada igual, con el RUT "en revisión", y el equipo de OBRA PRO revisa el
 *    reclamo (`lib/services/reclamoRut.ts`). Un reclamo de una organización
 *    dada de baja o sin miembros ya no bloquea el RUT.
 *  · Prueba gratis: una empresa nueva recibe `subscriptions/{orgId}` en prueba
 *    del plan Constructora (`lib/billing/pruebaGratis.ts`), en la misma
 *    transacción. Las cuentas personales no.
 */
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { normalizarRut, rutCompacto } from "@/lib/rut";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { reclamoOcupado, registrarReclamoRut } from "@/lib/services/reclamoRut";
import { suscripcionDePrueba } from "@/lib/billing/pruebaGratis";
import {
  checkRateLimit,
  getClientIp,
} from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

const COLECCION_RECLAMOS = "rut_empresas";

/** 5 altas por hora desde una misma IP: frena la creación masiva de cuentas. */
const LIMITE_ALTA = { maxRequests: 5, windowMs: 60 * 60_000 };

/** Limpia caracteres de control y trunca. */
function sanitize(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .slice(0, maxLen)
    .trim();
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limite = await checkRateLimit(`org-crear:${ip}`, LIMITE_ALTA);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera un momento e inténtalo de nuevo." },
      { status: 429 },
    );
  }

  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let uid: string;
  let email: string | undefined;
  let emailVerificado = false;
  let proveedor: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.slice(7), true);
    uid = decoded.uid;
    email = decoded.email;
    emailVerificado = decoded.email_verified === true;
    proveedor = (decoded.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
    // Ni una sesión anónima: cualquiera la abre sin dejar identidad.
    const invitado = denyIfAnonimo(decoded);
    if (invitado) return invitado;
    // Una sesión del Portal del Trabajador no puede crear una empresa.
    if (decoded.portal === true) {
      return NextResponse.json(
        { error: "Esta cuenta no puede crear una organización." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: "No autorizado. Token inválido o expirado." },
      { status: 401 },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  const tipoCuenta = body.tipoCuenta === "personal" ? "personal" : "empresa";
  const nombre = sanitize(body.nombre, 160);
  if (!nombre) {
    return NextResponse.json(
      { error: "Escribe el nombre de la organización." },
      { status: 400 },
    );
  }

  // ── RUT: validado y normalizado en el servidor ─────────────────────────────
  let rutCanonico: string | null = null;
  if (tipoCuenta === "empresa") {
    rutCanonico = normalizarRut(body.rut);
    if (!rutCanonico) {
      return NextResponse.json(
        {
          error:
            "El RUT de la empresa no es válido. Revísalo e incluye el dígito verificador.",
        },
        { status: 400 },
      );
    }
  }

  const orgId = `empresa_${uid}_${Date.now()}`;
  const db = adminDb();

  // Correo de contacto inicial = el de quien registra. Antes la empresa nacía sin
  // ningún correo propio: los avisos de RR.HH. caían al respaldo y cada noche
  // salía una alerta interna por cada empresa nueva. Se cambia después en
  // Empresa > Perfil de la Empresa.
  const correoContacto = typeof email === "string" && email.includes("@") ? email : null;

  // Constancia de aceptación de Términos y Privacidad (qué versión y cuándo).
  // El formulario ya exigía marcar la casilla, pero no quedaba guardado en
  // ninguna parte.
  const consentimiento =
    body.aceptaTerminos === true
      ? {
          version: sanitize(body.versionTerminos, 20) || "sin-version",
          aceptadoEn: new Date().toISOString(),
          aceptadoPor: uid,
          ip,
        }
      : null;
  const extrasOrg = {
    ...(correoContacto ? { emailContacto: correoContacto } : {}),
    ...(consentimiento ? { consentimientoTerminos: consentimiento } : {}),
  };
  const extrasUsuario = consentimiento ? { consentimientoTerminos: consentimiento } : {};

  try {
    if (rutCanonico) {
      const compacto = rutCompacto(rutCanonico);
      if (!compacto) {
        return NextResponse.json(
          { error: "El RUT de la empresa no es válido." },
          { status: 400 },
        );
      }
      const reclamoRef = db.collection(COLECCION_RECLAMOS).doc(compacto);
      const orgRef = db.collection("organizaciones").doc(orgId);
      const usuarioRef = db.collection("usuarios").doc(uid);
      const subRef = db.collection("subscriptions").doc(orgId);
      const prueba = suscripcionDePrueba(orgId, "empresa");
      const quiereReclamar = body.reclamarRut === true;
      // Objeto y no `let`: TypeScript no sigue las asignaciones hechas dentro
      // de la transacción.
      const rutEstado: { ocupadoPor: string | null } = { ocupadoPor: null };

      try {
        await db.runTransaction(async (tx) => {
          const lectura = await reclamoOcupado(tx, db, reclamoRef);
          rutEstado.ocupadoPor = lectura.ocupadoPor;
          const ocupadoPor = lectura.ocupadoPor;
          if (ocupadoPor && !quiereReclamar) {
            throw new Error("RUT_DUPLICADO");
          }
          // Libre (o huérfano de una organización dada de baja): se reclama aquí.
          // Ocupado y con reclamo pedido: la empresa se crea SIN tocar el
          // reclamo ajeno; el RUT queda en revisión (registrarReclamoRut).
          if (!ocupadoPor) {
            tx.set(reclamoRef, {
              rut: rutCanonico,
              organizationId: orgId,
              creadoPor: uid,
              creadoEn: FieldValue.serverTimestamp(),
            });
          }
          tx.set(orgRef, {
            id: orgId,
            nombre,
            // El formulario pide la razón social: sin guardarla, la guía de primeros
            // pasos y los documentos la seguían dando por pendiente.
            razonSocial: nombre,
            rut: rutCanonico,
            tipoCuenta,
            members: { [uid]: "owner" },
            creadoPor: uid,
            creadoEn: new Date().toISOString(),
            ...extrasOrg,
          });
          tx.set(usuarioRef, {
            email: email ?? "",
            organizationId: orgId,
            role: "SUPER_ADMIN",
            creadoEn: new Date().toISOString(),
            ...extrasUsuario,
          });
          if (prueba) tx.set(subRef, prueba);
        });
      } catch (err) {
        if (!(err instanceof Error && err.message === "RUT_DUPLICADO")) throw err;
        rutEstado.ocupadoPor = rutEstado.ocupadoPor ?? "desconocida";
      }
      const ocupadoPor = rutEstado.ocupadoPor;

      if (ocupadoPor && !quiereReclamar) {
        return NextResponse.json(
          {
            error:
              "Ese RUT ya está registrado por otra empresa en OBRA PRO. Si es el RUT de tu empresa, puedes crear tu cuenta igual y reclamarlo: revisaremos los documentos y te lo asignaremos.",
            codigo: "RUT_DUPLICADO",
            puedeReclamar: true,
          },
          { status: 409 },
        );
      }

      if (ocupadoPor && quiereReclamar) {
        // El equipo responde al correo de la cuenta pidiendo un documento del
        // SII: eso mismo comprueba que la dirección es real. Se informa si el
        // correo ya venía confirmado (Google o enlace de verificación).
        const correoConfirmado = emailVerificado || proveedor === "google.com";
        await registrarReclamoRut(db, {
          rutCanonico,
          organizacionReclamante: orgId,
          nombreReclamante: nombre,
          uidReclamante: uid,
          emailReclamante: email ?? "",
          organizacionActual: ocupadoPor === "desconocida" ? null : ocupadoPor,
          ip,
        });
        await registrarAuditoria({
          organizationId: orgId,
          entidad: "organizacion",
          entidadId: orgId,
          accion: "creado",
          realizadoPor: uid,
          motivo: tipoCuenta,
          valorNuevo: { tipoCuenta, rut: rutCanonico, nombre, rutEnRevision: true },
          ipCliente: ip,
        });
        return NextResponse.json({
          ok: true,
          organizationId: orgId,
          rutEnRevision: true,
          correoConfirmado,
          pruebaHasta: prueba?.venceEn ?? null,
        });
      }

      await registrarAuditoria({
        organizationId: orgId,
        entidad: "organizacion",
        entidadId: orgId,
        accion: "creado",
        realizadoPor: uid,
        motivo: tipoCuenta,
        valorNuevo: { tipoCuenta, rut: rutCanonico, nombre },
        ipCliente: ip,
      });
      return NextResponse.json({ ok: true, organizationId: orgId, pruebaHasta: prueba?.venceEn ?? null });
    } else {
      // Cuenta personal: sin RUT, sin reclamo, sin transacción.
      await db
        .collection("organizaciones")
        .doc(orgId)
        .set({
          id: orgId,
          nombre,
          rut: "N/A",
          tipoCuenta: "personal",
          members: { [uid]: "owner" },
          creadoPor: uid,
          creadoEn: new Date().toISOString(),
          ...extrasOrg,
        });
      await db
        .collection("usuarios")
        .doc(uid)
        .set({
          email: email ?? "",
          organizationId: orgId,
          role: "SUPER_ADMIN",
          creadoEn: new Date().toISOString(),
          ...extrasUsuario,
        });
    }

    await registrarAuditoria({
      organizationId: orgId,
      entidad: "organizacion",
      entidadId: orgId,
      accion: "creado",
      realizadoPor: uid,
      motivo: tipoCuenta,
      valorNuevo: { tipoCuenta, rut: rutCanonico ?? "N/A", nombre },
      ipCliente: ip,
    });

    return NextResponse.json({ ok: true, organizationId: orgId });
  } catch (err) {
    console.error("[api/org/crear] Error:", err);
    return NextResponse.json(
      { error: "No se pudo crear la organización. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
