/**
 * GET /api/portal/mis-datos
 *
 * Derechos de ACCESO y PORTABILIDAD del titular (Ley 21.719).
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * La política de privacidad de ObraPro declara que el trabajador goza de los
 * derechos ARCOP. Hasta ahora solo Cancelación tenía mecanismo (el botón de
 * eliminar cuenta): un trabajador no tenía forma de ver qué se guarda de él ni
 * de llevárselo. Esta ruta cubre los dos derechos que no requieren decisión de
 * nadie — el titular tiene derecho a ver y a portar lo que ya es suyo.
 *
 * Rectificación, Cancelación y Oposición NO se sirven acá a propósito: esas las
 * resuelve el empleador, que es el Responsable del Tratamiento. Se tramitan
 * como solicitud formal en `/api/portal/derechos-arcop`, con su propio plazo de
 * 30 días corridos. Ver `derechosArcop.ts` (`DERECHOS_CON_SOLICITUD`).
 *
 * ── Un solo payload para los dos derechos ───────────────────────────────────
 * Acceso (ver en pantalla) y Portabilidad (descargar) se sirven con la MISMA
 * respuesta. Es deliberado: si fueran dos construcciones distintas, tarde o
 * temprano una mostraría un campo que la otra no, y el titular vería algo
 * diferente de lo que se lleva. La ley pide para portabilidad un formato
 * "estructurado, de uso común y lectura mecánica" — este JSON lo es, y el
 * cliente lo ofrece como archivo sin volver a pedirlo.
 *
 * ── Qué sale y qué no ───────────────────────────────────────────────────────
 * Se enumeran los campos uno por uno, igual que en `/api/portal/perfil`, en vez
 * de volcar el documento de Firestore. Quedan fuera los identificadores
 * internos (`portalUid`, `creadoPor`, `organizationId`) porque no son datos
 * personales del titular sino del sistema, y las URL firmadas de documentos,
 * que se sirven por sus propias rutas con verificación en cada descarga.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { cargoLabel } from "@/lib/shared/trabajador";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import {
  CATALOGO_DATOS,
  ORDEN_CATEGORIAS,
  type CategoriaDato,
} from "@/lib/domain/legal/derechosArcop";
import type { Trabajador } from "@/types/rrhh";
import { aFecha } from "@/lib/portal/fechas";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

/** Un dato concreto del titular, ya formateado para mostrar. */
interface CampoExpuesto {
  campo: string;
  valor: string | number | boolean | null;
}

/**
 * Día `yyyy-mm-dd` de una fecha de la ficha. Acepta Timestamp, ms, ISO y
 * `yyyy-mm-dd` (`aFecha`); una fecha ilegible sale `null` en vez de romper.
 * Se toma el día en UTC: las fechas de la ficha se guardan a medianoche UTC o al
 * mediodía local, y en ambos casos el día UTC es el que escribió RRHH.
 */
