/**
 * OBRAPRO CHILE — Generador de matriz QR (sin dependencias).
 *
 * Implementa la norma ISO/IEC 18004 en modo BYTE, con selección automática de
 * versión y de máscara. Devuelve la matriz de módulos; NO produce una imagen:
 * el consumidor decide cómo dibujarla (en el PDF de liquidaciones se dibuja
 * como rectángulos SVG, que quedan nítidos a cualquier zoom y pesan menos que
 * un PNG incrustado en base64).
 *
 * ── Por qué está escrito aquí y no se usa un paquete ────────────────────────
 * La alternativa era `qrcode` de npm, que arrastra `pngjs`, `dijkstrajs`,
 * `encode-utf8` y `yargs` para, en este caso, producir un único código de ~60
 * caracteres. Un algoritmo cerrado, especificado por una norma pública y que no
 * cambia desde 2006 no necesita una cadena de dependencias que mantener y
 * auditar. Está cubierto por `src/__tests__/qrMatrix.test.ts`, que compara la
 * matriz generada contra vectores de referencia.
 *
 * Algoritmo de referencia: "QR Code generator library" de Project Nayuki
 * (dominio público / MIT), reescrito aquí en TypeScript estricto.
 */

/** Nivel de corrección de errores. */
export type NivelCorreccion = "L" | "M" | "Q" | "H";

/** Bits de formato de cada nivel, según la norma (no coinciden con el orden L<M<Q<H). */
const BITS_FORMATO: Record<NivelCorreccion, number> = { L: 1, M: 0, Q: 3, H: 2 };
const ORDEN_NIVEL: Record<NivelCorreccion, number> = { L: 0, M: 1, Q: 2, H: 3 };

/** Codewords de corrección por bloque, indexado [nivel][versión]. */
const ECC_POR_BLOQUE: number[][] = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

/** Número de bloques de corrección, indexado [nivel][versión]. */
const BLOQUES_ECC: number[][] = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

const PENALIZACION_N1 = 3;
const PENALIZACION_N2 = 3;
const PENALIZACION_N3 = 40;
const PENALIZACION_N4 = 10;

const VERSION_MIN = 1;
const VERSION_MAX = 40;

/** Módulos totales del área de datos (antes de descontar corrección). */
function modulosCrudos(version: number): number {
  let resultado = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlineacion = Math.floor(version / 7) + 2;
    resultado -= (25 * numAlineacion - 10) * numAlineacion - 55;
    if (version >= 7) resultado -= 36;
  }
  return resultado;
}

/** Codewords disponibles para datos en una versión y nivel dados. */
function codewordsDeDatos(version: number, nivel: NivelCorreccion): number {
  const n = ORDEN_NIVEL[nivel];
  return (
    Math.floor(modulosCrudos(version) / 8) -
    ECC_POR_BLOQUE[n][version] * BLOQUES_ECC[n][version]
  );
}

/** Posiciones de los patrones de alineación de una versión. */
function posicionesAlineacion(version: number): number[] {
  if (version === 1) return [];
  const numAlineacion = Math.floor(version / 7) + 2;
  const paso =
    version === 32
      ? 26
      : Math.ceil((version * 4 + 4) / (numAlineacion * 2 - 2)) * 2;
  const resultado: number[] = [6];
  for (let pos = version * 4 + 17 - 7; resultado.length < numAlineacion; pos -= paso) {
    resultado.splice(1, 0, pos);
  }
  return resultado;
}

// ── Aritmética de Galois GF(256) para Reed-Solomon ──────────────────────────

/** Producto en GF(256) con polinomio primitivo 0x11D. */
function multiplicarGF(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

/** Polinomio divisor de grado `grado` para el cálculo de corrección. */
function divisorReedSolomon(grado: number): number[] {
  const resultado: number[] = new Array(grado - 1).fill(0);
  resultado.push(1);
  let raiz = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < resultado.length; j++) {
      resultado[j] = multiplicarGF(resultado[j], raiz);
      if (j + 1 < resultado.length) resultado[j] ^= resultado[j + 1];
    }
    raiz = multiplicarGF(raiz, 0x02);
  }
  return resultado;
}

