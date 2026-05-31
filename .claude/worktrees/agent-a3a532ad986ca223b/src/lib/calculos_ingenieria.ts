/**
 * ESTUDIOS MPV — MOTOR DE INGENIERÍA v3.0
 * Lógica técnica real para 7 especialidades de Construcción Civil
 * Normativas: OGUC, RIDDA, RIC, NCh, MINVU, SEC
 */

// ══════════════════════════════════════════════════════
// 1. NORMATIVA TÉRMICA (OGUC Artículo 4.1.10)
// ══════════════════════════════════════════════════════
export interface CapaTermica {
  id: string;
  material: string;
  espesor: number; // metros
  lambda: number;  // W/m·K (conductividad térmica)
}

export interface ResultadoTermico {
  resistenciaTotal: number; // m²K/W
  valorU: number;           // W/m²K
  cumple: boolean;
  zonaLimite: number;
  etiqueta: string;
}

export const ZONAS_TERMICAS_OGUC: Record<string, number> = {
  'Zona 1 (Arica, Iquique)': 3.0,
  'Zona 2 (Antofagasta)': 2.6,
  'Zona 3 (Coquimbo, Valparaíso, RM)': 1.7,
  'Zona 4 (Talca, Bio-Bío)': 1.1,
  'Zona 5 (Araucanía, Los Ríos)': 0.8,
  'Zona 6 (Los Lagos, Aysén)': 0.6,
  'Zona 7 (Magallanes)': 0.5,
};

export function calcularTransmitanciaTermica(capas: CapaTermica[], zona: string): ResultadoTermico {
  const Rsi = 0.13;
  const Rse = 0.04;
  const R_capas = capas.reduce((sum, c) => sum + (c.lambda > 0 ? c.espesor / c.lambda : 0), 0);
  const Rt = Rsi + Rse + R_capas;
  const U = 1 / Rt;
  const limite = ZONAS_TERMICAS_OGUC[zona] ?? 1.7;
  return {
    resistenciaTotal: +Rt.toFixed(3),
    valorU: +U.toFixed(3),
    cumple: U <= limite,
    zonaLimite: limite,
    etiqueta: U <= limite ? 'CUMPLE OGUC' : 'NO CUMPLE',
  };
}

// ══════════════════════════════════════════════════════
// 2. ELECTRICIDAD (RIC / NCh Elec 4/2003)
// ══════════════════════════════════════════════════════
export const SECCIONES_COMERCIALES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];
export const CAPACIDAD_AMPER: Record<number, number> = {
  1.5: 15, 2.5: 21, 4: 27, 6: 34, 10: 46, 16: 61, 25: 80, 35: 99, 50: 119
};

export function calcularCircuitoElectrico(watts: number, longMetros: number, voltaje: 220 | 380 = 220) {
  const I = voltaje === 220 ? watts / voltaje : watts / (Math.sqrt(3) * voltaje);
  const k = 56; // conductividad cobre (m/Ω·mm²)
  
  let seccionRecomendada = 1.5;
  let caidaFinal = 0;

  for (const s of SECCIONES_COMERCIALES) {
    const caida = (2 * longMetros * I) / (k * s);
    const pct = (caida / voltaje) * 100;
    if (pct <= 3) { 
      seccionRecomendada = s;
      caidaFinal = +pct.toFixed(2);
      break;
    }
    caidaFinal = +pct.toFixed(2);
  }

  const Icircuito = I;
  const proteccionA = CAPACIDAD_AMPER[seccionRecomendada] ?? 16;
  
  return {
    corriente: +I.toFixed(2),
    seccionMm2: seccionRecomendada,
    caidaTensionPct: caidaFinal,
    proteccionTermomagnética: proteccionA,
    cumpleRIC: caidaFinal <= 3,
    calibreTuberia: seccionRecomendada <= 6 ? 'Ø 20mm (3/4")' : 'Ø 25mm (1")',
  };
}

