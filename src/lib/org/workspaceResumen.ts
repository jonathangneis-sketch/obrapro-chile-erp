/**
 * Normalización de organizaciones para el selector de espacios de trabajo.
 *
 * Vive fuera de la ruta de API porque una ruta (route.ts) solo puede exportar
 * handlers y configuración de ruta; Next 16 rechaza en el build cualquier otro
 * export (TS2344). La ruta y sus pruebas importan desde aquí.
 */

export interface WorkspaceResumen {
  id: string;
  nombre: string;
  tipo: "personal" | "empresa";
  rut?: string;
  rol: string;
}

/** Normaliza un documento de `organizaciones` a lo que muestra el selector. */
export function aWorkspaceResumen(
  id: string,
  data: Record<string, unknown>,
  uid: string,
): WorkspaceResumen {
  const tipoCrudo = (data.tipo ?? data.tipoCuenta) as string | undefined;
  const members = (data.members ?? {}) as Record<string, string>;
  const nombre =
    (typeof data.nombre === "string" && data.nombre.trim()) ||
    (typeof data.razonSocial === "string" && data.razonSocial.trim()) ||
    "Organización sin nombre";
  return {
    id,
    nombre,
    tipo: tipoCrudo === "empresa" ? "empresa" : "personal",
    ...(typeof data.rut === "string" && data.rut ? { rut: data.rut } : {}),
    rol: members[uid] ?? "lector",
  };
}
