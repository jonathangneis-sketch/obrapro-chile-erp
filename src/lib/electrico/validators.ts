/**
 * VALIDACIÓN DURA DE ENTRADA — Sistema Eléctrico RIC/SEC (Capa 1 → Capa 2)
 *
 * Falla TEMPRANO y con mensajes normativos. Si `ok: false`, el motor RIC
 * NO debe ejecutarse. Módulo PURO: sin React, sin side-effects, testeable.
 *
 * Reglas de negocio implementadas:
 *   - destino obligatorio y válido (sin destino no hay cálculo normativo)
 *   - sin valores negativos, cero o no-finitos donde la física lo prohíbe
 *   - fp ∈ (0, 1]
 *   - cantidad y agrupamiento enteros ≥ 1
 *   - al menos un circuito
 *   - circuito monofásico requiere fase (L1/L2/L3) para balance
 *   - coherencia tensión/tipo de empalme
 */

import {
  DESTINOS_VALIDOS,
  type ProyectoElectricoInput,
  type CircuitoInput,
  type ResultadoValidacion,
  type ValidacionRIC,
} from "./types";

// ── Helpers numéricos ─────────────────────────────────────────────────────────

/** Número finito y estrictamente positivo (descarta 0, negativos, NaN, ±Infinity). */
export function esPositivoFinito(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n > 0;
}

/** Entero ≥ 1 y finito. */
export function esEnteroPositivo(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1;
}

function err(codigo: string, mensaje: string, campo?: string): ValidacionRIC {
  return { codigo, severidad: "error", mensaje, campo, cumple: false };
}
function warn(codigo: string, mensaje: string, campo?: string): ValidacionRIC {
  return { codigo, severidad: "advertencia", mensaje, campo, cumple: false };
}

// ── Validación de un circuito ──────────────────────────────────────────────────

export function validarCircuito(
  c: CircuitoInput,
  idx: number,
): ValidacionRIC[] {
  const base = `circuitos[${idx}]`;
  const e: ValidacionRIC[] = [];

  if (!c.nombre || !c.nombre.trim()) {
    e.push(
      err(
        "INPUT-NOMBRE",
        `Circuito ${idx + 1}: nombre requerido.`,
        `${base}.nombre`,
      ),
    );
  }
  if (!esPositivoFinito(c.potenciaW)) {
    e.push(
      err(
        "INPUT-POT",
        `Circuito ${idx + 1}: potencia debe ser > 0 W (recibido: ${c.potenciaW}).`,
        `${base}.potenciaW`,
      ),
    );
  }
  if (!esEnteroPositivo(c.cantidad)) {
    e.push(
      err(
        "INPUT-CANT",
        `Circuito ${idx + 1}: cantidad debe ser entero ≥ 1 (recibido: ${c.cantidad}).`,
        `${base}.cantidad`,
      ),
    );
  }
  if (!esPositivoFinito(c.longitudM)) {
    e.push(
      err(
        "INPUT-LONG",
        `Circuito ${idx + 1}: longitud debe ser > 0 m (recibido: ${c.longitudM}).`,
        `${base}.longitudM`,
      ),
    );
  }
  if (
    typeof c.fp !== "number" ||
    !Number.isFinite(c.fp) ||
    c.fp <= 0 ||
    c.fp > 1
  ) {
    e.push(
      err(
        "INPUT-FP",
        `Circuito ${idx + 1}: factor de potencia debe estar en (0, 1] (recibido: ${c.fp}).`,
        `${base}.fp`,
      ),
    );
  }
  // Monofásico requiere fase asignada para el balanceo (RIC — desbalance ≤ 10%)
  if (c.conexion === "mono" && !c.fase) {
    e.push(
      err(
        "INPUT-FASE",
        `Circuito ${idx + 1}: circuito monofásico requiere fase (L1/L2/L3) para balance.`,
        `${base}.fase`,
      ),
    );
  }

  return e;
}

// ── Validación del proyecto completo ───────────────────────────────────────────

