/**
 * Versión de los motores que deben dejar su sello en herramientas de proyecto.
 * La publicación 0.28.0 está registrada en CHANGELOG.md el 2026-10-22; los
 * estados anteriores a ese día pueden contener los errores allí descritos.
 */
export const VERSION_PUBLICACION_028 = "2026-10-22T00:00:00-03:00";
export const VERSION_MOTOR_ACTUAL = "0.31.0";

export const MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA: Readonly<
  Record<string, string>
> = Object.freeze({
  gas: `renouard-bp@${VERSION_MOTOR_ACTUAL}`,
  "gas-proyecto": `renouard-bp@${VERSION_MOTOR_ACTUAL}`,
  "memoria-gas": `renouard-bp@${VERSION_MOTOR_ACTUAL}`,
  sanitario: `hazen-williams@${VERSION_MOTOR_ACTUAL}`,
  "sanitario-proyecto": `hazen-williams@${VERSION_MOTOR_ACTUAL}`,
  "memoria-sanitario": `hazen-williams@${VERSION_MOTOR_ACTUAL}`,
  "cuadro-tramos-agua": `hazen-williams@${VERSION_MOTOR_ACTUAL}`,
  electrico: `ric-tablero@${VERSION_MOTOR_ACTUAL}`,
  "memoria-electrico": `ric-tablero@${VERSION_MOTOR_ACTUAL}`,
  "cuadro-cargas-sec": `ric-tablero@${VERSION_MOTOR_ACTUAL}`,
  "verificacion-ric": `ric-pliegos@${VERSION_MOTOR_ACTUAL}`,
});

export type EstadoMotorGuardado =
  "sin_resultado" | "afectado" | "verificar" | "vigente";

export interface MetaMotorGuardado {
  versionMotor?: string | null;
  actualizadoEn?: string | null;
}

function versionNumerica(
  versionMotor: string,
): [number, number, number] | null {
  const match = versionMotor.match(/(?:@|^)(\d+)\.(\d+)\.(\d+)(?:$|[+-])/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function esAnteriorA028(version: [number, number, number]): boolean {
  const [mayor, menor, parche] = version;
  return (
    mayor < 0 || (mayor === 0 && (menor < 28 || (menor === 28 && parche < 0)))
  );
}

export function resolverEstadoMotorGuardado(
  meta: MetaMotorGuardado | null,
): EstadoMotorGuardado {
  if (meta === null) return "sin_resultado";

  if (meta.versionMotor) {
    const version = versionNumerica(meta.versionMotor);
    if (!version) return "verificar";
    return esAnteriorA028(version) ? "afectado" : "vigente";
  }

  if (!meta.actualizadoEn) return "verificar";
  const guardadoEnMs = Date.parse(meta.actualizadoEn);
  const publicacionMs = Date.parse(VERSION_PUBLICACION_028);
  if (!Number.isFinite(guardadoEnMs)) return "verificar";
  return guardadoEnMs < publicacionMs ? "afectado" : "verificar";
}
