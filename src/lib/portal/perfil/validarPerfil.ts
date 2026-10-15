/**
 * Validación de lo que el trabajador puede cambiar de su propia ficha desde el
 * portal. Función pura: la usan la ruta (`PATCH /api/portal/perfil`) y la
 * pantalla, para que el mensaje sea el mismo en los dos lados.
 *
 * Solo datos de contacto y de salud declarados. Contrato, previsión y banco los
 * cambia Recursos Humanos: aunque lleguen en el cuerpo, se ignoran.
 */

export interface ContactoEmergenciaEntrada {
  nombre: string;
  parentesco: string;
  telefono: string;
}

export interface CambiosPerfil {
  emailPersonal?: string;
  telefonoPersonal?: string;
  direccion?: string;
  comuna?: string;
  ciudad?: string;
  alergiasEnfermedades?: string;
  contactoEmergencia?: ContactoEmergenciaEntrada;
}

export type ResultadoValidacion = { ok: true; cambios: CambiosPerfil } | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// +56 9 1234 5678, 9 1234 5678, (2) 2345 6789, 912345678…
const TELEFONO = /^\+?[\d\s()-]{6,20}$/;

const LIMITES = {
  emailPersonal: 120,
  direccion: 150,
  comuna: 80,
  ciudad: 80,
  alergiasEnfermedades: 500,
  nombre: 100,
  parentesco: 50,
} as const;

function texto(valor: unknown, campo: string): { ok: true; valor: string } | { ok: false; error: string } {
  if (typeof valor !== "string") return { ok: false, error: `El dato «${campo}» no es válido.` };
  return { ok: true, valor: valor.trim() };
}

function telefonoValido(valor: string): boolean {
  return valor === "" || TELEFONO.test(valor);
}

export function validarCambiosPerfil(entrada: unknown): ResultadoValidacion {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
    return { ok: false, error: "No hay campos válidos para actualizar." };
  }
  const e = entrada as Record<string, unknown>;
  const cambios: CambiosPerfil = {};

  const simples: { campo: keyof Omit<CambiosPerfil, "contactoEmergencia" | "telefonoPersonal">; etiqueta: string; max: number }[] = [
    { campo: "emailPersonal", etiqueta: "correo personal", max: LIMITES.emailPersonal },
    { campo: "direccion", etiqueta: "dirección", max: LIMITES.direccion },
    { campo: "comuna", etiqueta: "comuna", max: LIMITES.comuna },
    { campo: "ciudad", etiqueta: "ciudad", max: LIMITES.ciudad },
    { campo: "alergiasEnfermedades", etiqueta: "enfermedades o alergias", max: LIMITES.alergiasEnfermedades },
  ];

  for (const { campo, etiqueta, max } of simples) {
    if (e[campo] === undefined) continue;
    const r = texto(e[campo], etiqueta);
    if (!r.ok) return r;
    if (r.valor.length > max) return { ok: false, error: `El dato «${etiqueta}» es demasiado largo (máximo ${max} caracteres).` };
    if (campo === "emailPersonal" && r.valor !== "" && !EMAIL.test(r.valor)) {
      return { ok: false, error: "El correo personal no parece válido. Revisa que tenga @ y un dominio." };
    }
    cambios[campo] = r.valor;
  }

  if (e.telefonoPersonal !== undefined) {
    const r = texto(e.telefonoPersonal, "teléfono personal");
    if (!r.ok) return r;
    if (!telefonoValido(r.valor)) return { ok: false, error: "El teléfono personal no parece válido. Escríbelo con números, por ejemplo +56 9 1234 5678." };
    cambios.telefonoPersonal = r.valor;
  }

  if (e.contactoEmergencia !== undefined) {
    const c = e.contactoEmergencia;
    if (!c || typeof c !== "object" || Array.isArray(c)) return { ok: false, error: "El contacto de emergencia no es válido." };
    const o = c as Record<string, unknown>;
    const nombre = texto(o.nombre ?? "", "nombre del contacto de emergencia");
    const parentesco = texto(o.parentesco ?? "", "parentesco del contacto de emergencia");
    const telefono = texto(o.telefono ?? "", "teléfono del contacto de emergencia");
    if (!nombre.ok) return nombre;
    if (!parentesco.ok) return parentesco;
    if (!telefono.ok) return telefono;
    if (nombre.valor.length > LIMITES.nombre) return { ok: false, error: "El nombre del contacto de emergencia es demasiado largo." };
    if (parentesco.valor.length > LIMITES.parentesco) return { ok: false, error: "El parentesco del contacto de emergencia es demasiado largo." };
    if (!telefonoValido(telefono.valor)) return { ok: false, error: "El teléfono del contacto de emergencia no parece válido." };
    cambios.contactoEmergencia = { nombre: nombre.valor, parentesco: parentesco.valor, telefono: telefono.valor };
  }

  if (Object.keys(cambios).length === 0) return { ok: false, error: "No hay campos válidos para actualizar." };
  return { ok: true, cambios };
}
