/**
 * Validación de RUT chileno — algoritmo módulo 11.
 * Verifica el dígito verificador real, no solo el formato.
 */
export function validarRUT(rutSucio: string): boolean {
  const rut = rutSucio.replace(/[^0-9kK]/g, "").toUpperCase();
  if (rut.length < 2) return false;

  const cuerpo = rut.slice(0, -1);
  const dv = rut.slice(-1);
  if (!/^\d+$/.test(cuerpo)) return false;

  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const resto = 11 - (suma % 11);
  const dvEsperado = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
  return dv === dvEsperado;
}
