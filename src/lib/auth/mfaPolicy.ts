/**
 * Política de segundo factor (TOTP) del PANEL DE EMPRESAS.
 *
 * Módulo PURO (sin Firebase, sin reloj propio): recibe la fecha "ahora" como
 * parámetro para que sea determinista y testeable.
 *
 * ── Qué decide y qué NO ──────────────────────────────────────────────────────
 * Decide QUIÉN debería tener MFA y CUÁNTOS días de gracia le quedan. NO habla
 * con Firebase Auth: el enrolamiento real (QR, secreto, códigos) y el paso del
 * código en el login los hace el SDK del cliente con `TotpMultiFactorGenerator`,
 * y están detrás de `NEXT_PUBLIC_MFA_TOTP=1` porque **requieren activar
 * Identity Platform y TOTP en la consola de Google Cloud** (ver "Acciones del
 * usuario" del informe). Sin esa activación, Firebase responde
 * `auth/operation-not-allowed` y la pantalla no debe depender de eso para
 * compilar ni para funcionar.
 *
 * ── Por qué roles con poder y no todos ───────────────────────────────────────
 * `SUPER_ADMIN`, `ADMIN` y `RRHH` pueden ver y emitir remuneraciones, cambiar
 * roles y sacar gente de la organización. Son las cuentas que, robadas, hacen
 * más daño; el resto del personal (`CONTADOR`, `ITO`, `BODEGUERO`…) tiene un
 * alcance acotado y obligarlo al segundo factor solo consigue que dejen la
 * cuenta sin usar.
 */

/**
 * Roles que exigen segundo factor. Son los mismos tres que abren nómina y
 * administración de la organización (`PERMISSIONS.empresa` / `.rrhh`).
 */
export const ROLES_QUE_EXIGEN_MFA: readonly string[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
];

/** Días de gracia desde el primer aviso antes de bloquear esos módulos. */
export const DIAS_GRACIA_MFA = 7;

/** ¿El rol exige segundo factor? */
export function rolExigeMfa(rolAplicacion: string | null | undefined): boolean {
  return (
    typeof rolAplicacion === "string" &&
    ROLES_QUE_EXIGEN_MFA.includes(rolAplicacion)
  );
}

export interface EstadoMfa {
  /** El rol exige MFA pero la cuenta no lo tiene enrolado. */
  debeEnrolar: boolean;
  /** Días de gracia restantes (0 = se agotó). Solo tiene sentido si debeEnrolar. */
  diasRestantes: number;
  /** Se agotó la gracia: hay que bloquear los módulos sensibles. */
  bloqueado: boolean;
}

interface EntradaEstadoMfa {
  rolAplicacion: string | null | undefined;
  /** ¿La cuenta ya tiene un segundo factor TOTP enrolado? */
  tieneMfa: boolean;
  /**
   * Desde cuándo se le viene avisando, en ISO. `null`/`undefined` = todavía no
   * se le registró el primer aviso; en ese caso se le conceden los días completos.
   */
  primerAvisoEn?: string | null;
  /** Momento actual (ISO o Date) para el cálculo. Inyectado para poder testear. */
  ahora: string | Date;
}

function aMs(valor: string | Date | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  const ms = valor instanceof Date ? valor.getTime() : Date.parse(valor);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Calcula el estado de MFA de una cuenta. Es el corazón testeable de la Parte C
 * punto 4: "rol exige MFA / días de gracia" sin tocar Firebase.
 */
export function estadoMfa(entrada: EntradaEstadoMfa): EstadoMfa {
  // Si no exige, o ya lo tiene, no hay nada que exigir.
  if (!rolExigeMfa(entrada.rolAplicacion) || entrada.tieneMfa) {
    return { debeEnrolar: false, diasRestantes: 0, bloqueado: false };
  }

  const ahoraMs = aMs(entrada.ahora);
  const avisoMs = aMs(entrada.primerAvisoEn);

  // Sin fecha de aviso (o sin "ahora"): se le conceden los días completos.
  // Es la decisión segura: no se bloquea a alguien por un dato que falta.
  if (ahoraMs === null || avisoMs === null) {
    return {
      debeEnrolar: true,
      diasRestantes: DIAS_GRACIA_MFA,
      bloqueado: false,
    };
  }

  const msTranscurridos = ahoraMs - avisoMs;
  const diasTranscurridos = msTranscurridos / (24 * 60 * 60 * 1000);

  // Aún dentro de la gracia: los días restantes se cuentan hacia arriba
  // (si lleva 2,5 días, le quedan 5).
  if (diasTranscurridos < DIAS_GRACIA_MFA) {
    return {
      debeEnrolar: true,
      diasRestantes: Math.max(
        0,
        Math.ceil(DIAS_GRACIA_MFA - diasTranscurridos),
      ),
      bloqueado: false,
    };
  }

  return { debeEnrolar: true, diasRestantes: 0, bloqueado: true };
}

/** Fecha (ISO) del primer aviso si aún no se registró; si ya existe, la conserva. */
export function primerAvisoMfa(
  existente: string | null | undefined,
  ahora: string | Date,
): string {
  if (existente) return existente;
  return ahora instanceof Date
    ? ahora.toISOString()
    : new Date(ahora).toISOString();
}

/**
 * ¿Está ACTIVADO el segundo factor en este despliegue?
 *
 * Se lee `NEXT_PUBLIC_MFA_TOTP` (misma convención que el resto de los flags
 * públicos del proyecto). Todo el flujo de TOTP queda detrás de este interruptor
 * para que el build no dependa de haber activado Identity Platform en la consola.
 */
export function mfaTotpHabilitado(): boolean {
  return process.env.NEXT_PUBLIC_MFA_TOTP === "1";
}
