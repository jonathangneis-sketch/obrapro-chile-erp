/**
 * RIC N°10 — iluminación de lugares de trabajo interiores.
 *
 * Anexo 10.1 (basado en UNE-EN 12464-1): iluminancia media mantenida Ēm,
 * UGRL máximo, uniformidad mínima U0 y Ra mínimo. Se transcribe un subconjunto
 * de las actividades más habituales en obra, oficina, comercio e industria
 * liviana; para el resto, el proyectista debe consultar el Anexo completo.
 */

export interface RequisitoIluminacion {
  id: string;
  grupo: string;
  actividad: string;
  emLux: number;
  ugrl: number | null;
  u0: number;
  ra: number;
  observacion?: string;
}

export const ANEXO_10_1: RequisitoIluminacion[] = [
  { id: "circulacion", grupo: "Tráfico y áreas comunes", actividad: "Áreas de circulación y pasillos", emLux: 100, ugrl: 28, u0: 0.4, ra: 40, observacion: "150 lux si hay vehículos en el recorrido" },
  { id: "escaleras", grupo: "Tráfico y áreas comunes", actividad: "Escaleras, escaleras automáticas, cintas transportadoras", emLux: 150, ugrl: 25, u0: 0.4, ra: 40 },
  { id: "ascensores", grupo: "Tráfico y áreas comunes", actividad: "Ascensores, montacargas", emLux: 100, ugrl: 25, u0: 0.4, ra: 40, observacion: "Frente al montacargas, al menos 200 lux" },
  { id: "rampas", grupo: "Tráfico y áreas comunes", actividad: "Rampas / tramos de carga", emLux: 150, ugrl: 25, u0: 0.4, ra: 40 },
  { id: "cantinas", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Cantinas, despensas", emLux: 200, ugrl: 22, u0: 0.4, ra: 80 },
  { id: "descanso", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Salas de descanso", emLux: 100, ugrl: 22, u0: 0.4, ra: 80 },
  { id: "ejercicio", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Salas para ejercicio físico", emLux: 300, ugrl: 22, u0: 0.4, ra: 80 },
  { id: "vestuarios", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Vestuarios, salas de lavado, cuartos de baño, servicios", emLux: 200, ugrl: 25, u0: 0.4, ra: 80 },
  { id: "enfermeria", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Enfermería", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
  { id: "atencion_medica", grupo: "Descanso, sanitarias y primeros auxilios", actividad: "Salas para atención médica", emLux: 500, ugrl: 16, u0: 0.6, ra: 90, observacion: "4 000 K ≤ TCP ≤ 5 000 K" },
  { id: "salas_maquinas", grupo: "Salas de control", actividad: "Salas de material, salas de mecanismos", emLux: 200, ugrl: 25, u0: 0.4, ra: 60 },
  { id: "cuadro_contadores", grupo: "Salas de control", actividad: "Sala de fax, correos, cuadro de contadores", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
  { id: "almacen", grupo: "Almacenamiento", actividad: "Almacenes y cuarto de almacén", emLux: 100, ugrl: 25, u0: 0.4, ra: 60, observacion: "200 lux si está ocupado en continuo" },
  { id: "expedicion", grupo: "Almacenamiento", actividad: "Áreas de manipulación de paquetes y de expedición", emLux: 300, ugrl: 25, u0: 0.6, ra: 60 },
  { id: "estanteria_pasillo_sin", grupo: "Almacenamiento con estanterías", actividad: "Pasillos: sin guarnecer", emLux: 20, ugrl: null, u0: 0.4, ra: 40, observacion: "A nivel del suelo" },
  { id: "estanteria_pasillo_con", grupo: "Almacenamiento con estanterías", actividad: "Pasillos: guarnecidos", emLux: 150, ugrl: 22, u0: 0.4, ra: 60, observacion: "A nivel del suelo" },
  { id: "estaciones_control", grupo: "Almacenamiento con estanterías", actividad: "Estaciones de control", emLux: 150, ugrl: 22, u0: 0.6, ra: 80 },
  { id: "cara_estanteria", grupo: "Almacenamiento con estanterías", actividad: "Cara de la estantería de almacenamiento", emLux: 200, ugrl: null, u0: 0.4, ra: 60, observacion: "Iluminancia vertical" },
  { id: "archivos_copias", grupo: "Oficinas", actividad: "Archivos, copias, etc.", emLux: 300, ugrl: 19, u0: 0.4, ra: 80 },
  { id: "escritura_lectura", grupo: "Oficinas", actividad: "Escritura, escritura a máquina, lectura, tratamiento de datos", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
  { id: "dibujo_tecnico", grupo: "Oficinas", actividad: "Dibujo técnico", emLux: 750, ugrl: 16, u0: 0.7, ra: 80 },
  { id: "cad", grupo: "Oficinas", actividad: "Puestos de trabajo de CAD", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
  { id: "reuniones", grupo: "Oficinas", actividad: "Salas de conferencias y reuniones", emLux: 500, ugrl: 19, u0: 0.6, ra: 80, observacion: "La iluminación debería ser controlable" },
  { id: "recepcion", grupo: "Oficinas", actividad: "Mostrador de recepción", emLux: 300, ugrl: 22, u0: 0.6, ra: 80 },
  { id: "archivo_general", grupo: "Oficinas", actividad: "Archivos", emLux: 200, ugrl: 25, u0: 0.4, ra: 80 },
  { id: "area_ventas", grupo: "Comercio", actividad: "Área de ventas", emLux: 300, ugrl: 22, u0: 0.4, ra: 80 },
  { id: "area_cajas", grupo: "Comercio", actividad: "Área de cajas", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
  { id: "mesa_envolver", grupo: "Comercio", actividad: "Mesa de envolver", emLux: 500, ugrl: 19, u0: 0.6, ra: 80 },
];

export function requisitoIluminacion(id: string): RequisitoIluminacion | undefined {
  return ANEXO_10_1.find((r) => r.id === id);
}

export interface EntradaLumenes {
  /** Iluminancia media mantenida objetivo (lux). */
  emLux: number;
  largoM: number;
  anchoM: number;
  /** Altura de montaje sobre el plano de trabajo (m). */
  alturaUtilM: number;
  /** Flujo luminoso de cada luminaria (lm). */
  flujoLuminariaLm: number;
  /** Potencia de cada luminaria con auxiliares (W). */
  potenciaLuminariaW: number;
  /** Coeficiente de utilización 0–1 (de la fotometría del fabricante). */
  coefUtilizacion: number;
  /** Factor de mantenimiento 0–1 (RIC N°10 / UNE-EN 12464-1, 4.8). Por defecto 0,8. */
  factorMantenimiento?: number;
}

export interface ResultadoLumenes {
  areaM2: number;
  indiceLocal: number;
  luminariasCalculadas: number;
  luminariasAdoptadas: number;
  emAlcanzadaLux: number;
  potenciaTotalW: number;
  /** VEEI: W/m² por cada 100 lux (RIC N°10, 5.3). */
  veei: number;
  densidadPotenciaWm2: number;
}

/** Método de los lúmenes: N = Em · A / (Φ · CU · FM). */
export function calcularLumenes(e: EntradaLumenes): ResultadoLumenes {
  const fm = e.factorMantenimiento ?? 0.8;
  const area = e.largoM * e.anchoM;
  const k = e.alturaUtilM > 0 ? area / (e.alturaUtilM * (e.largoM + e.anchoM)) : 0;
  const calc = (e.emLux * area) / (e.flujoLuminariaLm * e.coefUtilizacion * fm);
  const n = Math.max(1, Math.ceil(calc - 1e-9));
  const emReal = (n * e.flujoLuminariaLm * e.coefUtilizacion * fm) / area;
  const p = n * e.potenciaLuminariaW;
  return {
    areaM2: area,
    indiceLocal: k,
    luminariasCalculadas: calc,
    luminariasAdoptadas: n,
    emAlcanzadaLux: emReal,
    potenciaTotalW: p,
    veei: (p * 100) / (area * emReal),
    densidadPotenciaWm2: p / area,
  };
}
