/**
 * Reglas de qué se puede corregir de un trabajador, y con qué valores.
 *
 * Vive fuera del route handler por dos razones. Una: los archivos `route.ts` de
 * Next solo pueden exportar los métodos HTTP y algunos valores de configuración,
 * así que la lógica no se puede exportar desde ahí para probarla. Dos: es una
 * regla de dominio —qué campos de una ficha laboral son corregibles y cuáles
 * son identidad del sistema— y el proyecto pide que eso viva en `lib/domain`.
 */
import { validarRUT } from "@/lib/security/rut";

/**
 * Campos que RRHH puede corregir desde el panel.
 *
 * Se enumera lo que SE PUEDE tocar en vez de intentar recordar qué excluir:
 * un `update` con el body crudo dejaría escribir desde el navegador campos que
 * no son datos del trabajador sino estado del sistema.
 *
 * Deliberadamente FUERA de la lista:
 *   `organizationId`                       mover una ficha de empresa es una migración, no una edición
 *   `portalUid` `portalEmail` `portalInvitadoEn`  los gestiona el flujo de invitación al portal
 *   `pinFirmaHash` `pinFirmaSalt`          solo el trabajador los establece, y hasheados
 *   `creadoEn` `actualizadoEn`             marcas del sistema
 */
export const CAMPOS_EDITABLES_TRABAJADOR = [
  // Identificación
  "rut", "nombres", "apellidos", "profesion", "nacionalidad",
  "estadoCivil", "sexo", "genero", "fechaNacimiento",
  // Contacto
  "emailEmpresa", "emailPersonal", "telefonoEmpresa", "telefonoPersonal",
  "anexo", "direccion", "comuna", "ciudad", "contactoEmergencia",
  // Contrato y asignación
  "cargoId", "tipoContrato", "sueldoBase", "colacion", "movilizacion",
  "fechaIngreso", "estado", "proyectoId",
  // Previsión y salud
  "afp", "prevision", "mutual", "planSalud", "valorPlanSalud", "asignacionFamiliar",
  // Feriado progresivo (Art. 68)
  "aniosTrabajoPrevios", "aniosTrabajoPreviosRespaldo",
  // Bancario
  "datosBancarios",
  // Adicional
  "acercaDe", "alergiasEnfermedades",
] as const;

/** Campos que, si vienen, deben ser números finitos y no negativos. */
const CAMPOS_MONTO = ["sueldoBase", "colacion", "movilizacion", "valorPlanSalud"] as const;

/** Campos de texto que no pueden quedar vacíos si se envían. */
const CAMPOS_OBLIGATORIOS = ["nombres", "apellidos"] as const;

export type CambiosTrabajador = Record<string, unknown>;

/**
 * Deja pasar solo los campos editables. Todo lo demás se descarta en silencio:
 * el llamador no necesita saber qué intentó mandar de más, y devolver un error
 * por cada campo desconocido convierte cualquier cambio de forma del formulario
 * en un fallo.
 */
export function filtrarCamposEditables(body: CambiosTrabajador): CambiosTrabajador {
  const cambios: CambiosTrabajador = {};
  for (const campo of CAMPOS_EDITABLES_TRABAJADOR) {
    if (body[campo] !== undefined) cambios[campo] = body[campo];
  }
  return cambios;
}

/**
 * Valida los cambios. Devuelve el mensaje de error, o `null` si están bien.
 *
 * El mensaje va dirigido a quien está editando la ficha, no al desarrollador:
 * dice qué corregir, no qué regla se incumplió.
 */
export function validarCambiosTrabajador(cambios: CambiosTrabajador): string | null {
  // El RUT es el identificador legal del trabajador: aparece en su contrato, en
  // cada liquidación y en el archivo Previred. Uno con dígito verificador
  // inválido propaga el error a documentos con valor legal.
  if (cambios.rut !== undefined) {
    if (typeof cambios.rut !== "string" || !validarRUT(cambios.rut)) {
      return "El RUT no es válido: revisa el dígito verificador.";
    }
  }

  for (const campo of CAMPOS_OBLIGATORIOS) {
    const valor = cambios[campo];
    if (valor === undefined) continue;
    if (typeof valor !== "string" || valor.trim() === "") {
      return `El campo "${campo}" no puede quedar vacío.`;
    }
  }

  // El sueldo base es la base de toda liquidación: puede cambiar, pero no
  // quedar vacío. (Los otros montos sí aceptan null para quitar el valor.)
  if (cambios.sueldoBase === null) {
    return 'El campo "sueldoBase" no puede quedar vacío.';
  }

  for (const campo of CAMPOS_MONTO) {
    const valor = cambios[campo];
    if (valor === undefined || valor === null) continue;
    // Sin esta comprobación un sueldo base negativo entraba tal cual y
    // contaminaba la liquidación, el costo de obra y el archivo Previred.
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) {
      return `El campo "${campo}" debe ser un número mayor o igual a cero.`;
    }
  }

  for (const campo of CAMPOS_FECHA) {
    const valor = cambios[campo];
    if (valor === undefined || valor === null) continue;
    if (fechaCalendarioDe(valor) === null) {
      return `El campo "${campo}" debe ser una fecha válida (AAAA-MM-DD).`;
    }
  }

  // Art. 68: los años con empleadores anteriores se cuentan enteros, de 0 a
  // 10 (lo que la ley permite hacer valer).
  const previos = cambios.aniosTrabajoPrevios;
  if (previos !== undefined && previos !== null) {
    if (typeof previos !== "number" || !Number.isInteger(previos) || previos < 0 || previos > 10) {
      return "Los años con empleadores anteriores deben ser un número entero entre 0 y 10 (Art. 68).";
    }
  }

  return null;
}

/** Fechas de la ficha: se guardan como fecha (Timestamp), nunca como texto. */
const CAMPOS_FECHA = ["fechaIngreso", "fechaNacimiento"] as const;

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

/**
 * "AAAA-MM-DD" (o con hora, "AAAA-MM-DDT00:00:00") → la misma fecha a las
 * 12:00 UTC, que cae en el mismo día en Chile y en el servidor. `null` si no
 * es una fecha de calendario real (p. ej. 2026-02-30).
 */
export function fechaCalendarioDe(valor: unknown): Date | null {
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  if (typeof valor !== "string") return null;
  const m = PATRON_FECHA.exec(valor.trim());
  if (!m) return null;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia, 12, 0, 0));
  if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) {
    return null;
  }
  return fecha;
}

/**
 * Deja los cambios listos para guardar. Hasta ene-2027 la ficha editada
 * guardaba `fechaIngreso` y `fechaNacimiento` como TEXTO: el finiquito de ese
 * trabajador fallaba al abrir (`.toDate()` sobre un texto) y la liquidación
 * perdía la fecha de ingreso (regla de 11 años de cesantía, mes de ingreso).
 * El Admin SDK guarda un `Date` como Timestamp. Llamar después de validar.
 */
export function prepararCambiosParaGuardar(cambios: CambiosTrabajador): CambiosTrabajador {
  const listos: CambiosTrabajador = { ...cambios };
  for (const campo of CAMPOS_FECHA) {
    const valor = listos[campo];
    if (valor === undefined || valor === null) continue;
    const fecha = fechaCalendarioDe(valor);
    if (fecha) listos[campo] = fecha;
  }
  return listos;
}
