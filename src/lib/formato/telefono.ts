/** Presenta teléfonos chilenos legibles sin agregar prefijos que no venían en el dato. */
export function formatTelefonoChile(
  valor: string | null | undefined,
  vacio = "Sin registro",
): string {
  const original = valor?.trim() ?? "";
  if (!original) return vacio;
  const digitos = original.replace(/\D/g, "");
  if (digitos.startsWith("56") && digitos.length === 11 && digitos[2] === "9") {
    return `+56 9 ${digitos.slice(3, 7)} ${digitos.slice(7)}`;
  }
  if (digitos.length === 9 && digitos[0] === "9") {
    return `9 ${digitos.slice(1, 5)} ${digitos.slice(5)}`;
  }
  return original;
}