/** Resto de la división polinómica: los codewords de corrección. */
function restoReedSolomon(datos: readonly number[], divisor: readonly number[]): number[] {
  const resultado: number[] = divisor.map(() => 0);
  for (const b of datos) {
    const factor = b ^ (resultado.shift() as number);
    resultado.push(0);
    divisor.forEach((coef, i) => {
      resultado[i] ^= multiplicarGF(coef, factor);
    });
  }
  return resultado;
}

// ── Construcción del código ─────────────────────────────────────────────────

class BufferBits {
  private readonly bits: number[] = [];

  agregar(valor: number, largo: number): void {
    for (let i = largo - 1; i >= 0; i--) {
      this.bits.push((valor >>> i) & 1);
    }
  }

  get largo(): number {
    return this.bits.length;
  }

  aCodewords(): number[] {
    const bytes: number[] = new Array(Math.ceil(this.bits.length / 8)).fill(0);
    this.bits.forEach((bit, i) => {
      bytes[i >>> 3] |= bit << (7 - (i & 7));
    });
    return bytes;
  }
}

/** Bits del indicador de cuenta de caracteres en modo byte, según la versión. */
function bitsCuentaCaracteres(version: number): number {
  return version <= 9 ? 8 : 16;
}

/** Intercala bloques de datos y corrección en el orden que exige la norma. */
function agregarEccEIntercalar(
  datos: readonly number[],
  version: number,
  nivel: NivelCorreccion,
): number[] {
  const n = ORDEN_NIVEL[nivel];
  const numBloques = BLOQUES_ECC[n][version];
  const largoEcc = ECC_POR_BLOQUE[n][version];
  const totalCodewords = Math.floor(modulosCrudos(version) / 8);
  const bloquesCortos = numBloques - (totalCodewords % numBloques);
  const largoBloqueCorto = Math.floor(totalCodewords / numBloques);

  const bloques: number[][] = [];
  const divisor = divisorReedSolomon(largoEcc);
  for (let i = 0, k = 0; i < numBloques; i++) {
    const largo = largoBloqueCorto - largoEcc + (i < bloquesCortos ? 0 : 1);
    const bloque = datos.slice(k, k + largo);
    k += largo;
    const ecc = restoReedSolomon(bloque, divisor);
    const conRelleno = i < bloquesCortos ? [...bloque, 0] : [...bloque];
    bloques.push([...conRelleno, ...ecc]);
  }

  const resultado: number[] = [];
  for (let i = 0; i < bloques[0].length; i++) {
    bloques.forEach((bloque, j) => {
      // La posición de relleno de los bloques cortos se salta al intercalar.
      if (i !== largoBloqueCorto - largoEcc || j >= bloquesCortos) {
        resultado.push(bloque[i]);
      }
    });
  }
  return resultado;
}

class ConstructorQR {
  readonly tamano: number;
  readonly modulos: boolean[][];
  private readonly esFuncion: boolean[][];

  constructor(
    readonly version: number,
    readonly nivel: NivelCorreccion,
    codewords: readonly number[],
    mascaraForzada: number,
  ) {
    this.tamano = version * 4 + 17;
    this.modulos = Array.from({ length: this.tamano }, () =>
      new Array<boolean>(this.tamano).fill(false),
    );
    this.esFuncion = Array.from({ length: this.tamano }, () =>
      new Array<boolean>(this.tamano).fill(false),
    );

    this.dibujarPatronesDeFuncion();
    this.dibujarCodewords(codewords);

    let mascara = mascaraForzada;
    if (mascara < 0) {
      let mejorPenalizacion = Infinity;
      for (let i = 0; i < 8; i++) {
        this.aplicarMascara(i);
        this.dibujarBitsDeFormato(i);
        const penalizacion = this.calcularPenalizacion();
        if (penalizacion < mejorPenalizacion) {
          mascara = i;
          mejorPenalizacion = penalizacion;
        }
        this.aplicarMascara(i); // XOR es su propia inversa: deshace la máscara
      }
    }
    this.aplicarMascara(mascara);
    this.dibujarBitsDeFormato(mascara);
  }