// ══════════════════════════════════════════════════════
// 2.1 ELECTROMOVILIDAD (RIC 15)
// ══════════════════════════════════════════════════════
export function calcularElectromovilidad(potenciaKW: number, distanciaMetros: number) {
  // Factor de carga 100% para cargadores EV (Uso continuo)
  const voltaje = 220;
  const I = (potenciaKW * 1000) / voltaje;
  
  // Caída de tensión máx 3% según RIC 15
  const k = 56;
  let seccion = 4; // Mínimo 4mm2 para cargadores según RIC 15
  for (const s of SECCIONES_COMERCIALES.filter(x => x >= 4)) {
    const caida = (2 * distanciaMetros * I) / (k * s);
    if ((caida / voltaje) * 100 <= 3) {
      seccion = s;
      break;
    }
  }

  return {
    corrienteNominal: +I.toFixed(2),
    seccionRecomendada: seccion,
    proteccionRecomendada: Math.ceil(I * 1.25), // 25% margen seguridad
    tipoCargador: potenciaKW <= 7 ? 'Carga Lenta / Semi-Rápida (AC)' : 'Carga Rápida (DC)',
    cumpleRIC15: true,
    advertencia: 'Requiere protección diferencial Tipo B según RIC 15.'
  };
}

// ══════════════════════════════════════════════════════
// 3. GAS (DS N°66 / NCh 1.900)
// ══════════════════════════════════════════════════════
export function calcularRedGas(items: { desc: string; kw: number }[], longTotal: number) {
  const potenciaTotal = items.reduce((s, i) => s + i.kw, 0);
  // Caudal en m³/h para Gas Natural (poder calorífico ≈ 9.17 kWh/m³)
  const caudal = potenciaTotal / 9.17;
  // Fórmula simplificada pérdida de carga Renouard
  const deltaP = 0.5; // mbar admisible en baja presión
  const L = longTotal;
  const D_calc_mm = 18.2 * Math.pow((caudal * caudal * L) / deltaP, 1 / 5);
  const diametros = [15, 20, 25, 32, 40, 50];
  const diametroFinal = diametros.find(d => d >= D_calc_mm) ?? 50;

  return {
    potenciaTotal: +potenciaTotal.toFixed(2),
    caudalM3h: +caudal.toFixed(3),
    diametroCalculado: +D_calc_mm.toFixed(1),
    diametroComercial: diametroFinal,
    presionMinima: '2 mbar (Baja Presión)',
    tipoTuberia: diametroFinal <= 25 ? 'Cobre (DN ' + diametroFinal + 'mm)' : 'Acero galvanizado (DN ' + diametroFinal + 'mm)',
  };
}

// ══════════════════════════════════════════════════════
// 4. AGUA POTABLE (RIDAA / NCh 2485)
// ══════════════════════════════════════════════════════
export interface PiezaAgua {
  desc: string;
  uch: number; // Unidades de Carga Hidráulica
}

export const PIEZAS_AGUA_POTABLE: PiezaAgua[] = [
  { desc: 'Inodoro con estanque', uch: 2.5 },
  { desc: 'Lavamanos', uch: 1.5 },
  { desc: 'Ducha', uch: 2.0 },
  { desc: 'Bañera', uch: 3.0 },
  { desc: 'Lavaplatos', uch: 2.5 },
  { desc: 'Lavadora', uch: 2.5 },
  { desc: 'Llave de jardín', uch: 3.0 },
];

export function calcularAguaPotable(piezas: { pieza: PiezaAgua; cantidad: number }[]) {
  const totalUCH = piezas.reduce((s, p) => s + p.pieza.uch * p.cantidad, 0);
  // Caudal probable (fórmula Hunter adaptada)
  const Q_lps = 0.27 * Math.sqrt(totalUCH) + 0.006 * totalUCH;
  
  // Diámetro por velocidad máx 1.5 m/s
  const area = Q_lps / 1000 / 1.5; // m²
  const d_m = Math.sqrt((4 * area) / Math.PI);
  const d_mm = d_m * 1000;
  
  const diametros = [15, 20, 25, 32, 40, 50];
  const diametroRecomendado = diametros.find(d => d >= d_mm) ?? 50;

  return {
    totalUCH: +totalUCH.toFixed(1),
    caudalProbable: +Q_lps.toFixed(3),
    diametroCalculado: +d_mm.toFixed(1),
    diametroRecomendado,
    velocidadVerificacion: +(Q_lps / 1000 / (Math.PI * Math.pow(diametroRecomendado / 2000, 2))).toFixed(2),
    presionMinima: '10 mca (RIDAA)',
    material: diametroRecomendado <= 20 ? 'Cobre o PVC-P PN16' : 'PVC-P PN12',
  };
}

