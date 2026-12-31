/**
 * GET/PATCH /api/portal/perfil
 *
 * Datos del propio trabajador para el portal.
 *
 * Devuelve un subconjunto explícito de campos, no el documento completo de
 * Firestore. La ficha de `trabajadores` incluye información que el trabajador
 * no necesita ver en su portal y que no conviene exponer en una respuesta HTTP
 * (identificadores internos, marcas de auditoría, uid del portal). El criterio
 * es el mismo que ya se aplicó en `/api/asistencia/qr/[token]`: se enumera lo
 * que sale, en vez de intentar recordar qué quitar.
 *
 * ── Esta ruta vs. `/api/portal/mis-datos` ───────────────────────────────────
 * Las dos muestran datos del trabajador y es fácil confundirlas. No cubren lo
 * mismo:
 *
 *   · ESTA ruta es la vista OPERATIVA de siempre (ficha del empleado): lo que
 *     el trabajador necesita para su día a día, con los datos de contacto y de
 *     salud declarados editables por él mismo (ver `PATCH` más abajo).
 *   · `/api/portal/mis-datos` es la vista LEGAL de Acceso (Ley 21.719):
 *     TODOS los campos que se tratan, agrupados por categoría con su base
 *     legal y plazo de conservación, sin excepción — incluye campos que acá
 *     no aparecen y es de solo lectura.
 *
 * Un campo nuevo de la ficha va primero a `mis-datos` (ahí es obligatorio por
 * ley) y a esta ruta solo si además tiene sentido en el uso diario del portal.
 *
 * Fechas: siempre ISO (`aFecha` entiende Timestamp, ms, ISO y `yyyy-mm-dd`);
 * una fecha ilegible sale `null`, nunca rompe la respuesta.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { estadoPinFirma } from "@/lib/auth/pinFirma";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { cargoLabel } from "@/lib/shared/trabajador";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { CAJAS_COMPENSACION } from "@/lib/domain/hr/parametrosLiquidacion";
import { aFecha } from "@/lib/portal/fechas";
import { ORGANISMOS, claveOrganismo } from "@/lib/portal/organismos";
import { validarCambiosPerfil } from "@/lib/portal/perfil/validarPerfil";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

function comoFechaIso(valor: unknown): string | null {
  return aFecha(valor)?.toISOString() ?? null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const [trabajador, organizacion] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);

    if (!trabajador) {
      return json({ error: "Ficha no encontrada." }, 404);
    }

    // El hash/salt del PIN de Firma nunca sale de acá — solo si existe o no,
    // para que el front sepa si mostrar "Configurar PIN" o "Cambiar PIN".
    const pin = await estadoPinFirma(sesion.trabajadorId, trabajador);

    const claveOrg = claveOrganismo(organizacion?.organismoLey16744);
    const caja = CAJAS_COMPENSACION.find((c) => c.valor === (organizacion?.cajaCompensacion ?? "").trim());

    return json({
      ok: true,
      pinConfigurado: pin.configurado,
      pinDebeCambiar: pin.debeCambiar,
      trabajador: {
        nombres: trabajador.nombres,
        apellidos: trabajador.apellidos,
        rut: trabajador.rut,
        // `cargoId` guarda la CLAVE ("CAPATAZ"), no el texto. Enviarla cruda
        // dejaba al trabajador viendo un identificador interno donde debería
        // decir su cargo. `cargoLabel` es el mismo helper que usa el panel.
        cargo: trabajador.cargoId ? cargoLabel(trabajador.cargoId) : null,
        estado: trabajador.estado,
        tipoContrato: trabajador.tipoContrato,
        jornada: trabajador.jornada ?? null,
        fechaIngreso: comoFechaIso(trabajador.fechaIngreso),

        // Información básica
        profesion: trabajador.profesion ?? null,
        fechaNacimiento: comoFechaIso(trabajador.fechaNacimiento),
        nacionalidad: trabajador.nacionalidad ?? null,
        estadoCivil: trabajador.estadoCivil ?? null,
        sexo: trabajador.sexo ?? null,
        genero: trabajador.genero ?? null,

        // Contacto
        emailEmpresa: trabajador.emailEmpresa ?? null,
        emailPersonal: trabajador.emailPersonal ?? null,
        telefonoEmpresa: trabajador.telefonoEmpresa ?? null,
        telefonoPersonal: trabajador.telefonoPersonal ?? null,
        anexo: trabajador.anexo ?? null,
        direccion: trabajador.direccion ?? null,
        comuna: trabajador.comuna ?? null,
        ciudad: trabajador.ciudad ?? null,

        contactoEmergencia: trabajador.contactoEmergencia ?? null,

        // Sueldo base — se muestra acá aunque no sea editable porque ya es
        // visible en `/api/portal/liquidaciones` (cada liquidación trae
        // `sueldoBase`). Ocultarlo solo en el perfil no protegía nada y le
        // daba al trabajador la impresión de que el sistema le esconde su
        // propio sueldo, cuando dos clics más allá ya lo puede ver.
        sueldoBase: trabajador.sueldoBase ?? null,

        // Previsión y salud
        afp: trabajador.afp ?? null,
        prevision: trabajador.prevision ?? null,
        mutual: trabajador.mutual ?? null,
        planSalud: trabajador.planSalud ?? null,
        valorPlanSalud: trabajador.valorPlanSalud ?? null,
        cargasFamiliares: trabajador.asignacionFamiliar?.numeroCargas ?? 0,

        // Información adicional
        alergiasEnfermedades: trabajador.alergiasEnfermedades ?? null,
        acercaDe: trabajador.acercaDe ?? null,

        // El número de cuenta completo se envía porque es un portal privado de
        // self-service y el trabajador pide ver su información bancaria completa.
        cuentaDeposito: trabajador.datosBancarios
          ? {
              banco: trabajador.datosBancarios.banco,
              tipoCuenta: trabajador.datosBancarios.tipoCuenta,
              numeroCuenta: trabajador.datosBancarios.numeroCuenta ?? "",
            }
          : null,
      },
      empresa: {
        nombre: organizacion?.razonSocial || organizacion?.nombre || "Tu empresa",
        rut: organizacion?.rut ?? "",
        // El organismo de la Ley 16.744 y la caja son de la EMPRESA, no de la ficha.
        organismo: claveOrg ? { clave: claveOrg, nombre: ORGANISMOS[claveOrg].sigla } : null,
        cajaCompensacion: caja ? caja.etiqueta : null,
      },
    });
  } catch (error) {
    console.error("[api/portal/perfil] Error:", error);
    return json({ error: "No se pudo cargar tu perfil." }, 500);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-perfil:${auth.sesion.trabajadorId}`, { maxRequests: 20, windowMs: 60_000 });
  if (!limite.allowed) {
    return json({ error: "Demasiados cambios seguidos. Espera un momento." }, 429);
  }

  try {
    const payload = await request.json().catch(() => null);

    // Solo se aceptan los campos que el trabajador puede cambiar (contacto y
    // salud declarada); lo demás del cuerpo se descarta.
    const validado = validarCambiosPerfil(payload);
    if (!validado.ok) return json({ error: validado.error }, 400);

    // Se escribe con Admin SDK. Antes esto pasaba por
    // `rrhhDocumentosApplicationService`, que usa el SDK cliente: en un route
    // handler no hay sesión de navegador, la escritura salía sin autenticar y
    // Firestore la rechazaba — el trabajador veía siempre "Error al actualizar
    // el perfil" al corregir su dirección.
    //
    // `sesion.trabajadorId` y `sesion.organizationId` vienen de los claims
    // verificados del token de portal, nunca del body.
    const actualizado = await liquidacionAdminRepository.actualizarTrabajador(
      sesion.trabajadorId,
      sesion.organizationId,
      validado.cambios as Record<string, unknown>,
    );

    if (!actualizado) {
      return json({ error: "No encontramos tu ficha." }, 404);
    }

    return json({ ok: true, message: "Perfil actualizado correctamente." });
  } catch (error) {
    console.error("[api/portal/perfil PATCH] Error:", error);
    return json({ error: "Error al actualizar el perfil." }, 500);
  }
}
