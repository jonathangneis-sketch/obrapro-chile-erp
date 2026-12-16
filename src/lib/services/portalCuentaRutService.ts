/**
 * ObraPro Chile — Resolución SEGURA de la cuenta del portal a partir de un RUT.
 *
 * SERVER-ONLY.
 *
 * ── SEC-01 (auditoría 11-dic-2026) ───────────────────────────────────────────
 * El RUT no es un secreto y la ficha `trabajadores` la puede escribir desde el
 * navegador cualquier usuario de RR.HH. de cualquier empresa con plan Pro
 * (campos `rut`, `portalUid`, `portalEmail`, correos, `proyectoId`…). Por eso
 * una ficha NO prueba nada: una ficha inventada con el RUT de otra persona podía
 * quedarse con el enlace de recuperación de su cuenta.
 *
 * Aquí la ficha solo es un CANDIDATO. Se acepta únicamente si la cuenta de
 * Firebase Auth a la que apunta su `portalUid` demuestra, con datos que solo
 * escribe el servidor (custom claims puestos por `portalTrabajadorService`):
 *   · la cuenta existe y no está deshabilitada;
 *   · `claims.portal === true`;
 *   · `claims.portalOrgId === ficha.organizationId`;
 *   · `claims.trabajadorId === ficha.id`;
 *   · si la cuenta es sintética (`<rut>@portal.obrapro.cl`), el RUT de su correo
 *     es el que se consultó.
 * Si queda exactamente UNA ficha válida, es la legítima. Si no queda ninguna,
 * no hay cuenta. Si queda más de una (no debería pasar), es ambiguo: no se
 * decide nada y se avisa con `avisarFalla` (gravedad "aviso").
 *
 * Los datos que se devuelven (`emailCuenta`) salen de Auth, no de la ficha.
 */
import { createHash } from "node:crypto";
import { adminAuth } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { esCorreoSinteticoPortal } from "@/lib/services/email/destinatarioTrabajador";
import { DOMINIO_CUENTA_PORTAL } from "@/lib/portal/loginPortal";
import type { Trabajador } from "@/types/rrhh";

export interface CuentaPortalValida {
  ficha: Trabajador;
  uid: string;
  /** Correo de la cuenta de Firebase Auth (puede ser el sintético). */
  emailCuenta: string;
}

export type ResultadoCuentaPortal =
  | ({ estado: "ok" } & CuentaPortalValida)
  | { estado: "sin_cuenta" }
  | { estado: "ambiguo"; cantidad: number };

function rutCompactoDeCorreoSintetico(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .slice(0, -DOMINIO_CUENTA_PORTAL.length)
    .toUpperCase();
}

type UsuarioAuth = Awaited<ReturnType<ReturnType<typeof adminAuth>["getUser"]>>;

/**
 * ¿Esta cuenta de Auth reconoce a esta ficha como suya? (claims del servidor,
 * cuenta habilitada y, si es sintética, que su RUT sea el consultado).
 */
function cuentaReconoceFicha(
  usuario: UsuarioAuth,
  ficha: Trabajador,
  rutCompacto: string,
): CuentaPortalValida | null {
  if (usuario.disabled) return null;
  const claims = (usuario.customClaims ?? {}) as Record<string, unknown>;
  if (
    claims.portal !== true ||
    claims.portalOrgId !== ficha.organizationId ||
    claims.trabajadorId !== ficha.id
  ) {
    return null;
  }
  const emailCuenta = (usuario.email ?? "").trim();
  if (!emailCuenta) return null;
  if (
    esCorreoSinteticoPortal(emailCuenta) &&
    rutCompactoDeCorreoSintetico(emailCuenta) !== rutCompacto
  ) {
    return null;
  }
  return { ficha, uid: usuario.uid, emailCuenta };
}

