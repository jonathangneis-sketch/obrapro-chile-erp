/**
 * Registros de prevención con firma electrónica por QR.
 *
 * Una «sesión» es una actividad (charla, entrega de EPP, acuse…) que un grupo
 * firma con su teléfono, sin cuenta ni instalación. Vive en la colección raíz
 * `sesiones_firma`, que las reglas de Firestore cierran por defecto: solo el
 * servidor la lee y la escribe. Por eso un registro cerrado no se puede editar
 * ni borrar desde el navegador, ni siquiera con rol de administrador.
 */

export type TipoSesionFirma =
  | "charla"
  | "capacitacion"
  | "irl"
  | "entrega_epp"
  | "reglamento"
  | "acta_comite";

export const TIPOS_SESION: readonly TipoSesionFirma[] = [
  "charla",
  "capacitacion",
  "irl",
  "entrega_epp",
  "reglamento",
  "acta_comite",
];

export const ETIQUETA_TIPO_SESION: Record<TipoSesionFirma, string> = {
  charla: "Charla de seguridad",
  capacitacion: "Capacitación",
  irl: "Información de riesgos laborales",
  entrega_epp: "Entrega de EPP",
  reglamento: "Acuse de reglamento interno",
  acta_comite: "Acta de comité paritario",
};

/**
 * `cerrando` dura lo que tarda el PDF: ya no entran firmas y todavía no hay
 * documento. Si el servidor se corta ahí, el cierre se puede repetir.
 */
export type EstadoSesionFirma = "abierta" | "cerrando" | "cerrada" | "anulada";

export interface PersonaEsperada {
  /** `null` si es de un subcontrato o se escribió a mano. */
  trabajadorId: string | null;
  rut: string;
  nombre: string;
  empresa: string | null;
}

export interface ItemEpp {
  bodegaItemId: string;
  nombre: string;
  unidad: string;
  /** Cuánto recibe cada persona que firma. */
  cantidadPorPersona: number;
}

export interface DocumentoAdjunto {
  nombre: string;
  tamano: number;
  sha256: string;
  partes: number;
}

export interface TareaOrigen {
  id: string;
  nombre: string;
}

export interface SesionFirma {
  id: string;
  organizationId: string;
  proyectoId: string;
  proyectoNombre: string;
  tipo: TipoSesionFirma;
  titulo: string;
  contenido: string;
  relator: string;
  lugar: string;
  duracionMin: number;
  /** AAAA-MM-DD, día de la actividad en Chile. */
  fecha: string;
  tarea: TareaOrigen | null;
  documento: DocumentoAdjunto | null;
  epp: ItemEpp[];
  esperados: PersonaEsperada[];
  estado: EstadoSesionFirma;
  token: string;
  venceEn: string;
  creadoEn: string;
  creadoPor: string;
  creadoPorNombre: string;
  /** Cuántos registros hay de personas fuera de la lista. Tiene tope. */
  extras: number;
  /** Intento de cierre en curso: solo ese intento puede terminarlo o deshacerlo. */
  intento?: { id: string; en: string };
  cierre?: CierreSesion;
  /** Después de sellar: quedan copias o Bodega por completar. Fuera de la huella. */
  porCompletar?: boolean;
  anulacion?: { en: string; por: string; porNombre: string; motivo: string };
}

export interface CierreSesion {
  en: string;
  por: string;
  porNombre: string;
  motivoFaltantes: string | null;
  faltantes: PersonaEsperada[];
  /** Como se llamaba la empresa al cerrar: el PDF lo afirma. */
  empresa: { nombre: string; rut: string };
  consentimiento: string;
  totalFirmas: number;
  totalNegativas: number;
  /** Personas que dijeron no haber hecho la firma que está a su nombre. */
  totalDesconocidas: number;
  contenidoHash: string;
  pdf: { archivo: string; sha256: string; tamano: number; partes: number };
  bodega: EstadoBodega;
}

/** Descuento de EPP en Bodega: `no_aplica` si la sesión no entrega EPP. */
export type EstadoBodega =
  | { estado: "no_aplica" | "pendiente" | "descontado" }
  | { estado: "con_problemas"; detalle: string[] };

export type EstadoCopia = "pendiente" | "enviando" | "enviado" | "fallido" | "sin_correo";

/**
 * `desconoce`: al escanear, la persona encontró una firma a su nombre y declaró que
 * no es suya. No borra la firma: quedan las dos y se resuelve antes de cerrar.
 */
export type ClaseRegistro = "firma" | "negativa" | "desconoce";

/** Un registro se crea una vez y no se modifica (salvo `copia`). */
export interface RegistroFirma {
  id: string;
  clase: ClaseRegistro;
  rut: string;
  nombre: string;
  empresa: string | null;
  trabajadorId: string | null;
  fueraDeCuadrilla: boolean;
  /** Hora del servidor, nunca la del teléfono. */
  en: string;
  /** Trazo como texto JSON (Firestore no admite listas anidadas). Vacío en una negativa. */
  trazo: string;
  /** Versión del texto que aceptó. `null` en una negativa. */
  consentimiento: string | null;
  motivo: string | null;
  testigo: string | null;
  /** uid de quien anotó la negativa; `null` si la persona lo hizo en su teléfono. */
  registradaPor: string | null;
  ip: string | null;
  dispositivo: string | null;
  /** Correo que escribió la persona al firmar, si escribió uno. */
  correo: string | null;
  copia: { estado: EstadoCopia; en: string | null };
}
