const FORMATO_CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});
const FORMATO_CLP_DECIMALES = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const FORMATO_NUMERO = new Intl.NumberFormat("es-CL", {
  maximumFractionDigits: 0,
});
const FORMATO_UF = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const FORMATO_USD = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

function numeroFinito(valor: number | null | undefined): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

/** Pesos chilenos sin decimales. Los faltantes se muestran como «Sin registro». */
export function formatCLP(valor: number | null | undefined): string {
  if (!numeroFinito(valor)) return "Sin registro";
  const signo = valor < 0 ? "-" : "";
  return `${signo}${FORMATO_CLP.format(Math.abs(Math.round(valor)))}`;
}

/** CLP con dos decimales para precios unitarios de cálculo. */
export function formatCLPConDecimales(
  valor: number | null | undefined,
): string {
  if (!numeroFinito(valor)) return "Sin registro";
  const signo = valor < 0 ? "-" : "";
  return `${signo}${FORMATO_CLP_DECIMALES.format(Math.abs(valor))}`;
}

/** Número entero chileno, sin símbolo de moneda. */
export function formatNumeroCL(valor: number | null | undefined): string {
  return numeroFinito(valor)
    ? FORMATO_NUMERO.format(Math.round(valor))
    : "Sin registro";
}

/**
 * Número chileno con decimales fijos y sin símbolo. Se usa para tasas e
 * indicadores que no son moneda ni porcentaje (IF, IG, IIF, días por accidente).
 * Los faltantes se muestran como «Sin registro»; nunca se sustituyen por cero.
 */
export function formatNumeroDecimal(
  valor: number | null | undefined,
  decimales = 1,
): string {
  return numeroFinito(valor)
    ? valor.toLocaleString("es-CL", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales,
      })
    : "Sin registro";
}

/** Abreviatura de millones con coma decimal, propia de la convención chilena. */
export function formatCLPCompacto(valor: number | null | undefined): string {
  if (!numeroFinito(valor)) return "Sin registro";
  const abs = Math.abs(valor);
  if (abs < 1_000_000) return formatCLP(valor);
  const millones = valor / 1_000_000;
  const texto =
    abs < 100_000_000
      ? millones.toLocaleString("es-CL", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : Math.round(millones).toLocaleString("es-CL");
  return `$${texto} M`;
}

/** Unidad de Fomento con dos decimales. */
export function formatUF(valor: number | null | undefined): string {
  return numeroFinito(valor)
    ? `UF ${FORMATO_UF.format(valor)}`
    : "Sin registro";
}

export function formatUSD(valor: number | null | undefined): string {
  return numeroFinito(valor) ? FORMATO_USD.format(valor) : "Sin registro";
}

export function formatMoneda(
  valor: number | null | undefined,
  moneda: "CLP" | "UF" | "USD" = "CLP",
): string {
  if (moneda === "UF") return formatUF(valor);
  if (moneda === "USD") return formatUSD(valor);
  return formatCLP(valor);
}

/**
 * Precio de un recurso del catálogo: pesos con puntos de miles (con decimales
 * solo si el precio los tiene) o UF con dos decimales.
 */
export function formatPrecioRecurso(
  valor: number | null | undefined,
  moneda: "CLP" | "UF",
): string {
  if (moneda === "UF") return formatUF(valor);
  return numeroFinito(valor) && !Number.isInteger(valor)
    ? formatCLPConDecimales(valor)
    : formatCLP(valor);
}

export function formatPorcentaje(
  valor: number | null | undefined,
  decimales = 1,
): string {
  return numeroFinito(valor)
    ? `${valor.toLocaleString("es-CL", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}%`
    : "Sin registro";
}

/**
 * Índice EVM (CPI, SPI) con dos decimales en notación chilena (coma decimal).
 * Ejemplo: 1.05 → "1,05" | null → "—"
 */
export function formatIndiceEVM(valor: number | null | undefined): string {
  return numeroFinito(valor)
    ? valor.toLocaleString("es-CL", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "—";
}
