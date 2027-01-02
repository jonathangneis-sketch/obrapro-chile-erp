/**
 * Propuesta ENVIADA que sigue en negociación: su validez no venció. La lista de
 * Propuestas ya muestra como «Vencida» la enviada con `fechaValidez` pasada;
 * el centro del CRM debe contar lo mismo en «Pipeline activo».
 */
export function esEnviadaVigente(
  p: { estado?: string; fechaValidez?: string | null },
  hoyISO: string,
): boolean {
  if (p.estado !== "ENVIADA") return false;
  return !(p.fechaValidez && p.fechaValidez < hoyISO);
}
