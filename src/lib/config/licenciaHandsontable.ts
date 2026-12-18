/**
 * Clave de licencia de Handsontable (la planilla de cubicación).
 *
 * Sin clave comercial la grilla funciona solo con la licencia "no comercial /
 * evaluación" de Handsontable, que NO autoriza cobrar a clientes. Al comprar la
 * licencia comercial se carga la clave en Vercel como
 * `NEXT_PUBLIC_HANDSONTABLE_LICENSE_KEY` (la clave viaja al navegador por
 * diseño del proveedor; no es un secreto) y se vuelve a desplegar.
 */
export const CLAVE_NO_COMERCIAL = "non-commercial-and-evaluation";

export function claveLicenciaHandsontable(
  // La referencia literal permite que Next la reemplace al compilar.
  configurada: string | undefined = process.env.NEXT_PUBLIC_HANDSONTABLE_LICENSE_KEY,
): string {
  const limpia = (configurada ?? "").trim();
  return limpia === "" ? CLAVE_NO_COMERCIAL : limpia;
}

/** ¿La grilla corre con licencia comercial cargada? */
export function hayLicenciaComercialHandsontable(
  configurada: string | undefined = process.env.NEXT_PUBLIC_HANDSONTABLE_LICENSE_KEY,
): boolean {
  return claveLicenciaHandsontable(configurada) !== CLAVE_NO_COMERCIAL;
}
