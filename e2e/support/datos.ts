/**
 * Datos de prueba. Todo lo que crean los flujos lleva el prefijo `E2E-` para
 * poder identificarlo (y borrarlo a mano) en el entorno de pruebas.
 */
export const PREFIJO = 'E2E-';

function sufijoUnico(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();
}

/** Ej.: `E2E-Proyecto-LZ3K9A2F` */
export function nombreE2E(tipo: string): string {
  return `${PREFIJO}${tipo}-${sufijoUnico()}`;
}

/** Dígito verificador de un RUT chileno (módulo 11). */
export function digitoVerificador(cuerpo: number | string): string {
  const digitos = String(cuerpo).split('').reverse();
  let suma = 0;
  let multiplo = 2;
  for (const d of digitos) {
    suma += Number(d) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const dv = 11 - (suma % 11);
  return dv === 11 ? '0' : dv === 10 ? 'K' : String(dv);
}

/** Da formato `12.345.678-5` a un cuerpo + DV. */
export function formatearRut(cuerpo: number | string): string {
  const c = String(cuerpo).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${c}-${digitoVerificador(cuerpo)}`;
}

/**
 * RUT con dígito verificador válido y aleatorio. Se genera en el rango
 * 90.000.000–99.999.999 (rango de personas jurídicas) para no chocar con el
 * RUT de ninguna persona real cargada en el entorno.
 */
export function rutDePrueba(): string {
  const cuerpo = 90_000_000 + Math.floor(Math.random() * 9_999_999);
  return formatearRut(cuerpo);
}
