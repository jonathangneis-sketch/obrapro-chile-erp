/**
 * GET /api/portal/perfil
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
 *     el trabajador necesita para su día a día, con 7 campos de contacto
 *     editables por él mismo (ver `PATCH` más abajo).
 *   · `/api/portal/mis-datos` es la vista LEGAL de Acceso (Ley 21.719):
 *     TODOS los campos que se tratan, agrupados por categoría con su base
 *     legal y plazo de conservación, sin excepción — incluye campos que acá
 *     no aparecen y es de solo lectura.
 *
 * Un campo nuevo de la ficha va primero a `mis-datos` (ahí es obligatorio por
 * ley) y a esta ruta solo si además tiene sentido en el uso diario del portal.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { cargoLabel } from "@/lib/shared/trabajador";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";

export const runtime = "nodejs";

function comoFechaIso(valor: unknown): string | null {
  if (!valor) return null;
  const conToDate = valor as { toDate?: () => Date };
  if (typeof conToDate?.toDate === "function") return conToDate.toDate().toISOString();
  if (typeof valor === "string") return valor;
  return null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const [trabajador, empresa] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(sesion.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacion(sesion.organizationId),
    ]);

    if (!trabajador) {
      return NextResponse.json({ error: "Ficha no encontrada." }, { status: 404 });
    }

    // El hash/salt del PIN de Firma nunca sale de acá — solo si existe o no,
    // para que el front sepa si mostrar "Configurar PIN" o "Cambiar PIN".
    const pinConfigurado = Boolean((trabajador as { pinFirmaHash?: string }).pinFirmaHash);

    return NextResponse.json({
      ok: true,
      pinConfigurado,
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
        fechaIngreso: comoFechaIso(trabajador.fechaIngreso),
        
        // Información Básica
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

        // Previsión y Salud
        afp: trabajador.afp ?? null,
        prevision: trabajador.prevision ?? null,
        mutual: trabajador.mutual ?? null,
        planSalud: trabajador.planSalud ?? null,
        valorPlanSalud: trabajador.valorPlanSalud ?? null,
        cargasFamiliares: trabajador.asignacionFamiliar?.numeroCargas ?? 0,

        // Información Adicional
        alergiasEnfermedades: trabajador.alergiasEnfermedades ?? null,
        acercaDe: trabajador.acercaDe ?? null,

        // El número de cuenta completo ahora se envía porque es un portal privado de self-service.
        // Si bien antes se enmascaraba, el usuario pide ver su "Información Bancaria" completa (ej: Kameone).
        cuentaDeposito: trabajador.datosBancarios
          ? {
              banco: trabajador.datosBancarios.banco,
              tipoCuenta: trabajador.datosBancarios.tipoCuenta,
              numeroCuenta: trabajador.datosBancarios.numeroCuenta ?? "",
            }
          : null,
      },
      empresa: { nombre: empresa.nombre, rut: empresa.rut },
    });
  } catch (error) {
    console.error("[api/portal/perfil] Error:", error);
    return NextResponse.json({ error: "No se pudo cargar tu perfil." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const payload = await request.json();

    // Filtramos explícitamente los campos permitidos (Categoría 2)
    const allowedUpdates: Record<string, any> = {};
    if (payload.emailPersonal !== undefined) allowedUpdates.emailPersonal = payload.emailPersonal;
    if (payload.telefonoPersonal !== undefined) allowedUpdates.telefonoPersonal = payload.telefonoPersonal;
    if (payload.direccion !== undefined) allowedUpdates.direccion = payload.direccion;
    if (payload.comuna !== undefined) allowedUpdates.comuna = payload.comuna;
    if (payload.ciudad !== undefined) allowedUpdates.ciudad = payload.ciudad;
    if (payload.alergiasEnfermedades !== undefined) allowedUpdates.alergiasEnfermedades = payload.alergiasEnfermedades;
    if (payload.contactoEmergencia !== undefined) allowedUpdates.contactoEmergencia = payload.contactoEmergencia;

    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json({ error: "No hay campos válidos para actualizar." }, { status: 400 });
    }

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
      allowedUpdates,
    );

    if (!actualizado) {
      return NextResponse.json({ error: "No encontramos tu ficha." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, message: "Perfil actualizado correctamente." });
  } catch (error) {
    console.error("[api/portal/perfil PATCH] Error:", error);
    return NextResponse.json({ error: "Error al actualizar el perfil." }, { status: 500 });
  }
}