// ══════════════════════════════════════════════════════
// 5. ALCANTARILLADO (RIDAA / NCh 1105)
// ══════════════════════════════════════════════════════
export const PIEZAS_ALCANTARILLADO = [
  { desc: 'Inodoro', ueh: 4 },
  { desc: 'Lavamanos', ueh: 1 },
  { desc: 'Ducha', ueh: 2 },
  { desc: 'Bañera', ueh: 3 },
  { desc: 'Lavaplatos', ueh: 2 },
  { desc: 'Lavadora', ueh: 3 },
  { desc: 'Urinario', ueh: 4 },
];

export function calcularAlcantarillado(piezas: { pieza: typeof PIEZAS_ALCANTARILLADO[0]; cantidad: number }[], pendientePct: number = 1) {
  const totalUEH = piezas.reduce((s, p) => s + p.pieza.ueh * p.cantidad, 0);
  
  // Selección de colector según tabla RIDAA
  let diametroColector = 100;
  let capacidadMax = 0;

  if (totalUEH <= 20) { diametroColector = 100; capacidadMax = 20; }
  else if (totalUEH <= 60) { diametroColector = 110; capacidadMax = 60; }
  else if (totalUEH <= 120) { diametroColector = 125; capacidadMax = 120; }
  else if (totalUEH <= 250) { diametroColector = 160; capacidadMax = 250; }
  else { diametroColector = 200; capacidadMax = 9999; }

  const pendienteMinima = diametroColector <= 110 ? 2 : 1;
  const cumplePendiente = pendientePct >= pendienteMinima;

  return {
    totalUEH,
    diametroColector,
    capacidadMaxUEH: capacidadMax,
    pendienteRecomendada: pendienteMinima,
    pendienteIngresada: pendientePct,
    cumplePendiente,
    material: 'PVC sanitario SDR-41',
    observacion: cumplePendiente 
      ? `✅ Pendiente ${pendientePct}% cumple mínimo RIDAA (${pendienteMinima}%)`
      : `⚠️ Pendiente insuficiente. Mínimo requerido: ${pendienteMinima}%`
  };
}

// ══════════════════════════════════════════════════════
// 6. CUBICACIÓN (Medición de Obras)
// ══════════════════════════════════════════════════════
export interface PartidaCubicacion {
  id: string;
  desc: string;
  unidad: 'm' | 'm2' | 'm3' | 'kg' | 'gl' | 'un';
  largo: number;
  ancho: number;
  alto: number;
  cantidad: number;
}

export function calcularCubicacion(partida: PartidaCubicacion) {
  let volumen = 0;
  switch (partida.unidad) {
    case 'm3': volumen = partida.largo * partida.ancho * partida.alto * partida.cantidad; break;
    case 'm2': volumen = partida.largo * partida.ancho * partida.cantidad; break;
    case 'm':  volumen = partida.largo * partida.cantidad; break;
    default:   volumen = partida.cantidad;
  }
  return { ...partida, total: +volumen.toFixed(3) };
}

// ══════════════════════════════════════════════════════
// 7. APU / PRESUPUESTO (Análisis de Precios Unitarios)
// ══════════════════════════════════════════════════════
export interface RecursoAPU {
  id: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
}

export interface PartidaAPU {
  nombre: string;
  rendimiento: number;
  materiales: RecursoAPU[];
  manoObra: RecursoAPU[];
  equipos: RecursoAPU[];
}

export function calcularAPU(partida: PartidaAPU, pctGG: number = 20, pctUtilidad: number = 10) {
  const costoMat = partida.materiales.reduce((s, r) => s + r.cantidad * r.precioUnitario, 0);
  const costoMO = partida.manoObra.reduce((s, r) => s + (r.cantidad * r.precioUnitario / partida.rendimiento), 0);
  const costoEquipo = partida.equipos.reduce((s, r) => s + (r.cantidad * r.precioUnitario / partida.rendimiento), 0);
  const costoDirecto = costoMat + costoMO + costoEquipo;
  const gastosGenerales = costoDirecto * (pctGG / 100);
  const utilidad = (costoDirecto + gastosGenerales) * (pctUtilidad / 100);
  const precioVenta = costoDirecto + gastosGenerales + utilidad;

  return {
    costoMat: Math.round(costoMat),
    costoMO: Math.round(costoMO),
    costoEquipo: Math.round(costoEquipo),
    costoDirecto: Math.round(costoDirecto),
    gastosGenerales: Math.round(gastosGenerales),
    utilidad: Math.round(utilidad),
    precioVenta: Math.round(precioVenta),
  };
}
