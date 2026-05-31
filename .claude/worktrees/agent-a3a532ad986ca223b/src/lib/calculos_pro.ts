/**
 * MPV ENGINEERING ENGINE v2.0
 * Lógica técnica avanzada para construcción civil bajo normativa chilena.
 */

// --- ELECTRICIDAD (RIC) ---
export interface ElectricResult {
  seccion: number;
  caidaTension: number;
  proteccion: number;
  valido: boolean;
}

export function calcularElectricidad(potenciaWatts: number, longitud: number): ElectricResult {
  const tension = 220; // Monofásico
  const corriente = potenciaWatts / tension;
  const k = 0.0175; // Resistividad cobre
  
  // Secciones comerciales: 1.5, 2.5, 4, 6, 10
  const secciones = [1.5, 2.5, 4, 6, 10];
  let seccionOptima = 1.5;
  let caida = 0;

  for (const s of secciones) {
    caida = (2 * k * longitud * corriente) / s;
    const porcentajeCaida = (caida / tension) * 100;
    if (porcentajeCaida <= 3) { // Norma RIC: Max 3%
      seccionOptima = s;
      break;
    }
  }

  return {
    seccion: seccionOptima,
    caidaTension: Number((caida / tension * 100).toFixed(2)),
    proteccion: Math.ceil(corriente / 5) * 5, // Estimación básica
    valido: (caida / tension * 100) <= 3
  };
}

// --- GAS (Baja Presión) ---
export function calcularGas(potenciaKw: number, longitud: number) {
  // Simplificación lógica para baja presión
  const caudal = potenciaKw / 10.8; // Para Gas Natural approx
  const diametroMm = Math.sqrt((caudal * longitud) / 0.5) * 10;
  return {
    caudal: Number(caudal.toFixed(2)),
    diametroRecomendado: Math.ceil(diametroMm),
    unidad: "mm"
  };
}

// --- TÉRMICO (OGUC) ---
export function calcularTransmitancia(materiales: { espesor: number, lambda: number }[]) {
  const Rse = 0.04; // Resistencia superficial exterior
  const Rsi = 0.13; // Resistencia superficial interior
  let totalR = Rse + Rsi;
  
  materiales.forEach(m => {
    totalR += m.espesor / m.lambda;
  });

  const valorU = 1 / totalR;
  return {
    resistenciaTotal: Number(totalR.toFixed(3)),
    valorU: Number(valorU.toFixed(3)),
    cumpleZona3: valorU <= 1.7 // Ejemplo Zona Central OGUC
  };
}

// --- ECONÓMICO (APU) ---
export interface APUItem {
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
}

export function calcularTotalAPU(materiales: APUItem[], manoObra: APUItem[]) {
  const costoMat = materiales.reduce((acc, m) => acc + (m.cantidad * m.precioUnitario), 0);
  const costoMO = manoObra.reduce((acc, mo) => acc + (mo.cantidad * mo.precioUnitario), 0);
  const costoDirecto = costoMat + costoMO;
  
  return {
    costoMat,
    costoMO,
    costoDirecto,
    conUtilidad: (utilidad: number) => costoDirecto * (1 + utilidad / 100)
  };
}
