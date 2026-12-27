import { esRutValido, formatearRut } from "@/lib/rut";

/**
 * Qué hacer con el RUT que la persona escribe en "Mi perfil".
 *
 * Cerrar un parte diario y firmar una anotación del libro de obra exigen el RUT
 * de quien firma (`usuarios/{uid}.rut`), y ninguna pantalla lo pedía: el jefe de
 * obra recibía "Completa tu perfil: falta RUT" sin dónde completarlo.
 *
 * - Vacío: no se escribe nada. Nunca se borra un RUT ya guardado por accidente.
 * - Válido: se guarda con formato 12.345.678-5.
 * - Inválido: se rechaza con un mensaje, sin "corregir" el dígito verificador.
 */
export type RutParaPerfil =
  | { ok: true; rut: string | undefined }
  | { ok: false; error: string };

export function rutParaPerfil(entrada: unknown): RutParaPerfil {
  const texto = typeof entrada === "string" ? entrada.trim() : "";
  if (texto === "") return { ok: true, rut: undefined };
  if (!esRutValido(texto)) {
    return { ok: false, error: "El RUT no es válido. Revisa el número y el dígito verificador." };
  }
  return { ok: true, rut: formatearRut(texto) };
}
