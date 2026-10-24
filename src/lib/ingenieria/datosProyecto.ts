/**
 * Datos comunes de un proyecto de ingeniería, ingresados una sola vez.
 *
 * Los usan todas las especialidades (eléctrico, gas, sanitario, térmico,
 * estructural). Se parten de la ficha de la obra y lo que falte se completa en
 * el paso «Datos». Cada especialidad agrega solo lo suyo en su propio estado.
 */

import { esRutValido } from "@/lib/rut";
import { normalizarClaseLicencia, type ClaseLicencia } from "./licenciaSEC";
import type { Pendiente } from "./flujo/flujo";

export interface ProfesionalProyecto {
  nombre: string;
  rut: string;
  /** Título o especialidad, p. ej. «Instalador eléctrico» o «Ingeniero civil». */
  titulo: string;
  /** Clase de licencia SEC cuando aplica (eléctrico, gas). */
  licenciaClase: ClaseLicencia | null;
  /** N° de licencia o de registro profesional. */
  registro: string;
}

export interface DatosProyectoIng {
  propietario: string;
  direccion: string;
  comuna: string;
  region: string;
  /** Rol de avalúo del predio. */
  rol: string;
  /** Destino de la edificación, p. ej. «vivienda». */
  destino: string;
  superficieM2: number | null;
  pisos: number | null;
  profesionales: ProfesionalProyecto[];
}

export const PROFESIONAL_VACIO: ProfesionalProyecto = {
  nombre: "",
  rut: "",
  titulo: "",
  licenciaClase: null,
  registro: "",
};

export const DATOS_PROYECTO_VACIOS: DatosProyectoIng = {
  propietario: "",
  direccion: "",
  comuna: "",
  region: "",
  rol: "",
  destino: "",
  superficieM2: null,
  pisos: null,
  profesionales: [],
};

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const numeroPositivo = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;

function normalizarProfesional(raw: unknown): ProfesionalProyecto {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    nombre: texto(r.nombre),
    rut: texto(r.rut),
    titulo: texto(r.titulo),
    licenciaClase:
      r.licenciaClase == null ? null : normalizarClaseLicencia(r.licenciaClase),
    registro: texto(r.registro),
  };
}

/** Valida lo leído de almacenamiento; un campo corrupto queda vacío, nunca inventado. */
export function normalizarDatosProyecto(raw: unknown): DatosProyectoIng {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    propietario: texto(r.propietario),
    direccion: texto(r.direccion),
    comuna: texto(r.comuna),
    region: texto(r.region),
    rol: texto(r.rol),
    destino: texto(r.destino),
    superficieM2: numeroPositivo(r.superficieM2),
    pisos: numeroPositivo(r.pisos),
    profesionales: Array.isArray(r.profesionales)
      ? r.profesionales.map(normalizarProfesional)
      : [],
  };
}

/** Ficha de la obra tal como la entrega el contexto de proyecto. */
export interface FichaObra {
  mandante?: string;
  cliente?: string;
  direccion?: string;
  comuna?: string;
  region?: string;
  tipo?: string;
  metadatos?: { superficieM2?: number };
}

/**
 * Parte de la ficha de la obra y respeta lo que el usuario ya escribió:
 * un campo con texto en `guardado` nunca se pisa con la ficha.
 */
export function datosDesdeFicha(
  ficha: FichaObra | null | undefined,
  guardado: unknown,
): DatosProyectoIng {
  const propios = normalizarDatosProyecto(guardado);
  if (!ficha) return propios;
  return {
    ...propios,
    propietario:
      propios.propietario || texto(ficha.mandante) || texto(ficha.cliente),
    direccion: propios.direccion || texto(ficha.direccion),
    comuna: propios.comuna || texto(ficha.comuna),
    region: propios.region || texto(ficha.region),
    destino: propios.destino || texto(ficha.tipo),
    superficieM2:
      propios.superficieM2 ?? numeroPositivo(ficha.metadatos?.superficieM2),
  };
}

export type CampoDato =
  | "propietario"
  | "direccion"
  | "comuna"
  | "destino"
  | "superficieM2"
  | "profesional";

const ETIQUETA_CAMPO: Record<CampoDato, string> = {
  propietario: "el propietario o mandante",
  direccion: "la dirección",
  comuna: "la comuna",
  destino: "el destino de la edificación",
  superficieM2: "la superficie",
  profesional: "el profesional responsable (nombre y RUT)",
};

/**
 * Pendientes de los datos comunes. `requeridos` lo decide cada especialidad:
 * una memoria con datos faltantes no se genera (nunca «N/A» ni «DEMO»).
 */
export function pendientesDatosProyecto(
  datos: DatosProyectoIng,
  requeridos: readonly CampoDato[],
  pasoId = "datos",
): Pendiente[] {
  const pendientes: Pendiente[] = [];
  for (const campo of requeridos) {
    if (campo === "profesional") {
      const p = datos.profesionales[0];
      if (!p || !p.nombre) {
        pendientes.push({
          texto: `Falta ${ETIQUETA_CAMPO.profesional}`,
          pasoId,
          tipo: "falta",
        });
      } else if (!p.rut) {
        pendientes.push({
          texto: "Falta el RUT del profesional",
          pasoId,
          tipo: "falta",
        });
      } else if (!esRutValido(p.rut)) {
        pendientes.push({
          texto: "El RUT del profesional no es válido",
          pasoId,
          tipo: "problema",
        });
      }
      continue;
    }
    const valor = datos[campo];
    const vacio = valor === null || valor === "" || valor === undefined;
    if (vacio)
      pendientes.push({
        texto: `Falta ${ETIQUETA_CAMPO[campo]}`,
        pasoId,
        tipo: "falta",
      });
  }
  return pendientes;
}

/**
 * Campos de la memoria eléctrica que salen de los datos comunes. Lo que no hay
 * queda vacío y el generador lo escribe como «Sin registro»; nunca «DEMO» ni «N/A».
 */
export function payloadMemoriaElectrica(datos: DatosProyectoIng) {
  const prof = datos.profesionales[0];
  return {
    clientName: datos.propietario,
    emplazamiento: {
      calle: datos.direccion,
      comuna: datos.comuna,
      region: datos.region,
    },
    propietario: {
      nombre: datos.propietario,
      rut: "",
      telefono: "",
      email: "",
      tipo: "",
    },
    profesional: prof
      ? {
          nombre: prof.nombre,
          rut: prof.rut,
          titulo: prof.titulo,
          reg: prof.registro,
        }
      : undefined,
  };
}
