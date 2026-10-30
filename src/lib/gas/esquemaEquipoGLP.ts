/**
 * Esquema del equipo de cilindros de GLP: cilindros, colector, regulador,
 * válvula de corte general y te de prueba, con las alturas sobre el radier.
 *
 * Geometría pura (sin I/O ni React): el componente sólo dibuja lo que esta
 * función entrega. El esquema no es a escala salvo las alturas acotadas,
 * que se dibujan con la misma escala vertical.
 *
 * Alturas y disposición: vienen de la lista «Dispositivos obligatorios» de la
 * maqueta de referencia (gascalc.html). El motor NO tiene cotejado el
 * numeral del DS 66 que las fija, así que cada elemento lleva
 * `numeral: "verificar"` hasta cotejarlo con el texto oficial.
 */

export const ALTURA_REGULADOR_M = { min: 1.1, max: 1.3 } as const;
export const ALTURA_TE_PRUEBA_M = 1.0;
/** Cilindros que se dibujan uno a uno; el resto se resume como «+N». */
export const CILINDROS_DIBUJADOS_MAX = 6;

export interface DispositivoEquipoGLP {
  id: "regulador" | "valvula" | "te";
  numero: 1 | 2 | 3;
  nombre: string;
  ubicacion: string;
  /** Altura sobre el radier (m) o rango; `null` si el esquema no la fija. */
  alturaM: number | { min: number; max: number } | null;
  /** Numeral del DS 66 cotejado; «verificar» mientras el motor no lo tenga. */
  numeral: string;
}

export const DISPOSITIVOS_EQUIPO_GLP: readonly DispositivoEquipoGLP[] = [
  {
    id: "regulador",
    numero: 1,
    nombre: "Regulador de presión",
    ubicacion:
      "Fijo a muralla o al fondo del gabinete, protegido del golpeteo.",
    alturaM: ALTURA_REGULADOR_M,
    numeral: "verificar",
  },
  {
    id: "valvula",
    numero: 2,
    nombre: "Válvula de corte general",
    ubicacion: "Entre el regulador y la te de prueba.",
    alturaM: null,
    numeral: "verificar",
  },
  {
    id: "te",
    numero: 3,
    nombre: "Te de prueba",
    ubicacion: "Aguas abajo de la válvula de corte.",
    alturaM: ALTURA_TE_PRUEBA_M,
    numeral: "verificar",
  },
];

export interface Rect {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface CilindroEsquema extends Rect {
  enServicio: boolean;
}

export interface CotaEsquema {
  x: number;
  yDesde: number;
  yHasta: number;
  texto: string;
}

export interface EsquemaEquipoGLP {
  ancho: number;
  alto: number;
  /** Píxeles por metro en el eje vertical (sólo para las alturas acotadas). */
  escalaPxPorM: number;
  radierY: number;
  /** Eje horizontal de la cañería, a la altura media del regulador. */
  ejeY: number;
  cilindros: CilindroEsquema[];
  /** Cilindros no dibujados uno a uno. */
  adicionales: number;
  colector: { x1: number; x2: number };
  regulador: Rect;
  valvula: Rect;
  /** Bajada de la cañería desde la altura del regulador hasta la te. */
  bajada: { x: number; y1: number; y2: number };
  te: { cx: number; cy: number; r: number };
  /** Salida a la red, a la altura de la te. */
  salida: { x1: number; x2: number; y: number };
  cotas: CotaEsquema[];
  leyenda: string;
}

const MARGEN = 16;
const ALTO = 200;
const RADIER_Y = 176;
const ESCALA = 100; // px por metro: 1,30 m quedan a 130 px del radier
const CIL = { ancho: 26, alto: 70, paso: 34 };

/** Construye el esquema para un equipo de `enServicio` + `reposicion` cilindros. */
export function esquemaEquipoGLP(p: {
  enServicio: number;
  reposicion: number;
  capacidadKg: number;
}): EsquemaEquipoGLP {
  const enServicio = Math.max(0, Math.floor(p.enServicio || 0));
  const reposicion = Math.max(0, Math.floor(p.reposicion || 0));
  const total = enServicio + reposicion;
  const dibujados = Math.min(total, CILINDROS_DIBUJADOS_MAX);
  const adicionales = total - dibujados;

  const yAltura = (m: number) => RADIER_Y - m * ESCALA;
  const ejeY = yAltura((ALTURA_REGULADOR_M.min + ALTURA_REGULADOR_M.max) / 2);

  const cilindros: CilindroEsquema[] = Array.from(
    { length: dibujados },
    (_, i) => ({
      x: MARGEN + i * CIL.paso,
      y: RADIER_Y - CIL.alto,
      ancho: CIL.ancho,
      alto: CIL.alto,
      enServicio: i < enServicio,
    }),
  );
  const finCilindros =
    MARGEN + Math.max(1, dibujados) * CIL.paso + (adicionales > 0 ? 34 : 0);
  const colector = { x1: MARGEN + CIL.ancho / 2, x2: finCilindros + 18 };
  const regulador: Rect = { x: colector.x2, y: ejeY - 12, ancho: 40, alto: 24 };
  const valvula: Rect = {
    x: regulador.x + regulador.ancho + 26,
    y: ejeY - 9,
    ancho: 30,
    alto: 18,
  };
  const yTe = yAltura(ALTURA_TE_PRUEBA_M);
  const bajada = { x: valvula.x + valvula.ancho + 18, y1: ejeY, y2: yTe };
  const te = { cx: bajada.x + 30, cy: yTe, r: 9 };
  const salida = { x1: te.cx + te.r, x2: te.cx + 70, y: yTe };
  const ancho = salida.x2 + MARGEN;

  const regCx = regulador.x + regulador.ancho / 2;
  const cotas: CotaEsquema[] = [
    {
      x: regCx,
      yDesde: RADIER_Y,
      yHasta: ejeY,
      texto: "1,10–1,30 m",
    },
    {
      x: te.cx,
      yDesde: RADIER_Y,
      yHasta: yTe + te.r,
      texto: "1 m",
    },
  ];

  return {
    ancho,
    alto: ALTO,
    escalaPxPorM: ESCALA,
    radierY: RADIER_Y,
    ejeY,
    cilindros,
    adicionales,
    colector,
    regulador,
    valvula,
    bajada,
    te,
    salida,
    cotas,
    leyenda:
      total > 0
        ? `${enServicio} en servicio (lleno) + ${reposicion} de reposición (trazo) · ${p.capacidadKg} kg`
        : "Sin cilindros calculados",
  };
}