export function validarProyectoElectrico(
  input: ProyectoElectricoInput,
): ResultadoValidacion {
  const errores: ValidacionRIC[] = [];
  const advertencias: ValidacionRIC[] = [];

  // 1. Destino — obligatorio y válido (regla central)
  if (!input.destino) {
    errores.push(
      err(
        "INPUT-DESTINO",
        "Destino de instalación obligatorio: sin destino no se puede aplicar el cálculo normativo RIC.",
        "destino",
      ),
    );
  } else if (!DESTINOS_VALIDOS.includes(input.destino)) {
    errores.push(
      err(
        "INPUT-DESTINO",
        `Destino "${input.destino}" no es válido. Valores: ${DESTINOS_VALIDOS.join(", ")}.`,
        "destino",
      ),
    );
  }

  // 2. Empalme
  if (!input.empalme) {
    errores.push(
      err("INPUT-EMPALME", "Datos de empalme requeridos.", "empalme"),
    );
  } else {
    if (!esPositivoFinito(input.empalme.potenciaInstaladaW)) {
      errores.push(
        err(
          "INPUT-PINST",
          `Potencia instalada debe ser > 0 W (recibido: ${input.empalme.potenciaInstaladaW}).`,
          "empalme.potenciaInstaladaW",
        ),
      );
    }
    if (
      input.empalme.potenciaContratadaW !== undefined &&
      !esPositivoFinito(input.empalme.potenciaContratadaW)
    ) {
      errores.push(
        err(
          "INPUT-PCONTR",
          `Potencia contratada, si se indica, debe ser > 0 W.`,
          "empalme.potenciaContratadaW",
        ),
      );
    }
    // Coherencia tensión / tipo
    if (input.empalme.tipo === "mono" && input.empalme.tensionV !== 220) {
      advertencias.push(
        warn(
          "INPUT-TENSION",
          `Empalme monofásico usualmente es 220V (indicado: ${input.empalme.tensionV}V).`,
          "empalme.tensionV",
        ),
      );
    }
    if (input.empalme.tipo === "tri" && input.empalme.tensionV !== 380) {
      advertencias.push(
        warn(
          "INPUT-TENSION",
          `Empalme trifásico usualmente es 380V (indicado: ${input.empalme.tensionV}V).`,
          "empalme.tensionV",
        ),
      );
    }
  }

  // 3. Ambiente
  if (!input.ambiente) {
    errores.push(
      err("INPUT-AMBIENTE", "Datos de ambiente requeridos.", "ambiente"),
    );
  } else {
    if (
      typeof input.ambiente.temperaturaC !== "number" ||
      !Number.isFinite(input.ambiente.temperaturaC) ||
      input.ambiente.temperaturaC < -20 ||
      input.ambiente.temperaturaC > 90
    ) {
      errores.push(
        err(
          "INPUT-TEMP",
          `Temperatura ambiente fuera de rango físico razonable (-20 a 90 °C): ${input.ambiente.temperaturaC}.`,
          "ambiente.temperaturaC",
        ),
      );
    }
    if (!esEnteroPositivo(input.ambiente.agrupamiento)) {
      errores.push(
        err(
          "INPUT-AGRUP",
          `Agrupamiento debe ser entero ≥ 1 (recibido: ${input.ambiente.agrupamiento}).`,
          "ambiente.agrupamiento",
        ),
      );
    }
  }

  // 4. Alimentador
  if (!input.alimentador || !esPositivoFinito(input.alimentador.longitudM)) {
    errores.push(
      err(
        "INPUT-ALIM",
        `Longitud de alimentador debe ser > 0 m.`,
        "alimentador.longitudM",
      ),
    );
  }

  // 5. Circuitos — al menos uno, cada uno válido
  if (!Array.isArray(input.circuitos) || input.circuitos.length === 0) {
    errores.push(
      err("INPUT-CIRCUITOS", "Se requiere al menos un circuito.", "circuitos"),
    );
  } else {
    input.circuitos.forEach((c, i) => {
      errores.push(...validarCircuito(c, i));
    });
    // IDs duplicados
    const ids = input.circuitos.map((c) => c.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dup.length > 0) {
      errores.push(
        err(
          "INPUT-ID-DUP",
          `IDs de circuito duplicados: ${[...new Set(dup)].join(", ")}.`,
          "circuitos",
        ),
      );
    }
  }

  if (errores.length > 0) {
    return { ok: false, errores, advertencias };
  }
  return { ok: true, advertencias };
}
