/**
 * DERECHOS ARCOP — Ley 21.719 de Protección de Datos Personales (Chile).
 *
 * ── El problema que resuelve ────────────────────────────────────────────────
 * La política de privacidad de ObraPro (`/legal/privacidad`) declara que "usted
 * y sus trabajadores gozan de los derechos de Acceso, Rectificación,
 * Cancelación, Oposición y Portabilidad (ARCOP)". De esos cinco, hasta
 * septiembre de 2026 solo el "Eliminar Cuenta y Datos" del perfil del ERP tenía
 * un mecanismo real — y ese botón borra la cuenta del USUARIO de la
 * constructora, no la del trabajador: el Portal del Trabajador no tenía ninguna
 * forma de ejercer Cancelación.
 *
 * Los otros cuatro eran una promesa escrita sin nada detrás — y a partir del
 * 15 de octubre de 2027, fecha de entrada en plena vigencia de la ley (la Ley
 * 21.855, D.O. 23-11-2026, la postergó desde el 1 de diciembre de 2026), es una
 * promesa exigible ante la Agencia de Protección de Datos Personales.
 *
 * ── Quién responde qué ──────────────────────────────────────────────────────
 * Distinción que atraviesa todo este módulo y que la propia política ya fija:
 *
 *   · El CLIENTE (la constructora) es el Responsable del Tratamiento. Es quien
 *     decide qué datos se recogen y para qué, y por lo tanto quien resuelve una
 *     solicitud de rectificación u oposición.
 *   · ObraPro es el Encargado del Tratamiento. Provee la infraestructura, no
 *     decide sobre los datos.
 *
 * Consecuencia de diseño: el sistema NUNCA resuelve una solicitud por su
 * cuenta. Registra, computa el plazo y la pone delante de quien debe decidir.
 * Un ERP que corrigiera datos del trabajador sin pasar por el empleador estaría
 * tomando una decisión que no le corresponde.
 *
 * Acceso y Portabilidad son la excepción y por eso se sirven directo: no
 * requieren decisión de nadie — el titular tiene derecho a ver y a llevarse lo
 * que ya es suyo.
 *
 * ── Sobre el catálogo de datos ──────────────────────────────────────────────
 * `CATALOGO_DATOS` no está acá solo para pintar el portal. Es el germen del
 * Registro de Actividades de Tratamiento (RAT) que la misma ley exige:
 * categoría, finalidad, base legal, conservación y si es dato sensible. Una
 * sola fuente para las tres obligaciones (Acceso, Portabilidad y RAT) evita
 * que se contradigan entre sí, que es lo que pasa cuando cada una se escribe
 * por separado.
 *
 * ⚠ Las bases legales y las calificaciones de "sensible" de este catálogo son
 * una lectura razonada, no una asesoría jurídica. Deben revisarse con abogado
 * antes de publicarse como declaración formal ante la Agencia.
 */

// ─── Plazos ──────────────────────────────────────────────────────────────────

/**
 * Plazo legal para responder una solicitud del titular: 30 días CORRIDOS.
 *
 * Corridos, no hábiles — a diferencia de los plazos de Ley Karín
 * (`plazosLeyKarin.ts`), que sí son hábiles administrativos. Confundirlos daría
 * casi una semana y media de margen que no existe.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";

export const DIAS_PLAZO_LEGAL = 30;

/** La ley admite prorrogar por una sola vez, por otros 30 días corridos. */
export const DIAS_PRORROGA = 30;

/** Días restantes bajo los cuales la solicitud se marca "por vencer". */
const UMBRAL_POR_VENCER = 7;

export type DerechoArcop =
  "acceso" | "rectificacion" | "cancelacion" | "oposicion" | "portabilidad";

export type EstadoSolicitudArcop =
  "pendiente" | "prorrogada" | "respondida" | "rechazada";

export type SeveridadPlazoArcop = "ok" | "por_vencer" | "vencido";

