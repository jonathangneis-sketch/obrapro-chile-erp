/**
 * ÁLGEBRA LINEAL MÍNIMA — soporte del motor de Análisis Matricial 2D
 * (Método de Rigidez Directa). Sin dependencias externas.
 *
 * Solo lo necesario: multiplicación/transposición de matrices y resolución
 * de sistemas lineales por eliminación Gaussiana con pivoteo parcial.
 */

export function crearMatriz(filas: number, columnas: number): number[][] {
  return Array.from({ length: filas }, () => new Array(columnas).fill(0));
}

export function crearVector(n: number): number[] {
  return new Array(n).fill(0);
}

export function multiplicarMatrices(A: number[][], B: number[][]): number[][] {
  const filasA = A.length;
  const colsA = A[0]?.length ?? 0;
  const colsB = B[0]?.length ?? 0;
  const R = crearMatriz(filasA, colsB);
  for (let i = 0; i < filasA; i++) {
    for (let j = 0; j < colsB; j++) {
      let s = 0;
      for (let k = 0; k < colsA; k++) s += A[i][k] * B[k][j];
      R[i][j] = s;
    }
  }
  return R;
}

export function transponer(A: number[][]): number[][] {
  const filas = A.length;
  const cols = A[0]?.length ?? 0;
  const T = crearMatriz(cols, filas);
  for (let i = 0; i < filas; i++)
    for (let j = 0; j < cols; j++) T[j][i] = A[i][j];
  return T;
}

/**
 * Resuelve el sistema A·x = b mediante eliminación Gaussiana con pivoteo parcial.
 * Lanza error si la matriz es singular (estructura hipostática / mecanismo).
 */
export function resolverSistema(
  Aentrada: number[][],
  bentrada: number[],
): number[] {
  const n = Aentrada.length;
  const A = Aentrada.map((fila) => [...fila]);
  const b = [...bentrada];

  for (let col = 0; col < n; col++) {
    let filaPivote = col;
    let maxVal = Math.abs(A[col][col]);
    for (let f = col + 1; f < n; f++) {
      if (Math.abs(A[f][col]) > maxVal) {
        maxVal = Math.abs(A[f][col]);
        filaPivote = f;
      }
    }
    if (maxVal < 1e-9) {
      throw new Error(
        "Matriz de rigidez singular — la estructura es un mecanismo (apoyos insuficientes o mal dispuestos) o hay elementos con rigidez nula.",
      );
    }
    if (filaPivote !== col) {
      [A[col], A[filaPivote]] = [A[filaPivote], A[col]];
      [b[col], b[filaPivote]] = [b[filaPivote], b[col]];
    }
    for (let f = col + 1; f < n; f++) {
      const factor = A[f][col] / A[col][col];
      if (factor === 0) continue;
      for (let c = col; c < n; c++) A[f][c] -= factor * A[col][c];
      b[f] -= factor * b[col];
    }
  }

  const x = crearVector(n);
  for (let f = n - 1; f >= 0; f--) {
    let s = b[f];
    for (let c = f + 1; c < n; c++) s -= A[f][c] * x[c];
    x[f] = s / A[f][f];
  }
  return x;
}