function iso(valor: unknown): string | null {
  const d = aFecha(valor);
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Normaliza cualquier valor a algo legible; `undefined` se vuelve `null`. */
function v(valor: unknown): string | number | boolean | null {
  if (valor === undefined || valor === null || valor === "") return null;
  if (
    typeof valor === "string" ||
    typeof valor === "number" ||
    typeof valor === "boolean"
  ) {
    return valor;
  }
  return null;
}

/**
 * Reparte los campos de la ficha en las categorías del catálogo.
 *
 * El reparto no es cosmético: cada categoría arrastra su base legal y su plazo
 * de conservación, así que ubicar un campo en la categoría equivocada le
 * atribuye una justificación que no le corresponde.
 */
function camposPorCategoria(
  t: Trabajador,
): Record<CategoriaDato, CampoExpuesto[]> {
  const banco = t.datosBancarios as
    { banco?: string; tipoCuenta?: string; numeroCuenta?: string } | undefined;
  const emergencia = t.contactoEmergencia as
    { nombre?: string; telefono?: string; parentesco?: string } | undefined;

  return {
    identificacion: [
      { campo: "RUT", valor: v(t.rut) },
      { campo: "Nombres", valor: v(t.nombres) },
      { campo: "Apellidos", valor: v(t.apellidos) },
      { campo: "Fecha de nacimiento", valor: iso(t.fechaNacimiento) },
      { campo: "Nacionalidad", valor: v(t.nacionalidad) },
      { campo: "Estado civil", valor: v(t.estadoCivil) },
      { campo: "Sexo", valor: v(t.sexo) },
      { campo: "Género", valor: v(t.genero) },
    ],
    contacto: [
      { campo: "Correo de empresa", valor: v(t.emailEmpresa) },
      { campo: "Correo personal", valor: v(t.emailPersonal) },
      { campo: "Teléfono de empresa", valor: v(t.telefonoEmpresa) },
      { campo: "Teléfono personal", valor: v(t.telefonoPersonal) },
      { campo: "Anexo", valor: v(t.anexo) },
      { campo: "Dirección", valor: v(t.direccion) },
      { campo: "Comuna", valor: v(t.comuna) },
      { campo: "Ciudad", valor: v(t.ciudad) },
      { campo: "Contacto de emergencia", valor: v(emergencia?.nombre) },
      { campo: "Teléfono de emergencia", valor: v(emergencia?.telefono) },
      { campo: "Parentesco del contacto", valor: v(emergencia?.parentesco) },
    ],
    contractual: [
      { campo: "Cargo", valor: t.cargoId ? cargoLabel(t.cargoId) : null },
      { campo: "Profesión", valor: v(t.profesion) },
      { campo: "Tipo de contrato", valor: v(t.tipoContrato) },
      { campo: "Fecha de ingreso", valor: iso(t.fechaIngreso) },
      { campo: "Fecha de término", valor: iso(t.fechaTermino) },
      { campo: "Estado", valor: v(t.estado) },
      { campo: "Jornada", valor: v(t.jornada) },
      { campo: "Distribución de la semana", valor: v(t.distribucionJornada) },
      { campo: "Días a la semana", valor: v(t.distribucionDias) },
      { campo: "Tipo de visa", valor: v(t.tipoVisa) },
      { campo: "Vencimiento de visa", valor: iso(t.vencimientoVisa) },
    ],
    remuneracional: [
      { campo: "Sueldo base", valor: v(t.sueldoBase) },
      { campo: "Banco", valor: v(banco?.banco) },
      { campo: "Tipo de cuenta", valor: v(banco?.tipoCuenta) },
      { campo: "Número de cuenta", valor: v(banco?.numeroCuenta) },
      {
        campo: "Cargas familiares (asignación familiar)",
        valor:
          typeof t.asignacionFamiliar?.numeroCargas === "number"
            ? t.asignacionFamiliar.numeroCargas
            : null,
      },
      {
        campo: "Tramo de asignación familiar",
        valor: v(t.asignacionFamiliar?.tramo),
      },
    ],
    previsional: [
      { campo: "AFP", valor: v(t.afp) },
      { campo: "Sistema de salud", valor: v(t.prevision) },
      { campo: "Plan de salud", valor: v(t.planSalud) },
      { campo: "Valor del plan", valor: v(t.valorPlanSalud) },
      { campo: "Mutualidad", valor: v(t.mutual) },
      { campo: "Trabajo pesado", valor: v(t.trabajoPesado) },
      { campo: "Condición de discapacidad", valor: v(t.discapacidad) },
      {
        campo: "Alergias o enfermedades declaradas",
        valor: v(t.alergiasEnfermedades),
      },
    ],
    prevencion: [
      { campo: "ODI firmada", valor: v(t.tieneODI) },
      { campo: "Fecha de entrega de EPP", valor: iso(t.fechaEntregaEPP) },
      { campo: "Talla de ropa", valor: v(t.tallaRopa) },
      { campo: "Número de calzado", valor: v(t.numeroCalzado) },
      {
        campo: "Acreditaciones registradas",
        valor: Array.isArray(t.acreditaciones) ? t.acreditaciones.length : 0,
      },
    ],
    // Asistencia y documentos no viven en la ficha: se resumen aparte, con la
    // cuenta de registros, para no traer miles de filas a esta respuesta.
    asistencia: [],
    documental: [],
  };
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const [trabajador, empresa, liquidaciones, diasFeriadoUsados] =
      await Promise.all([
        liquidacionAdminRepository.getTrabajador(
          sesion.trabajadorId,
          sesion.organizationId,
        ),
        liquidacionAdminRepository.getOrganizacion(sesion.organizationId),
        // Orden del repositorio: (organizationId, trabajadorId). Estaba invertido
        // y la cuenta de liquidaciones salía siempre en 0.
        liquidacionAdminRepository.listLiquidacionesPorTrabajador(
          sesion.organizationId,
          sesion.trabajadorId,
        ),
        liquidacionAdminRepository.diasFeriadoUsados(
          sesion.trabajadorId,
          sesion.organizationId,
        ),
      ]);

    if (!trabajador) {
      return json({ error: "Ficha no encontrada." }, 404);
    }

    const porCategoria = camposPorCategoria(trabajador);

    const categorias = ORDEN_CATEGORIAS.map((clave) => {
      const meta = CATALOGO_DATOS[clave];
      const campos = porCategoria[clave];
      return {
        categoria: clave,
        titulo: meta.titulo,
        finalidad: meta.finalidad,
        baseLegal: meta.baseLegal,
        fundamento: meta.fundamento,
        conservacion: meta.conservacion,
        sensible: meta.sensible,
        // Se informan también los campos vacíos: que un dato NO se tenga es
        // parte de lo que el titular tiene derecho a saber.
        campos,
        conDato: campos.filter((c) => c.valor !== null).length,
      };
    });

    return json({
      ok: true,
      generadoEn: new Date().toISOString(),
      /** El titular de los datos. */
      titular: {
        nombres: trabajador.nombres,
        apellidos: trabajador.apellidos,
        rut: trabajador.rut,
      },
      /** Quien decide sobre estos datos y a quien se dirigen las solicitudes. */
      responsableDelTratamiento: {
        nombre: empresa?.nombre ?? null,
        rut: empresa?.rut ?? null,
      },
      /** Quien provee la infraestructura. No decide sobre los datos. */
      encargadoDelTratamiento: "ObraPro Chile",
      marcoLegal: "Ley 21.719 de Protección de Datos Personales (Chile)",
      categorias,
      /** Registros asociados que no viven en la ficha. */
      registrosAsociados: {
        liquidacionesEmitidas: liquidaciones.length,
        diasFeriadoUsados,
      },
    });
  } catch (error) {
    console.error("[mis-datos] error:", error);
    return json(
      { error: "No se pudo reunir la información. Intenta nuevamente." },
      500,
    );
  }
}
