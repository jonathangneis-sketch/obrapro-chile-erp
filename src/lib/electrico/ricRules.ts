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
 * Los numerales citados en `descripcion`/`exigencia` se verificaron contra el
 * texto oficial de los pliegos (Res. Ex. SEC N°33.877/2020, octubre de 2026).
 * El `codigo` se mantiene a nivel de pliego; el detalle por numeral vive en
 * `src/lib/electrico/pliegos/` (verificadores RIC N°11, 12 y 13).
 */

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
  /**
   * Estacionamiento o garaje con más de 5 vehículos, o taller (RIC N°12,
   * Anexo 12.2). Solo se usa cuando el destino es «estacionamiento».
   */
  garajeMasDe5VehiculosOTaller?: boolean;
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
  const explosivo =
    ctx.ambienteExplosivo ??
    (destino === "industrial" ||
      (destino === "estacionamiento" && (ctx.garajeMasDe5VehiculosOTaller ?? true)));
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
        descripcion: "Centro asistencial / sala de uso médico (RIC N°11 sección 3).",
        exigencia:
          "Circuitos finales de grupos 0 y 1 con diferencial tipo A ≤ 30 mA (3.8.1.1); salas del grupo 2 (quirófanos, UCI, partos) con sistema médico IT, vigilante de aislamiento y equipotencial suplementaria (3.6.4.1, 3.8.3, 3.8.4); respaldo de emergencia para grupos 0, 1 y 2 (3.4.8); listado de circuitos por grupo en la memoria (3.4.5); instalador clase A o B (3.4.1.2). Requiere verificación del proyectista.",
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
        descripcion: "Recinto educacional / lugar de alta concurrencia (RIC N°11 sección 4; RIC N°08 6.1).",
        exigencia:
          "Alumbrado de emergencia y señalización de evacuación (RIC N°08 6.1 y 4.3.8 de RIC N°11, que remite a locales de reunión); en recintos educacionales, enchufes de alvéolos protegidos con diferencial dedicado por circuito de enchufes y diferencial en los de iluminación (4.3.5), mínimo de enchufes por sala (4.3.3, 4.3.6). Requiere verificación del proyectista.",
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
        descripcion: "Local con bañera o ducha (zonas de protección) — RIC N°11 sección 6.",
        exigencia:
          "Respetar los volúmenes 0 a 3 (6.4.1), la conexión equipotencial local suplementaria (6.4.2.2) y el grado IPX mínimo por volumen (6.4.3: volumen 0 IPX7; volúmenes 1 y 2 IPX4, IPX5 en baños comunes con chorros de limpieza), con protección diferencial ≤ 30 mA donde esa tabla la exige.",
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
        descripcion: "Ambiente húmedo, mojado o sumergido — RIC N°11 sección 5.",
        exigencia:
          "Local húmedo: IPX1 y cubiertas no metálicas (5.5.1). Local mojado: diferencial ≤ 30 mA (≤ 10 mA en portátiles), canalizaciones estancas y aparatos IPX4 (5.6.1, 5.6.3, 5.6.5). Piscinas y fuentes: IPX por zona (5.7.3.4, 5.8.4), iluminación subacuática ≤ 24 V c.a. (5.7.7.1). Verificar por recinto.",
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
        descripcion: "Posible atmósfera explosiva (clasificación de zonas) — RIC N°12.",
        exigencia:
          "Clasificación de áreas con lista de sustancias, fuentes de escape y plano de zonas (7.4); equipos con modo de protección admisible para la zona (5.1–5.3) y marcado para polvo en zonas 20–22 (10.3.2); detector de arco en los circuitos (8.3.3). El Anexo 12.2 incluye garajes y talleres de reparación (se excluyen los garajes privados de 5 vehículos o menos), salas de bombas y compresores, y cabinas de pintura. Aplicabilidad a confirmar: no todo recinto industrial es atmósfera explosiva.",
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
        descripcion: "Subestación o sala eléctrica — RIC N°13.",
        exigencia:
          "Proyecto por instalador clase A (6.1.2) con unilineal visible (6.1.3); distancias de seguridad entre fases y a tierra (6.4.1, Tablas 13.1–13.2); puertas de servicio (8.6); ventilación natural o forzada (8.10); foso y umbral para transformadores con aceite (8.8–8.9); protección con automático o reconectador desde 500 kW en MT (13.6). Aplica solo si el proyecto contempla sala/subestación dedicada.",
        trazabilidad: "hipotesis",
        cumple: null,
        esDura: false,
      }),
    );
  }

  return reglas;
}
