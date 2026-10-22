/**
 * RIDAA Títulos IV-VI y construcción/pruebas (Arts. 55-85, 102-105):
 * estanques, sistemas de elevación y protocolos de prueba.
 */

// ── Estanques de agua potable (Arts. 55-79) ──
export interface CapacidadEstanques {
  /** capacidad total mínima, m³ (inferior + superior), "superior a" ese valor */
  totalMinM3: number;
  /** capacidad útil mínima del estanque superior, m³ (si hay) */
  superiorMinM3: number;
  aplica: boolean;
  fundamento: string;
}

/**
 * Art. 55 — edificios de 4 o más pisos: capacidad total conjunta > 50 % del
 * consumo medio diario y estanque superior (útil) > 5 % de ese consumo.
 * Art. 56 — hospitales: capacidad mínima 100 % del consumo medio diario.
 */
export function capacidadMinimaEstanques(p: {
  pisos: number;
  consumoMedioDiarioM3: number;
  hospitalario?: boolean;
}): CapacidadEstanques {
  const c = p.consumoMedioDiarioM3;
  if (p.hospitalario) {
    return { aplica: true, totalMinM3: c, superiorMinM3: 0.05 * c, fundamento: "Art. 56: establecimiento hospitalario, 100 % del consumo medio diario." };
  }
  if (p.pisos >= 4) {
    return { aplica: true, totalMinM3: 0.5 * c, superiorMinM3: 0.05 * c, fundamento: "Art. 55: edificio de 4 o más pisos, > 50 % del consumo medio diario; superior > 5 %." };
  }
  return { aplica: false, totalMinM3: 0, superiorMinM3: 0, fundamento: "Menos de 4 pisos: el Art. 55 no exige estanque (Art. 54 si el abastecimiento directo no es permanente)." };
}

/** Art. 60 — estanques de 20 m³ o más: dos o más compartimentos. */
export function compartimentosMinimos(volumenM3: number): number {
  return volumenM3 >= 20 ? 2 : 1;
}

/** Art. 61 — estanqueidad: pérdida ≤ 0,5 % de la altura de agua en 24 h. */
export function estanqueidadAguaPotableOk(alturaAguaM: number, perdidaM24h: number): boolean {
  return perdidaM24h <= 0.005 * alturaAguaM;
}

/** Art. 71 — distancia techo–clave del tubo de entrada ≥ max(5·D, 0,10 m). */
export function distanciaTechoClaveMinM(diametroAlimentacionM: number): number {
  return Math.max(5 * diametroAlimentacionM, 0.1);
}

/** Art. 73 — aspiración con velocidad < 2,5 m/s. */
export const V_MAX_ASPIRACION_MS = 2.5;
/** Art. 64 — rebase ≥ 5 cm sobre el nivel de aguas; Art. 70 — nivel máximo ≥ 0,10 m bajo el intradós de la entrada. */
export const REBASE_SOBRE_NIVEL_MIN_M = 0.05;

// ── Sistemas de elevación de agua potable (Arts. 80-85) ──
export interface ChequeoSistema {
  ok: boolean;
  errores: string[];
}

