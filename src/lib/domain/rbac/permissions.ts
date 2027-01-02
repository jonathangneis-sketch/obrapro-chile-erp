import { RolObrasPro } from "@/types/core";

/**
 * Lista en tiempo de ejecución de los roles válidos.
 *
 * `RolObrasPro` es solo un tipo: desaparece al compilar, así que un
 * `valor as RolObrasPro` no comprueba nada. Esto permite validar de verdad lo
 * que viene de Firestore antes de usarlo como rol.
 */
export const ROLES_VALIDOS: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "RRHH",
  "CONTADOR",
  "BODEGUERO",
  "ITO",
  "CLIENTE",
  "SUBCONTRATISTA",
];

export function esRolValido(valor: unknown): valor is RolObrasPro {
  return (
    typeof valor === "string" &&
    (ROLES_VALIDOS as readonly string[]).includes(valor)
  );
}

export const PERMISSIONS: Record<string, RolObrasPro[]> = {
  empresa: ["SUPER_ADMIN", "ADMIN"],
  crm: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"],
  legal: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "ITO"],
  proyectos: [
    "SUPER_ADMIN",
    "ADMIN",
    "GERENTE_PROYECTO",
    "JEFE_TERRENO",
    "PRESUPUESTADOR",
    "ITO",
  ],
  rrhh: ["SUPER_ADMIN", "ADMIN", "RRHH"],
  finanzas: ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"],
  abastecimiento: ["SUPER_ADMIN", "ADMIN", "BODEGUERO", "GERENTE_PROYECTO"],
  activos: ["SUPER_ADMIN", "ADMIN", "JEFE_TERRENO"],
  configuracion: ["SUPER_ADMIN", "ADMIN"],
  control_obra: [
    "SUPER_ADMIN",
    "ADMIN",
    "GERENTE_PROYECTO",
    "JEFE_TERRENO",
    "ITO",
  ],
  ia: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"],
  licitaciones: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"],
  reportes: [
    "SUPER_ADMIN",
    "ADMIN",
    "GERENTE_PROYECTO",
    "CONTADOR",
    "PRESUPUESTADOR",
  ],
};

/** Quién emite documentos al SII: lo exige `/api/integraciones/sii-dte` y lo usa la pantalla. */
export const ROLES_EMISION_DTE: readonly RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "CONTADOR"];

/**
 * Acciones que firestore.rules y storage.rules limitan por rol de aplicación.
 * La pantalla las usa para no ofrecer lo que la regla rechazaría.
 */
export const ROLES_BORRA_DOCUMENTOS: readonly string[] = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"];
export const ROLES_CERTIFICA_F30: readonly string[] = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "CONTADOR", "RRHH"];
export const ROLES_APRUEBA_PAGOS: readonly string[] = ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"];

/**
 * Módulos del panel abiertos a cualquier miembro autenticado: son de la cuenta
 * propia o de consulta general, no de un área de negocio.
 */
export const MODULOS_PUBLICOS: readonly string[] = [
  "perfil",
  "empresa",
  "catalogo",
  "billing",
];

/**
 * Carpetas de `src/app/dashboard/` cuyo nombre no coincide con una clave de
 * `PERMISSIONS`. Sin esta tabla, `canAccess("licitaciones-estudios")` devolvía
 * `false` para todos los roles —SUPER_ADMIN incluido— y el RouteGuard
 * expulsaba al inicio a cualquiera que entrara a Licitaciones y Estudios,
 * Reportes, APU o Presupuestos.
 */
/** Subpantallas de `/dashboard/empresa` reservadas al módulo `empresa`. */
export const SUBRUTAS_EMPRESA_RESTRINGIDAS: readonly string[] = [
  "auditoria",
  "directorio",
  "estrategia",
];

export const ALIAS_MODULO_RUTA: Readonly<Record<string, string>> = {
  "licitaciones-estudios": "licitaciones",
  licitacion: "licitaciones",
  apu: "proyectos",
  apus: "proyectos",
  presupuestos: "proyectos",
  construccion: "control_obra",
  sistema: "configuracion",
};

/**
 * Traduce una ruta del panel al módulo de permisos que la protege.
 *  - `null`      → no es una ruta de módulo (`/dashboard` a secas u otra raíz).
 *  - `"publico"` → módulo abierto a cualquier miembro autenticado.
 *  - otro texto  → clave de `PERMISSIONS`.
 */
export function moduloDeRuta(pathname: string): string | null {
  const partes = pathname.split("/").filter(Boolean);
  if (partes.length < 2 || partes[0] !== "dashboard") return null;
  const segmento = partes[1];
  // Dentro de «Empresa» (pública: perfil, sucursales, documentos) hay tres
  // pantallas de gobierno corporativo que leen colecciones solo para
  // SUPER_ADMIN/ADMIN. Antes eran públicas: cualquier rol entraba y veía la
  // pantalla vacía con errores de permisos (auditoría 26-nov-2026).
  if (segmento === "empresa" && SUBRUTAS_EMPRESA_RESTRINGIDAS.includes(partes[2] ?? "")) {
    return "empresa";
  }
  // «Seguridad de la cuenta» muestra solo los accesos propios (la API
  // `/api/auth/accesos` filtra por el uid del token) y la llegan a abrir todos
  // desde el aviso de inicio de sesión. Solo esa pantalla, no el resto de
  // Configuración ni rutas más profundas.
  if (segmento === "configuracion" && partes[2] === "seguridad" && partes.length === 3) {
    return "publico";
  }
  if (MODULOS_PUBLICOS.includes(segmento)) return "publico";
  return ALIAS_MODULO_RUTA[segmento] ?? segmento;
}

/**
 * ¿Puede este rol abrir la ruta? Sirve para ocultar enlaces y botones que, de
 * tocarse, solo terminarían en el RouteGuard expulsando al usuario al inicio.
 * Misma regla que el RouteGuard: módulo público o sin módulo → siempre.
 */
export function rutaPermitida(href: string, canAccess: (modulo: string) => boolean): boolean {
  const ruta = href.split(/[?#]/)[0];
  const modulo = moduloDeRuta(ruta);
  return modulo === null || modulo === "publico" || canAccess(modulo);
}
