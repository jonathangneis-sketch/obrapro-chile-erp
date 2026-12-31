/**
 * Guardia común para scripts que ESCRIBEN o BORRAN datos (EST-16).
 *
 * Regla: ningún script de este directorio escribe por defecto.
 *   · Sin `--apply` (o `APLICAR=true`): simula e imprime lo que haría.
 *   · Con `--apply` contra un proyecto real: además hay que escribir el nombre
 *     del proyecto en `CONFIRMAR_PROYECTO=<id del proyecto>` (así un comando
 *     copiado y pegado por error no toca producción).
 *   · Contra el emulador local (FIRESTORE_EMULATOR_HOST) no se pide confirmación.
 *
 * Uso (al inicio del script):
 *   import { modoEscritura } from "./_guardia";
 *   const { aplicar, dryRun } = modoEscritura("backfill de usuarios");
 */

export interface ModoEscritura {
  /** true solo si se pidió escribir Y se confirmó el proyecto. */
  aplicar: boolean;
  /** Atajo: !aplicar. */
  dryRun: boolean;
  proyecto: string;
}

function proyectoDeCredencialJson(): string | undefined {
  try {
    const crudo = process.env.FIREBASE_ADMIN_SDK_KEY;
    if (!crudo || crudo === "PENDIENTE") return undefined;
    const id = (JSON.parse(crudo) as { project_id?: unknown }).project_id;
    return typeof id === "string" ? id : undefined;
  } catch {
    return undefined;
  }
}

export function modoEscritura(descripcion: string): ModoEscritura {
  const pidioAplicar = process.env.APLICAR === "true" || process.argv.includes("--apply");
  const proyecto =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    proyectoDeCredencialJson() ||
    "(proyecto desconocido)";
  const emulador = !!process.env.FIRESTORE_EMULATOR_HOST;

  console.log(`\n▶ ${descripcion}`);
  console.log(`  Proyecto: ${proyecto}${emulador ? " (EMULADOR LOCAL)" : ""}`);

  if (!pidioAplicar) {
    console.log("  Modo: SIMULACIÓN (no se escribe nada). Para aplicar de verdad: agrega --apply\n");
    return { aplicar: false, dryRun: true, proyecto };
  }

  if (!emulador && process.env.CONFIRMAR_PROYECTO !== proyecto) {
    console.error(
      `\n✋ Falta confirmar. Este comando va a ESCRIBIR en el proyecto "${proyecto}".\n` +
        `   Si es lo que quieres, repite el comando con CONFIRMAR_PROYECTO=${proyecto}\n` +
        `   (y solo después de revisar la simulación y tener un respaldo; ver docs/OPERACION.md).\n`,
    );
    process.exit(1);
  }

  console.log("  Modo: ESCRITURA REAL\n");
  return { aplicar: true, dryRun: false, proyecto };
}

/**
 * Contraseña de una cuenta de prueba, desde el entorno (o `.env.local`). El
 * repositorio es público: ninguna clave va escrita en el código.
 */
export function claveDeEntorno(variable: string): string {
  const clave = process.env[variable];
  if (!clave) {
    throw new Error(
      `Falta la variable de entorno ${variable} (contraseña de la cuenta de prueba). ` +
        "Defínela en .env.local o en la terminal antes de correr este script; no la escribas en el código.",
    );
  }
  return clave;
}
