/**
 * Organismos administradores del seguro de la Ley 16.744 (accidentes del
 * trabajo y enfermedades profesionales), tal como los ve el trabajador en el
 * portal.
 *
 * Las claves son las mismas que guarda la empresa en
 * `organizaciones/{id}.organismoLey16744` (ver `ORGANISMOS_LEY_16744` en
 * `@/lib/domain/hr/parametrosLiquidacion`; el test de este módulo comprueba que
 * no se desincronicen).
 *
 * ── Datos de contacto: solo lo verificado ───────────────────────────────────
 * Cada teléfono de abajo se leyó en el sitio oficial del organismo el
 * 15-oct-2026 y lleva su URL de origen. Si un dato no se pudo verificar, NO se
 * pone: la pantalla enlaza al sitio oficial en vez de adivinar un número. Estos
 * números son de emergencia: uno equivocado es peor que ninguno. Antes de
 * cambiar o agregar uno, vuelve a abrir la fuente.
 */

export type ClaveOrganismo = "achs" | "museg" | "ist" | "isl";

export interface TelefonoOrganismo {
  /** Para qué sirve este número. */
  etiqueta: string;
  /** Como se lee en pantalla. */
  numero: string;
  /** Solo dígitos, para `tel:`. */
  marcar: string;
}

export interface OrganismoInfo {
  clave: ClaveOrganismo;
  nombre: string;
  sigla: string;
  /** Página oficial «qué hacer en caso de accidente». */
  urlQueHacer: string;
  telefonos: TelefonoOrganismo[];
  /** Nota corta de cómo se atiende en este organismo. */
  atencion: string;
}

/** SAMU: ambulancia pública. Fuente: https://www.isl.gob.cl/preguntas-frecuentes/a-quien-se-puede-solicitar-una-ambulancia-en-caso-de-un-accidente-del-trabajo-y-de-trayecto/ */
export const SAMU = { numero: "131", marcar: "131" } as const;

export const ORGANISMOS: Record<ClaveOrganismo, OrganismoInfo> = {
  achs: {
    clave: "achs",
    nombre: "Asociación Chilena de Seguridad",
    sigla: "ACHS",
    urlQueHacer: "https://www.achs.cl/trabajadores/en-caso-de-accidente/en-el-trabajo",
    telefonos: [
      // Fuente: https://www.achs.cl/trabajadores/en-caso-de-accidente/en-el-trabajo
      // («URGENCIA AMBULANCIA 1404 o al 800 800 1404 desde cualquier punto del país»).
      { etiqueta: "Urgencia y ambulancia", numero: "800 800 1404", marcar: "8008001404" },
      { etiqueta: "Urgencia y ambulancia (número corto)", numero: "1404", marcar: "1404" },
    ],
    atencion: "Ve al centro de atención ACHS más cercano. Lleva tu cédula de identidad y, si ya la tienes, la DIAT firmada por tu empresa.",
  },
  museg: {
    clave: "museg",
    nombre: "Mutual de Seguridad CChC",
    sigla: "Mutual de Seguridad",
    urlQueHacer: "https://www.mutual.cl/portal/publico/trabajador/home/",
    telefonos: [
      // Fuente: https://ww2.mutual.cl/serviciospymeyemprendedores/casodeaccidente.aspx
      // («llamar al número 1407 desde cualquier lugar del país o al 02-27794778 en la región Metropolitana»).
      // Es una página antigua del sitio oficial; las nuevas de mutual.cl bloquean la lectura automática.
      { etiqueta: "Urgencia y traslado (todo el país)", numero: "1407", marcar: "1407" },
      { etiqueta: "Urgencia y traslado (Región Metropolitana)", numero: "02 2779 4778", marcar: "0227794778" },
    ],
    atencion: "Ve al centro de la Mutual más cercano. Si tu empresa aún no envió la DIAT, igual puedes presentarte solo con tu cédula de identidad.",
  },
  ist: {
    clave: "ist",
    nombre: "Instituto de Seguridad del Trabajo",
    sigla: "IST",
    urlQueHacer: "https://ist.cl/que-hacer-en-caso-de-accidente/",
    telefonos: [
      // Fuente: https://ist.cl/que-hacer-en-caso-de-accidente/ («Urgencias médicas: 800 204 000»).
      { etiqueta: "Urgencias médicas", numero: "800 204 000", marcar: "800204000" },
    ],
    atencion: "Tu empresa debe darte los primeros auxilios y llevarte al servicio de urgencia del IST. Si el accidente es grave, te pueden llevar a otro centro de salud para la primera atención.",
  },
  isl: {
    clave: "isl",
    nombre: "Instituto de Seguridad Laboral",
    sigla: "ISL",
    urlQueHacer: "https://www.isl.gob.cl/accidente-de-trabajo-o-trayecto/",
    telefonos: [
      // Fuente: https://www.isl.gob.cl/accidente-de-trabajo-o-trayecto/ (teléfono de atención del ISL: 600 586 90 90).
      // OJO: es orientación, no ambulancia. El ISL no tiene ambulancias:
      // https://www.isl.gob.cl/preguntas-frecuentes/a-quien-se-puede-solicitar-una-ambulancia-en-caso-de-un-accidente-del-trabajo-y-de-trayecto/
      { etiqueta: "Orientación del ISL (no es ambulancia)", numero: "600 586 90 90", marcar: "6005869090" },
    ],
    atencion: "Pide atención en cualquier centro de salud en convenio con el ISL, público o privado. El ISL no tiene ambulancias: si es grave, llama al SAMU (131).",
  },
};

export const LISTA_ORGANISMOS: OrganismoInfo[] = [ORGANISMOS.achs, ORGANISMOS.museg, ORGANISMOS.ist, ORGANISMOS.isl];

/** Normaliza lo que guarda la empresa o la ficha («ACHS», «museg»…) a una clave conocida, o `null`. */
export function claveOrganismo(valor: unknown): ClaveOrganismo | null {
  if (typeof valor !== "string") return null;
  const v = valor.trim().toLowerCase();
  // `hasOwn` y no `in`: `"constructor" in ORGANISMOS` es true por herencia.
  return Object.prototype.hasOwnProperty.call(ORGANISMOS, v) ? (v as ClaveOrganismo) : null;
}

export interface OrganismoDeLaEmpresa {
  clave: ClaveOrganismo;
  /** `empresa`: lo informó la empresa. `ficha`: solo está en la ficha del trabajador (puede ser un valor por defecto). */
  origen: "empresa" | "ficha";
}

/** El organismo de la empresa manda; la ficha del trabajador solo sirve de pista. */
export function organismoDeLaEmpresa(valorEmpresa: unknown, valorFicha: unknown): OrganismoDeLaEmpresa | null {
  const deEmpresa = claveOrganismo(valorEmpresa);
  if (deEmpresa) return { clave: deEmpresa, origen: "empresa" };
  const deFicha = claveOrganismo(valorFicha);
  return deFicha ? { clave: deFicha, origen: "ficha" } : null;
}