  private dibujarPatronesDeFuncion(): void {
    for (let i = 0; i < this.tamano; i++) {
      this.marcarFuncion(6, i, i % 2 === 0);
      this.marcarFuncion(i, 6, i % 2 === 0);
    }

    this.dibujarBuscador(3, 3);
    this.dibujarBuscador(this.tamano - 4, 3);
    this.dibujarBuscador(3, this.tamano - 4);

    const posiciones = posicionesAlineacion(this.version);
    for (let i = 0; i < posiciones.length; i++) {
      for (let j = 0; j < posiciones.length; j++) {
        const esquina =
          (i === 0 && j === 0) ||
          (i === 0 && j === posiciones.length - 1) ||
          (i === posiciones.length - 1 && j === 0);
        if (!esquina) this.dibujarAlineacion(posiciones[i], posiciones[j]);
      }
    }

    this.dibujarBitsDeFormato(0); // provisional; se reescribe con la máscara real
    this.dibujarBitsDeVersion();
  }

  private marcarFuncion(x: number, y: number, oscuro: boolean): void {
    this.modulos[y][x] = oscuro;
    this.esFuncion[y][x] = true;
  }

  private dibujarBuscador(cx: number, cy: number): void {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < this.tamano && y >= 0 && y < this.tamano) {
          this.marcarFuncion(x, y, dist !== 2 && dist !== 4);
        }
      }
    }
  }

  private dibujarAlineacion(cx: number, cy: number): void {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.marcarFuncion(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  private dibujarBitsDeFormato(mascara: number): void {
    const datos = (BITS_FORMATO[this.nivel] << 3) | mascara;
    let resto = datos;
    for (let i = 0; i < 10; i++) resto = (resto << 1) ^ ((resto >>> 9) * 0x537);
    const bits = ((datos << 10) | resto) ^ 0x5412;

    for (let i = 0; i <= 5; i++) this.marcarFuncion(8, i, ((bits >>> i) & 1) !== 0);
    this.marcarFuncion(8, 7, ((bits >>> 6) & 1) !== 0);
    this.marcarFuncion(8, 8, ((bits >>> 7) & 1) !== 0);
    this.marcarFuncion(7, 8, ((bits >>> 8) & 1) !== 0);
    for (let i = 9; i < 15; i++) this.marcarFuncion(14 - i, 8, ((bits >>> i) & 1) !== 0);

    for (let i = 0; i < 8; i++) {
      this.marcarFuncion(this.tamano - 1 - i, 8, ((bits >>> i) & 1) !== 0);
    }
    for (let i = 8; i < 15; i++) {
      this.marcarFuncion(8, this.tamano - 15 + i, ((bits >>> i) & 1) !== 0);
    }
    this.marcarFuncion(8, this.tamano - 8, true); // módulo oscuro fijo
  }

  private dibujarBitsDeVersion(): void {
    if (this.version < 7) return;
    let resto = this.version;
    for (let i = 0; i < 12; i++) resto = (resto << 1) ^ ((resto >>> 11) * 0x1f25);
    const bits = (this.version << 12) | resto;

    for (let i = 0; i < 18; i++) {
      const oscuro = ((bits >>> i) & 1) !== 0;
      const a = this.tamano - 11 + (i % 3);
      const b = Math.floor(i / 3);
      this.marcarFuncion(a, b, oscuro);
      this.marcarFuncion(b, a, oscuro);
    }
  }

  private dibujarCodewords(datos: readonly number[]): void {
    let i = 0;
    for (let derecha = this.tamano - 1; derecha >= 1; derecha -= 2) {
      // La columna 6 es el patrón de tiempo vertical: el recorrido la salta y
      // CONTINÚA desde la 5, no desde la 6. Reasignar la propia variable del
      // bucle (y no una copia) es lo que hace que el siguiente par de columnas
      // sea 3-2 y no 4-3; con una copia, la columna 0 nunca se visita y los
      // últimos codewords quedan mal ubicados.
      if (derecha === 6) derecha = 5;
      for (let vert = 0; vert < this.tamano; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = derecha - j;
          const haciaArriba = ((derecha + 1) & 2) === 0;
          const y = haciaArriba ? this.tamano - 1 - vert : vert;
          if (!this.esFuncion[y][x] && i < datos.length * 8) {
            this.modulos[y][x] = ((datos[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
            i++;
          }
        }
      }
    }
  }

  private aplicarMascara(mascara: number): void {
    for (let y = 0; y < this.tamano; y++) {
      for (let x = 0; x < this.tamano; x++) {
        if (this.esFuncion[y][x]) continue;
        let invertir: boolean;
        switch (mascara) {
          case 0: invertir = (x + y) % 2 === 0; break;
          case 1: invertir = y % 2 === 0; break;
          case 2: invertir = x % 3 === 0; break;
          case 3: invertir = (x + y) % 3 === 0; break;
          case 4: invertir = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: invertir = ((x * y) % 2) + ((x * y) % 3) === 0; break;
          case 6: invertir = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          case 7: invertir = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          default: throw new Error("Máscara QR fuera de rango");
        }
        if (invertir) this.modulos[y][x] = !this.modulos[y][x];
      }
    }
  }

  /** Penalización de la norma: elige la máscara que produce el código más legible. */
  private calcularPenalizacion(): number {
    let resultado = 0;
    const n = this.tamano;

    // Reglas 1 y 3, por filas y por columnas.
    for (let y = 0; y < n; y++) {
      let colorAnterior = this.modulos[y][0];
      let corrida = 1;
      const historial = [0, 0, 0, 0, 0, 0, 0];
      this.agregarCorridaInicial(historial, y, true);
      for (let x = 1; x < n; x++) {
        if (this.modulos[y][x] === colorAnterior) {
          corrida++;
          if (corrida === 5) resultado += PENALIZACION_N1;
          else if (corrida > 5) resultado++;
        } else {
          this.agregarCorrida(historial, corrida);
          if (!colorAnterior) resultado += this.contarPatrones(historial) * PENALIZACION_N3;
          colorAnterior = this.modulos[y][x];
          corrida = 1;
        }
      }
      resultado += this.terminarFila(historial, corrida, colorAnterior) * PENALIZACION_N3;
    }
    for (let x = 0; x < n; x++) {
      let colorAnterior = this.modulos[0][x];
      let corrida = 1;
      const historial = [0, 0, 0, 0, 0, 0, 0];
      for (let y = 1; y < n; y++) {
        if (this.modulos[y][x] === colorAnterior) {
          corrida++;
          if (corrida === 5) resultado += PENALIZACION_N1;
          else if (corrida > 5) resultado++;
        } else {
          this.agregarCorrida(historial, corrida);
          if (!colorAnterior) resultado += this.contarPatrones(historial) * PENALIZACION_N3;
          colorAnterior = this.modulos[y][x];
          corrida = 1;
        }
      }
      resultado += this.terminarFila(historial, corrida, colorAnterior) * PENALIZACION_N3;
    }

    // Regla 2: bloques 2x2 del mismo color.
    for (let y = 0; y < n - 1; y++) {
      for (let x = 0; x < n - 1; x++) {
        const c = this.modulos[y][x];
        if (
          c === this.modulos[y][x + 1] &&
          c === this.modulos[y + 1][x] &&
          c === this.modulos[y + 1][x + 1]
        ) {
          resultado += PENALIZACION_N2;
        }
      }
    }

    // Regla 4: desviación respecto del 50% de módulos oscuros.
    let oscuros = 0;
    for (const fila of this.modulos) for (const celda of fila) if (celda) oscuros++;
    const total = n * n;
    const k = Math.ceil(Math.abs(oscuros * 20 - total * 10) / total) - 1;
    resultado += k * PENALIZACION_N4;
    return resultado;
  }

  private agregarCorridaInicial(historial: number[], _y: number, _esFila: boolean): void {
    // El borde claro que rodea al código cuenta como corrida inicial para la
    // detección del patrón 1:1:3:1:1 pegado al margen.
    historial[0] = 0;
  }

  private agregarCorrida(historial: number[], largo: number): void {
    historial.pop();
    historial.unshift(largo);
  }

  private terminarFila(historial: number[], corrida: number, colorFinal: boolean): number {
    if (colorFinal) {
      this.agregarCorrida(historial, corrida);
      this.agregarCorrida(historial, 0); // margen claro al final
    } else {
      this.agregarCorrida(historial, corrida + this.tamano);
    }
    return this.contarPatrones(historial);
  }

  /** Cuenta apariciones del patrón 1:1:3:1:1 rodeado de 4 módulos claros. */
  private contarPatrones(historial: readonly number[]): number {
    const n = historial[1];
    if (n <= 0) return 0;
    const central =
      historial[2] === n && historial[3] === n * 3 && historial[4] === n && historial[5] === n;
    if (!central) return 0;
    return (historial[0] >= n * 4 ? 1 : 0) + (historial[6] >= n * 4 ? 1 : 0);
  }
}

export interface OpcionesQR {
  /** Nivel de corrección. "M" (15%) es el equilibrio habitual para impresión. */
  nivel?: NivelCorreccion;
  /** Máscara fija (0-7). Por defecto se elige la de menor penalización. */
  mascara?: number;
}

/**
 * Genera la matriz de módulos de un código QR en modo byte (UTF-8).
 *
 * `matriz[y][x] === true` significa módulo oscuro. La matriz NO incluye la zona
 * de silencio: el margen lo agrega quien dibuja, porque su grosor depende del
 * medio (en papel se recomiendan 4 módulos).
 *
 * Lanza si el texto no cabe en la versión 40, que para una URL de verificación
 * es imposible en la práctica (el límite en nivel M supera los 2.300 bytes).
 */
export function generarMatrizQR(texto: string, opciones: OpcionesQR = {}): boolean[][] {
  const nivel = opciones.nivel ?? "M";
  const mascara = opciones.mascara ?? -1;
  const bytes = Array.from(new TextEncoder().encode(texto));

  let version = VERSION_MIN;
  let capacidadBits = 0;
  for (; ; version++) {
    if (version > VERSION_MAX) {
      throw new Error("El texto es demasiado largo para un código QR.");
    }
    capacidadBits = codewordsDeDatos(version, nivel) * 8;
    const usados = 4 + bitsCuentaCaracteres(version) + bytes.length * 8;
    if (usados <= capacidadBits) break;
  }

  const buffer = new BufferBits();
  buffer.agregar(0x4, 4); // indicador de modo byte
  buffer.agregar(bytes.length, bitsCuentaCaracteres(version));
  for (const b of bytes) buffer.agregar(b, 8);

  // Terminador y relleno hasta completar el bloque de datos.
  buffer.agregar(0, Math.min(4, capacidadBits - buffer.largo));
  buffer.agregar(0, (8 - (buffer.largo % 8)) % 8);
  const codewords = buffer.aCodewords();
  for (let relleno = 0xec; codewords.length * 8 < capacidadBits; relleno ^= 0xec ^ 0x11) {
    codewords.push(relleno);
  }

  const constructor = new ConstructorQR(
    version,
    nivel,
    agregarEccEIntercalar(codewords, version, nivel),
    mascara,
  );
  return constructor.modulos;
}

/**
 * Convierte la matriz en una lista de rectángulos oscuros fusionados por filas.
 *
 * Fusionar módulos contiguos reduce de ~1.500 rectángulos a ~300 en un QR
 * típico: menos nodos que procesar al renderizar el PDF y un archivo más liviano,
 * sin ninguna pérdida de fidelidad (el resultado dibujado es idéntico).
 */
export function matrizARectangulos(
  matriz: readonly (readonly boolean[])[],
): { x: number; y: number; ancho: number }[] {
  const rects: { x: number; y: number; ancho: number }[] = [];
  matriz.forEach((fila, y) => {
    let inicio = -1;
    for (let x = 0; x <= fila.length; x++) {
      const oscuro = x < fila.length && fila[x];
      if (oscuro && inicio < 0) inicio = x;
      if (!oscuro && inicio >= 0) {
        rects.push({ x: inicio, y, ancho: x - inicio });
        inicio = -1;
      }
    }
  });
  return rects;
}
