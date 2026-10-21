/**
 * Registro de accesos al Portal del Trabajador (Parte B, punto 7).
 *
 * Trazabilidad para Ley 21.719: quién entró, cuándo y con qué resultado. Se
 * guarda ENMASCARADO a propósito: el RUT sale parcial y la IP truncada, porque
 * el registro lo ve RR.HH. y no necesita el dato completo para saber "alguien
 * intentó entrar a la cuenta de Fulano a las 3 am".
 */

export type ResultadoAccesoPortal = "ok" | "fallo" | "bloqueado";

export interface AccesoPortal {
  organizationId: string;
  trabajadorId: string;
  rutMascarado: string;
  ip: string | null;
  userAgent: string | null;
  resultado: ResultadoAccesoPortal;
  en: string;
}

const MAX_UA = 160;

/** `12.345.678-5` → `12.***.678-5`. Con formato desconocido, solo deja el DV. */
export function enmascararRut(rutCanonico: string): string {
  const m = /^(\d{7,8})-([\dK])$/.exec(rutCanonico.toUpperCase());
  if (!m) return `***-${rutCanonico.slice(-1)}`;
  const cuerpo = m[1];
  // 7 dígitos → 9.876.543 (1 + 3 + 3); 8 dígitos → 12.345.678 (2 + 3 + 3).
  const inicio = cuerpo.slice(0, cuerpo.length - 6);
  return `${inicio}.***.${cuerpo.slice(-3)}-${m[2]}`;
}

/** IPv4 → `a.b.c.0`; IPv6 → primeros 3 bloques. Sin IP → null. */
export function truncarIp(ip: string | null | undefined): string | null {
  const v = (ip ?? "").trim();
  if (!v) return null;
  if (v.includes(".") && !v.includes(":")) {
    const p = v.split(".");
    if (p.length === 4) return `${p[0]}.${p[1]}.${p[2]}.0`;
    return null;
  }
  if (v.includes(":")) return `${v.split(":").slice(0, 3).join(":")}::`;
  return null;
}

export function recortarUserAgent(ua: string | null | undefined): string | null {
  const v = (ua ?? "").trim();
  return v ? v.slice(0, MAX_UA) : null;
}

export function construirAccesoPortal(entrada: {
  organizationId: string;
  trabajadorId: string;
  rutCanonico: string;
  ip?: string | null;
  userAgent?: string | null;
  resultado: ResultadoAccesoPortal;
  ahora?: Date;
}): AccesoPortal {
  return {
    organizationId: entrada.organizationId,
    trabajadorId: entrada.trabajadorId,
    rutMascarado: enmascararRut(entrada.rutCanonico),
    ip: truncarIp(entrada.ip),
    userAgent: recortarUserAgent(entrada.userAgent),
    resultado: entrada.resultado,
    en: (entrada.ahora ?? new Date()).toISOString(),
  };
}
