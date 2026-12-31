/**
 * La ficha del trabajador y su contrato tienen que decir lo mismo.
 *
 * Liquidación, finiquito, Previred, LRE y las alertas leen la ficha, pero la
 * fecha de término, el tipo y el sueldo se pactan en el contrato. Sin esto, un
 * plazo fijo vencía sin aviso (Art. 159 N°4: seguir trabajando lo vuelve
 * indefinido) y el sueldo pactado no llegaba a la liquidación.
 *
 * Reglas puras: sin Firestore, sirve al navegador y al servidor.
 */

export interface ContratoDelTrabajador {
  trabajadorId?: string;
  tipoContrato?: string;
  estadoContrato?: string;
  sueldoBase?: number;
  /** `Timestamp` de Firestore (cliente o Admin). */
  fechaInicio?: unknown;
  fechaTermino?: unknown;
  firmado?: boolean;
  firmadaEn?: string;
}

const msDe = (f: unknown): number | undefined => {
  const ts = f as { toMillis?: () => number } | null | undefined;
  return typeof ts?.toMillis === "function" ? ts.toMillis() : undefined;
};

/** Firmado en el portal o marcado como firmado: aprobarlo para firma no basta (Art. 9 CT). */
export function contratoFirmado(c: Pick<ContratoDelTrabajador, "firmado" | "firmadaEn">): boolean {
  return c.firmado === true || Boolean(c.firmadaEn);
}

/** Contrato vigente que ya partió; entre varios, el que partió último. */
export function contratoQueRige<T extends ContratoDelTrabajador>(
  contratos: readonly T[],
  hoy: Date = new Date(),
): T | undefined {
  let elegido: T | undefined;
  for (const c of contratos) {
    if (c.estadoContrato !== "vigente") continue;
    const inicio = msDe(c.fechaInicio);
    if (inicio === undefined || inicio > hoy.getTime()) continue;
    if (!elegido || inicio > (msDe(elegido.fechaInicio) ?? 0)) elegido = c;
  }
  return elegido;
}

export interface CambiosDeFicha {
  tipoContrato: string;
  sueldoBase?: number;
  /** Fecha del contrato; `null` = quitarla (indefinido); ausente = no tocar la de la ficha. */
  fechaTermino?: unknown;
}

/**
 * Lo que la ficha debe copiar del contrato al quedar vigente, o null si parte en
 * el futuro. En obra o faena la fecha es estimada: sirve para avisar, pero no se
 * copia, porque la liquidación dejaría de pagar los días posteriores.
 */
export function cambiosDeFichaPorContrato(
  c: ContratoDelTrabajador,
  hoy: Date = new Date(),
): CambiosDeFicha | null {
  const inicio = msDe(c.fechaInicio);
  if (!c.tipoContrato || inicio === undefined || inicio > hoy.getTime()) return null;
  return {
    tipoContrato: c.tipoContrato,
    ...(typeof c.sueldoBase === "number" && c.sueldoBase > 0 ? { sueldoBase: c.sueldoBase } : {}),
    ...(c.tipoContrato === "indefinido" ? { fechaTermino: null } : {}),
    ...(c.tipoContrato === "plazo_fijo" && msDe(c.fechaTermino) !== undefined
      ? { fechaTermino: c.fechaTermino }
      : {}),
  };
}

/**
 * Fichas activas con el tipo y el término de su contrato vigente, y si tienen un
 * contrato firmado. Para las alertas: cubre también contratos creados antes de
 * que la ficha se actualizara sola. Sin contrato vigente la ficha no cambia.
 */
export function conDatosDelContrato<
  T extends { id: string; estado?: string; tipoContrato?: string; fechaTermino?: unknown },
>(
  trabajadores: readonly T[],
  contratos: readonly ContratoDelTrabajador[],
  hoy: Date = new Date(),
): Array<T & { contratoEscriturado?: boolean }> {
  const porTrabajador = new Map<string, ContratoDelTrabajador[]>();
  for (const c of contratos) {
    if (!c.trabajadorId) continue;
    const lista = porTrabajador.get(c.trabajadorId);
    if (lista) lista.push(c);
    else porTrabajador.set(c.trabajadorId, [c]);
  }
  return trabajadores.map((t) => {
    const suyos = porTrabajador.get(t.id) ?? [];
    if (suyos.length === 0 || t.estado === "inactivo" || t.estado === "finiquitado") return t;
    const rige = contratoQueRige(suyos, hoy);
    return {
      ...t,
      ...(rige?.tipoContrato
        ? {
            tipoContrato: rige.tipoContrato,
            fechaTermino: rige.tipoContrato === "indefinido" ? undefined : (rige.fechaTermino ?? t.fechaTermino),
          }
        : {}),
      contratoEscriturado: suyos.some(contratoFirmado),
    };
  });
}

/** Cuántos contratos históricos tiene cada trabajador (altas y renovaciones). */
export function contarContratos(contratos: readonly ContratoDelTrabajador[]): Map<string, number> {
  const total = new Map<string, number>();
  for (const c of contratos) {
    if (c.trabajadorId) total.set(c.trabajadorId, (total.get(c.trabajadorId) ?? 0) + 1);
  }
  return total;
}