export function verificarSistemaElevacionAP(p: {
  nBombasTotal: number;
  nBombasReserva: number;
  /** caudal de la bomba de reserva ≥ el mayor de las básicas */
  reservaIgualAlMayor: boolean;
  presionPartidaMca: number;
  presionDetencionMca: number;
  presionMaximaSistemaMca: number;
  /** límite máximo de presión aceptable (NCh 2485) */
  presionMaxAdmisibleMca: number;
  alimentaDesdeEstanqueSinPresion: boolean;
  tieneByPass?: boolean;
  alturaSalaM?: number;
  anchoAccesoM?: number;
  ventilacionesCm2?: number[];
  pendientePisoPct?: number;
  espacioLibreM?: number;
  velocidadAspiracionMs?: number;
}): ChequeoSistema {
  const e: string[] = [];
  if (p.nBombasReserva < 1 || !p.reservaIgualAlMayor) e.push("Art. 84 a: al menos un equipo de reserva de capacidad igual al mayor de los básicos.");
  if (p.presionDetencionMca - p.presionPartidaMca > 12) {
    e.push(`Art. 84 k: variación detención–partida ${(p.presionDetencionMca - p.presionPartidaMca).toFixed(1)} m.c.a. > 12 m.c.a.`);
  }
  if (p.presionMaximaSistemaMca > p.presionMaxAdmisibleMca) e.push(`Art. 84 l: presión máxima ${p.presionMaximaSistemaMca} m.c.a. excede la admisible (${p.presionMaxAdmisibleMca} m.c.a.); instalar reguladora.`);
  if (!p.alimentaDesdeEstanqueSinPresion) e.push("Art. 81: las bombas se surten de un estanque sin presión, no directo desde la red.");
  if (p.tieneByPass) e.push("Art. 81: no se permite by-pass a la red pública.");
  if (p.alturaSalaM !== undefined && p.alturaSalaM < 2) e.push("Art. 82: sala de bombas con altura libre ≥ 2 m.");
  if (p.anchoAccesoM !== undefined && p.anchoAccesoM < 1) e.push("Art. 82: acceso a sala de bombas ≥ 1 m de ancho.");
  if (p.espacioLibreM !== undefined && p.espacioLibreM < 0.25) e.push("Art. 82: espacio libre alrededor de equipos ≥ 0,25 m.");
  if (p.pendientePisoPct !== undefined && p.pendientePisoPct < 1) e.push("Art. 82: piso con pendiente ≥ 1 % hacia canaletas.");
  if (p.ventilacionesCm2) {
    if (p.ventilacionesCm2.length < 2) e.push("Art. 83: al menos dos ventilaciones en extremos superiores opuestos.");
    if (p.ventilacionesCm2.some((a) => a < 300)) e.push("Art. 83: cada ventilación ≥ 300 cm².");
  }
  if (p.velocidadAspiracionMs !== undefined && p.velocidadAspiracionMs >= V_MAX_ASPIRACION_MS) e.push(`Art. 73: velocidad de aspiración ${p.velocidadAspiracionMs} m/s ≥ 2,5 m/s.`);
  return { ok: e.length === 0, errores: e };
}

// ── Pruebas (Arts. 61, 96 j, 103, 105) ──
/** 10 kg/cm² expresados en m.c.a. (1 kg/cm² = 10 m.c.a. de agua, valor práctico del reglamento). */
export const PRUEBA_AP_PRESION_KG_CM2 = 10;
export const PRUEBA_AP_PRESION_MCA = 100;
export const PRUEBA_AP_MINUTOS = 10;
export const PRUEBA_AP_TRAMO_MIN_M = 20;
export const PRUEBA_EQUIPOS_HORAS = 2;

export function pruebaPresionAguaPotableOk(p: {
  presionKgCm2: number;
  minutos: number;
  variacionManometro: boolean;
}): { ok: boolean; motivo: string } {
  if (p.presionKgCm2 < PRUEBA_AP_PRESION_KG_CM2) return { ok: false, motivo: `Presión de prueba ${p.presionKgCm2} kg/cm² < 10 kg/cm² en el punto de mayor cota (Art. 103 a).` };
  if (p.minutos < PRUEBA_AP_MINUTOS) return { ok: false, motivo: `Duración ${p.minutos} min < 10 min (Art. 103 c).` };
  if (p.variacionManometro) return { ok: false, motivo: "Hubo variación en el manómetro (Art. 103 c)." };
  return { ok: true, motivo: "" };
}

export const PRUEBA_ALC_CARGA_M = 1.6;
export const PRUEBA_ALC_MINUTOS = 15;
export const PRUEBA_ALC_MAX_PISOS_POR_TRAMO = 2;
export const PRUEBA_HUMO_MINUTOS = 5;
export const PRUEBA_HUMO_ELEVACION_SIFON_CM = 3;
export const PRUEBA_CAMARA_MINUTOS = 5;

export function pruebaHidraulicaAlcantarilladoOk(p: {
  cargaSobreBocaMasAltaM: number;
  minutos: number;
  filtracionLMin: number;
  /** pérdida admisible para hormigón simple (Anexo 9, gráfico); 0 en otros materiales */
  filtracionAdmisibleLMin: number;
}): { ok: boolean; motivo: string } {
  if (p.cargaSobreBocaMasAltaM < PRUEBA_ALC_CARGA_M) return { ok: false, motivo: `Carga ${p.cargaSobreBocaMasAltaM} m < 1,60 m sobre la boca más alta (Art. 105 a.a).` };
  if (p.minutos < PRUEBA_ALC_MINUTOS) return { ok: false, motivo: `Duración ${p.minutos} min < 15 min (Art. 105 a.a).` };
  if (p.filtracionLMin > p.filtracionAdmisibleLMin) return { ok: false, motivo: "Filtración sobre lo admisible (Art. 105 a.c: sin tolerancia en materiales distintos de hormigón simple)." };
  return { ok: true, motivo: "" };
}

/** Art. 105 b, c — prueba de bola hasta Ø150 mm, de luz sobre Ø150 mm. */
export function pruebaInterior(diametroMm: number): "BOLA" | "LUZ" {
  return diametroMm <= 150 ? "BOLA" : "LUZ";
}