/**
 * Todas las cuentas de portal VÁLIDAS (ver arriba) que corresponden a un RUT.
 *
 * Dos caminos, para no depender de cuántas fichas haya con ese RUT (M-2):
 *  1. Directo por Auth: la cuenta sintética `<rut>@portal.obrapro.cl` → ficha
 *     `trabajadores/{claims.trabajadorId}` de `claims.portalOrgId`. No depende de
 *     ninguna búsqueda por RUT, así que no se puede esconder con fichas de relleno.
 *  2. Fichas con ese RUT (sin tope fijo) que apuntan a una cuenta de Auth con
 *     claims coherentes: cubre las cuentas creadas por correo.
 * Se juntan sin repetir (por uid).
 */
export async function cuentasValidasPorRut(
  rutCanonico: string,
): Promise<CuentaPortalValida[]> {
  const rutCompacto = rutCanonico.replace(/[^0-9K]/gi, "").toUpperCase();
  const porUid = new Map<string, CuentaPortalValida>();

  // 1. Camino directo por la cuenta sintética.
  try {
    const sintetica = await adminAuth().getUserByEmail(
      `${rutCompacto}${DOMINIO_CUENTA_PORTAL}`.toLowerCase(),
    );
    const claims = (sintetica.customClaims ?? {}) as Record<string, unknown>;
    const orgId = typeof claims.portalOrgId === "string" ? claims.portalOrgId : "";
    const trabajadorId =
      typeof claims.trabajadorId === "string" ? claims.trabajadorId : "";
    if (claims.portal === true && orgId && trabajadorId) {
      const ficha = await liquidacionAdminRepository.getTrabajador(
        trabajadorId,
        orgId,
      );
      if (ficha && ficha.portalUid === sintetica.uid) {
        const valida = cuentaReconoceFicha(sintetica, ficha, rutCompacto);
        if (valida) porUid.set(valida.uid, valida);
      }
    }
  } catch (err) {
    if ((err as { code?: string })?.code !== "auth/user-not-found") throw err;
  }

  // 2. Fichas con ese RUT que apuntan a una cuenta de Auth coherente.
  const fichas = await liquidacionAdminRepository.buscarFichasPorRut(rutCanonico);
  for (const ficha of fichas) {
    const uid = typeof ficha.portalUid === "string" ? ficha.portalUid.trim() : "";
    if (!uid || !ficha.id || !ficha.organizationId) continue;
    if (porUid.has(uid)) continue;

    let usuario: UsuarioAuth;
    try {
      usuario = await adminAuth().getUser(uid);
    } catch (err) {
      if ((err as { code?: string })?.code === "auth/user-not-found") continue;
      throw err;
    }
    const valida = cuentaReconoceFicha(usuario, ficha, rutCompacto);
    if (valida) porUid.set(valida.uid, valida);
  }

  return [...porUid.values()];
}

export async function resolverCuentaPortalPorRut(
  rutCanonico: string,
): Promise<ResultadoCuentaPortal> {
  const rutCompacto = rutCanonico.replace(/[^0-9K]/gi, "").toUpperCase();
  const validas = await cuentasValidasPorRut(rutCanonico);

  if (validas.length === 0) return { estado: "sin_cuenta" };
  if (validas.length > 1) {
    // Sin RUT ni correos en el aviso: solo ids de organización y una huella.
    const huella = createHash("sha256").update(rutCompacto).digest("hex").slice(0, 10);
    await avisarFalla({
      origen: "portal-rut",
      titulo: "Un RUT del portal tiene más de una cuenta válida",
      detalle: [
        `Huella del RUT: ${huella}`,
        `Cuentas válidas: ${validas.length}`,
        `Organizaciones: ${validas.map((v) => v.ficha.organizationId).join(", ")}`,
        "No se envió ningún enlace ni se resolvió el inicio de sesión por RUT. Revisar las fichas en Firestore.",
      ],
      gravedad: "aviso",
      claveExtra: huella,
    }).catch(() => undefined);
    return { estado: "ambiguo", cantidad: validas.length };
  }
  return { estado: "ok", ...validas[0] };
}
