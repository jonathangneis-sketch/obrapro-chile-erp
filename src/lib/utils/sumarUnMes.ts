/**
 * Suma un mes calendario sin desbordar: 31-ene + 1 mes = 28/29-feb. Con
 * `setMonth` daba 3-mar, y la suscripción vencía unos días más tarde de lo
 * cobrado. Trabaja en UTC para no depender de la zona del servidor.
 */
export function sumarUnMes(desde: Date): Date {
  const r = new Date(desde);
  const dia = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + 1);
  const ultimo = new Date(
    Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0),
  ).getUTCDate();
  r.setUTCDate(Math.min(dia, ultimo));
  return r;
}