export interface PlazoArcop {
  derecho: DerechoArcop;
  /** Qué obligación tiene el Responsable frente a esta solicitud. */
  descripcion: string;
  /** Días corridos de plazo, ya contando la prórroga si la hubo. */
  diasPlazo: number;
  diasTranscurridos: number;
  /** Negativo = días de atraso. */
  diasRestantes: number;
  fechaLimite: Date;
  severidad: SeveridadPlazoArcop;
  /** `true` cuando ya se respondió o rechazó: el plazo dejó de correr. */
  cerrado: boolean;
  /** `true` si aún puede pedirse la prórroga (una sola vez, y estando vigente). */
  puedeProrrogarse: boolean;
}

/**
 * Etiqueta legible del derecho — misma fuente para el portal, el panel de
 * RRHH y los correos, para que un derecho no se llame distinto en cada
 * pantalla.
 */
export const LABEL_DERECHO: Record<DerechoArcop, string> = {
  acceso: "Acceso",
  rectificacion: "Rectificación",
  cancelacion: "Cancelación",
  oposicion: "Oposición",
  portabilidad: "Portabilidad",
};

/**
 * Derechos que se tramitan como SOLICITUD FORMAL, con seguimiento de plazo y
 * respuesta del Responsable (`solicitudesArcopRepository` / colección
 * `solicitudes_arcop`).
 *
 * Acceso y Portabilidad NO pasan por acá: se sirven al instante en
 * `/api/portal/mis-datos` porque no requieren la decisión de nadie — el titular
 * tiene derecho a ver y a llevarse lo que ya es suyo.
 *
 * Cancelación SÍ pasa por acá, y la razón importa: para un trabajador la
 * supresión casi nunca es incondicional. La ley admite conservar los datos cuyo
 * tratamiento es necesario para cumplir una obligación legal del responsable
 * (Art. 12 de la Ley 21.719; mismo criterio que ya aplica
 * `retencionDocumental.ts`): nómina y cotizaciones (Art. 54 CT), contrato
 * (Art. 9 CT), finiquito (Art. 177 CT), asistencia (Art. 33 CT) y documentos
 * tributarios (Art. 200 Código Tributario). Borrarlos a pedido del titular
 * dejaría a la empresa sin cómo acreditar que pagó sueldos y destruiría la
 * prueba que protege al propio trabajador. Decidir qué se conserva y qué no es
 * una decisión del Responsable del Tratamiento, no del sistema — por eso se
 * tramita con plazo y respuesta, igual que Rectificación y Oposición.
 *
 * (Antes esto decía que Cancelación "tiene su propio botón de Eliminar Cuenta y
 * Datos": ese botón está en el perfil del ERP y borra la cuenta del usuario de
 * la constructora, no la del trabajador. El portal no tenía ninguna forma de
 * ejercer Cancelación — ese era el hueco P4 de la auditoría.)
 */
export const DERECHOS_CON_SOLICITUD: readonly DerechoArcop[] = [
  "rectificacion",
  "cancelacion",
  "oposicion",
];

const OBLIGACION: Record<DerechoArcop, string> = {
  acceso:
    "Entregar al titular la información que se trata sobre él, su finalidad y su origen.",
  rectificacion:
    "Corregir los datos inexactos, desactualizados o incompletos que indique el titular.",
  cancelacion:
    "Eliminar los datos cuando ya no exista base legal para conservarlos.",
  oposicion:
    "Cesar el tratamiento cuando el titular se opone y no prevalece una obligación legal.",
  portabilidad:
    "Entregar los datos en un formato estructurado, de uso común y lectura mecánica.",
};

/**
 * Día calendario EN CHILE de un instante, anclado a las 12:00 UTC, para
 * contar días completos sin depender de la zona horaria del servidor.
 *
 * Corregido 2026-12-30: antes se usaba la medianoche LOCAL del servidor (UTC
 * en Vercel): una solicitud del jueves 22:30 hora de Chile se contaba desde el
 * viernes y el plazo quedaba con un día menos.
 */
