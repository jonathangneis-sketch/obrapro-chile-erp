/**
 * REGLAS RIC POR DESTINO — Sistema Eléctrico (Capa 2, motor puro)
 *
 * Activa exigencias de los pliegos especiales según el destino de la instalación.
 * Base oficial de activación (provista por el cliente):
 *   - RIC N°11: instalaciones especiales — centros asistenciales, recintos
 *               educacionales, ambientes húmedos/mojados/sumergidos, locales
 *               con bañera o ducha.
 *   - RIC N°12: ambientes explosivos.
 *   - RIC N°13: subestaciones y salas eléctricas.
 *
 * CRITERIO CONSERVADOR:
 *   - No se inventan números de artículo. `codigo` = pliego ("RIC11"/"RIC12"/"RIC13").
 *     Cuando se confirme la cita exacta contra el pliego SEC, se afina a "RIC11-X.Y".
 *   - Toda regla declara `trazabilidad`: "verificada" | "conservadora" | "hipotesis".
 *   - Exigencias cuya aplicabilidad depende de condiciones de terreno se emiten con
 *     `cumple: null` (verificación manual), nunca como cumplimiento automático.
 *
 * Módulo PURO: sin React, sin persistencia, sin side-effects.
 */

import type { DestinoInstalacion, ReglaActivada } from "./types";

/**
 * Pistas de contexto que refinan la activación. Si no se entregan, se asumen
 * valores conservadores derivados del destino (peor caso razonable).
 */
export interface ContextoDestino {
  /** Existen baños con bañera o ducha (zonas de protección RIC 11). */
  tieneBanoOducha?: boolean;
  /** Hay recintos húmedos, mojados o sumergidos. */
  ambienteHumedoMojado?: boolean;
  /** Hay atmósferas potencialmente explosivas (gas, polvo, vapores). */
  ambienteExplosivo?: boolean;
  /** Hay subestación o sala eléctrica dedicada. */
  tieneSalaElectricaOSubestacion?: boolean;
}

function regla(r: ReglaActivada): ReglaActivada {
  return r;
}

/**
 * Devuelve las reglas RIC 11/12/13 aplicables al destino, trazadas.
 * @param destino Variable central del proyecto.
 * @param ctx     Pistas de terreno; si faltan, se asume el peor caso conservador.
 */
export function reglasPorDestino(
  destino: DestinoInstalacion,
  ctx: ContextoDestino = {},
): ReglaActivada[] {
  const reglas: ReglaActivada[] = [];

  // Defaults conservadores por destino (peor caso si no hay pista de terreno) ──
  const banoOducha =
    ctx.tieneBanoOducha ??
    [
      "vivienda",
      "comercial",
      "oficinas",
      "recinto_medico",
      "lugar_concurrencia",
    ].includes(destino);
  const humedoMojado =
    ctx.ambienteHumedoMojado ??
    ["estacionamiento", "industrial"].includes(destino);
  const explosivo = ctx.ambienteExplosivo ?? destino === "industrial";
  const salaElectrica =
    ctx.tieneSalaElectricaOSubestacion ??
    ["industrial", "recinto_medico"].includes(destino);

  // ── RIC 11 — Instalaciones especiales ─────────────────────────────────────

  if (destino === "recinto_medico") {
    reglas.push(
      regla({
        codigo: "RIC11",
        pliego: "RIC11",
        destino,
        descripcion: "Centro asistencial / sala de uso médico.",
        exigencia:
          "Protección diferencial de alta sensibilidad (RCD ≤ 30 mA) y, según el tipo de sala, posible esquema IT médico y redundancia. Requiere verificación del proyectista.",
        trazabilidad: "conservadora",
        cumple: null, // exige verificación manual del tipo de sala
        esDura: true,
      }),
    );
  }

  if (destino === "lugar_concurrencia") {
    reglas.push(
      regla({
        codigo: "RIC11",
        pliego: "RIC11",
        destino,
        descripcion: "Recinto educacional / lugar de alta concurrencia.",
        exigencia:
          "Alumbrado de emergencia y señalización de evacuación, y protección reforzada en zonas accesibles al público. Requiere verificación del proyectista.",
        trazabilidad: "conservadora",
        cumple: null,
        esDura: true,
      }),
    );
  }

  if (banoOducha) {
    reglas.push(
      regla({
        codigo: "RIC11",
        pliego: "RIC11",
        destino,
        descripcion: "Local con bañera o ducha (zonas de protección).",
        exigencia:
          "Respetar volúmenes/zonas de protección, grado IP adecuado por zona y RCD ≤ 30 mA en circuitos del recinto.",
        trazabilidad: "conservadora",
        cumple: null,
        esDura: false,
      }),
    );
  }

  if (humedoMojado) {
    reglas.push(
      regla({
        codigo: "RIC11",
        pliego: "RIC11",
        destino,
        descripcion: "Ambiente húmedo, mojado o sumergido.",
        exigencia:
          "Grado de protección IP acorde a la condición de humedad y materiales aptos. Verificar por recinto.",
        trazabilidad: "hipotesis",
        cumple: null,
        esDura: false,
      }),
    );
  }

  // ── RIC 12 — Ambientes explosivos ─────────────────────────────────────────

  if (explosivo) {
    reglas.push(
      regla({
        codigo: "RIC12",
        pliego: "RIC12",
        destino,
        descripcion: "Posible atmósfera explosiva (clasificación de zonas).",
        exigencia:
          "Clasificación de zonas (gas/polvo) y equipos Ex certificados para la zona. Aplicabilidad a confirmar: no todo recinto industrial es atmósfera explosiva.",
        trazabilidad: "hipotesis",
        cumple: null,
        esDura: false,
      }),
    );
  }

  // ── RIC 13 — Subestaciones y salas eléctricas ─────────────────────────────

  if (salaElectrica) {
    reglas.push(
      regla({
        codigo: "RIC13",
        pliego: "RIC13",
        destino,
        descripcion: "Subestación o sala eléctrica.",
        exigencia:
          "Condiciones de recinto eléctrico: accesos, ventilación, distancias de seguridad y señalización. Aplica solo si el proyecto contempla sala/subestación dedicada.",
        trazabilidad: "hipotesis",
        cumple: null,
        esDura: false,
      }),
    );
  }

  return reglas;
}