function aDiaChile(fecha: Date): Date {
  if (Number.isNaN(fecha.getTime())) return new Date(Number.NaN);
  return new Date(`${fechaISOChile(fecha)}T12:00:00Z`);
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Días corridos entre dos fechas (días calendario en Chile), sin contar el día inicial. */
export function diasCorridos(desde: Date, hasta: Date): number {
  const d = Math.round(
    (aDiaChile(hasta).getTime() - aDiaChile(desde).getTime()) / MS_POR_DIA,
  );
  return d > 0 ? d : 0;
}

/**
 * Suma días corridos a una fecha, sin mutarla. Devuelve el día calendario en
 * Chile a las 12:00 UTC.
 */
export function sumarDiasCorridos(desde: Date, dias: number): Date {
  const f = aDiaChile(desde);
  f.setUTCDate(f.getUTCDate() + dias);
  return f;
}

/**
 * Estado del plazo de una solicitud ARCOP.
 *
 * Función PURA: `hoy` se inyecta siempre, para que el resultado sea
 * determinístico y los tests no caduquen — mismo criterio que
 * `calcularPlazoLeyKarin`.
 *
 * @param fechaSolicitud Cuándo la presentó el titular.
 * @param derecho        Derecho invocado.
 * @param estado         Estado actual de la gestión.
 * @param hoy            Fecha de referencia del cómputo.
 */
export function calcularPlazoArcop(
  fechaSolicitud: Date,
  derecho: DerechoArcop,
  estado: EstadoSolicitudArcop,
  hoy: Date,
): PlazoArcop {
  const prorrogada = estado === "prorrogada";
  const cerrado = estado === "respondida" || estado === "rechazada";

  const diasPlazo = DIAS_PLAZO_LEGAL + (prorrogada ? DIAS_PRORROGA : 0);
  const diasTranscurridos = diasCorridos(fechaSolicitud, hoy);
  const diasRestantes = diasPlazo - diasTranscurridos;
  const fechaLimite = sumarDiasCorridos(fechaSolicitud, diasPlazo);

  let severidad: SeveridadPlazoArcop;
  if (cerrado) {
    // Una solicitud ya respondida no vuelve a alarmar aunque la fecha pase.
    severidad = "ok";
  } else if (diasRestantes < 0) {
    severidad = "vencido";
  } else if (diasRestantes <= UMBRAL_POR_VENCER) {
    severidad = "por_vencer";
  } else {
    severidad = "ok";
  }

  return {
    derecho,
    descripcion: OBLIGACION[derecho],
    diasPlazo,
    diasTranscurridos,
    diasRestantes,
    fechaLimite,
    severidad,
    cerrado,
    // Prorrogar una solicitud ya vencida no la sanea: la prórroga se pide
    // dentro del plazo original, no después de incumplirlo.
    puedeProrrogarse: !cerrado && !prorrogada && diasRestantes >= 0,
  };
}

/** Texto corto para la UI. */
export function describirPlazoArcop(plazo: PlazoArcop): string {
  if (plazo.cerrado) return "Atendida";
  if (plazo.diasRestantes < 0) {
    const atraso = Math.abs(plazo.diasRestantes);
    return `Vencida hace ${atraso} ${atraso === 1 ? "día" : "días"}`;
  }
  if (plazo.diasRestantes === 0) return "Vence hoy";
  return `Quedan ${plazo.diasRestantes} ${plazo.diasRestantes === 1 ? "día" : "días"}`;
}

/**
 * Por qué la Cancelación de un trabajador se tramita como solicitud y no como
 * un borrado inmediato.
 *
 * Un botón que prometa "borra todos tus datos" sería mentira: la ley obliga a
 * conservar nómina, contrato, finiquito, asistencia y documentos tributarios
 * (ver `DERECHOS_CON_SOLICITUD` y `retencionDocumental.ts`). Este texto se
 * muestra al titular cuando pide Cancelación para que sepa, ANTES de pedirlo,
 * que su solicitud será evaluada y qué es previsible que se conserve — no
 * después, cuando ya esperaba otra cosa.
 */
export function explicarCancelacionTrabajador(): string {
  return (
    "Este derecho no borra tus datos de inmediato. Tu empleador debe evaluar qué se puede " +
    "eliminar y qué está obligado a conservar por ley: contratos (Art. 9), liquidaciones de " +
    "sueldo y cotizaciones (Art. 54), finiquitos (Art. 177), registro de asistencia (Art. 33 " +
    "del Código del Trabajo) y documentos tributarios (Art. 200 del Código Tributario). " +
    "Presenta la solicitud y tu empleador tiene 30 días corridos para responder qué elimina y " +
    "qué conserva, con su fundamento."
  );
}

// ─── Catálogo de datos tratados (base del RAT) ───────────────────────────────

export type CategoriaDato =
  | "identificacion"
  | "contacto"
  | "contractual"
  | "remuneracional"
  | "previsional"
  | "prevencion"
  | "asistencia"
  | "documental";

export interface DescriptorCategoria {
  categoria: CategoriaDato;
  titulo: string;
  /** Para qué se trata. Debe ser específica: "gestión" no es una finalidad. */
  finalidad: string;
  /** Cuál de las bases de licitud del Art. 12 habilita el tratamiento. */
  baseLegal: string;
  /** Norma que obliga o habilita a tratarlo. */
  fundamento: string;
  /**
   * Datos concretos que el sistema guarda en esta categoría.
   *
   * Campo agregado (oct-2026) para el RAT exportable: «remuneraciones» no es
   * una categoría de datos declarable ante la Agencia; «sueldo base, cargas
   * familiares y datos bancarios» sí. Se listan a partir de los campos que
   * existen en `Trabajador` (`src/types/rrhh.ts`), no de lo que sería deseable
   * guardar.
   */
  datos: string;
  /** Dato sensible bajo la ley: exige consentimiento reforzado y DPIA. */
  sensible: boolean;
  /** Plazo de conservación declarado. */
  conservacion: string;
}

/**
 * Qué datos del trabajador trata el sistema, y con qué justificación.
 *
 * El orden es el de la ficha, para que el trabajador reconozca lo que ve en su
 * portal. La columna que más importa no es "qué guardamos" sino "por qué
 * podemos guardarlo": ante la Agencia, un tratamiento sin base legal declarada
 * es una infracción aunque el dato sea correcto y esté bien protegido.
 */
export const CATALOGO_DATOS: Record<CategoriaDato, DescriptorCategoria> = {
  identificacion: {
    categoria: "identificacion",
    titulo: "Identificación",
    finalidad:
      "Individualizar al trabajador en el contrato de trabajo y en los documentos que exige la ley.",
    baseLegal: "Ejecución de contrato y cumplimiento de obligación legal",
    fundamento: "Art. 10 N°1 y N°2 del Código del Trabajo",
    datos:
      "Nombre y apellidos, RUT, nacionalidad, fecha de nacimiento, sexo y género, estado civil, profesión u oficio, y tipo y vencimiento de visa cuando el trabajador es extranjero.",
    sensible: false,
    conservacion:
      "Mientras dure la relación laboral y los plazos de prescripción posteriores.",
  },
  contacto: {
    categoria: "contacto",
    titulo: "Contacto",
    finalidad:
      "Comunicar al trabajador sus liquidaciones, documentos por firmar y avisos del empleador.",
    baseLegal: "Ejecución de contrato",
    fundamento: "Contrato de trabajo",
    datos:
      "Correo y teléfono de empresa y personales, dirección, comuna y ciudad, y contacto de emergencia (nombre, teléfono y parentesco).",
    sensible: false,
    conservacion: "Mientras dure la relación laboral.",
  },
  contractual: {
    categoria: "contractual",
    titulo: "Condiciones contractuales",
    finalidad:
      "Determinar jornada, cargo, obra de destino y vigencia del contrato.",
    baseLegal: "Ejecución de contrato y cumplimiento de obligación legal",
    fundamento: "Art. 9 y Art. 10 del Código del Trabajo",
    datos:
      "Tipo y fechas de contrato, cargo, obra de destino, jornada y su distribución semanal, turnos y anexos contractuales.",
    sensible: false,
    conservacion: "Cinco años desde el término de la relación laboral.",
  },
  remuneracional: {
    categoria: "remuneracional",
    titulo: "Remuneraciones",
    finalidad:
      "Calcular y pagar la remuneración, emitir liquidaciones y el Libro de Remuneraciones Electrónico.",
    baseLegal: "Cumplimiento de obligación legal",
    fundamento: "Art. 54 y Art. 62 del Código del Trabajo",
    datos:
      "Sueldo base, asignaciones y descuentos, cargas familiares (tramo y número), datos bancarios para el pago (banco, tipo y número de cuenta), anticipos y liquidaciones de sueldo.",
    sensible: false,
    conservacion:
      "Cinco años, por exigencia de conservación del libro de remuneraciones.",
  },
  previsional: {
    categoria: "previsional",
    titulo: "Previsión y salud",
    finalidad:
      "Declarar y pagar cotizaciones ante AFP, sistema de salud y mutualidad.",
    baseLegal: "Cumplimiento de obligación legal",
    fundamento: "Ley 17.322, D.L. 3.500 y Ley 16.744",
    datos:
      "AFP, sistema de salud (Fonasa o Isapre), plan y valor del plan de salud, mutualidad de seguridad y condición de discapacidad declarada cuando corresponde.",
    // El sistema de salud al que está afiliado el trabajador, y cualquier
    // condición de discapacidad declarada (Ley 21.015), son datos relativos a
    // la salud. La política aclara con razón que NO se guardan fichas ni
    // historiales médicos, pero eso no vuelve común lo que sí se guarda.
    sensible: true,
    conservacion: "Cinco años desde el pago de la cotización.",
  },
  prevencion: {
    categoria: "prevencion",
    titulo: "Prevención de riesgos",
    finalidad:
      "Acreditar la entrega de Elementos de Protección Personal, la Obligación de Informar (ODI) y la aptitud médica para el cargo.",
    baseLegal: "Cumplimiento de obligación legal",
    fundamento: "Ley 16.744 y D.S. 44 (ex D.S. 40)",
    datos:
      "Entrega de EPP y ODI, entrega del Reglamento Interno (RIOHS), exámenes médicos ocupacionales (tipo, fecha, resultado y documento) y alergias o enfermedades declaradas por el trabajador.",
    /**
     * ⚠ Corrección (oct-2026): estaba en `false`.
     *
     * `SeguridadTrabajador.examenMedico` guarda `resultado` y `urlDocumento`
     * del examen ocupacional, y la ficha del trabajador guarda
     * `alergiasEnfermedades`. Eso es dato relativo a la salud, que la ley
     * califica de sensible. Declararlo común en el RAT subdeclara el
     * tratamiento precisamente en la categoría que más protección exige —
     * el tipo de omisión que la Agencia sanciona.
     *
     * Que el examen sea obligatorio (D.S. 40) no lo vuelve no sensible:
     * cambia la base de licitud, no la naturaleza del dato.
     */
    sensible: true,
    conservacion:
      "Mientras dure la relación laboral y el plazo de fiscalización posterior.",
  },
  asistencia: {
    categoria: "asistencia",
    titulo: "Asistencia y jornada",
    finalidad:
      "Registrar la jornada efectiva, calcular horas extraordinarias y acreditar el cumplimiento ante la Dirección del Trabajo.",
    baseLegal: "Cumplimiento de obligación legal",
    fundamento: "Art. 33 del Código del Trabajo y Res. Ex. N°38 de la DT",
    datos:
      "Marcas de entrada, salida e intermedias, fecha y hora del marcaje, geolocalización y evidencia de identidad usada (PIN o sesión vinculada), y horas extraordinarias.",
    sensible: false,
    conservacion: "Cinco años desde el registro.",
  },
  documental: {
    categoria: "documental",
    titulo: "Documentos firmados",
    finalidad:
      "Conservar contratos, anexos, liquidaciones y finiquitos con su sello de integridad.",
    baseLegal: "Cumplimiento de obligación legal",
    fundamento: "Art. 9 y Art. 177 del Código del Trabajo",
    datos:
      "Contratos, anexos, ODI, EPP, liquidaciones y finiquitos firmados, con su sello de integridad (hash) y fecha de firma.",
    sensible: false,
    conservacion: "Cinco años desde el término de la relación laboral.",
  },
};

/** Categorías en el orden en que se muestran al titular. */
export const ORDEN_CATEGORIAS: CategoriaDato[] = [
  "identificacion",
  "contacto",
  "contractual",
  "remuneracional",
  "previsional",
  "prevencion",
  "asistencia",
  "documental",
];

/** Categorías que la ley trata como datos sensibles. */
export function categoriasSensibles(): CategoriaDato[] {
  return ORDEN_CATEGORIAS.filter((c) => CATALOGO_DATOS[c].sensible);
}
