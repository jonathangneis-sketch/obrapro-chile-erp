/**
 * Cajetín (block de título) del esquema unilineal: proyecto, propietario,
 * profesional, lámina y fecha. Lo que no se declaró se rotula «Sin registro»;
 * nunca se completa con datos supuestos. La fecha llega como parámetro
 * (función pura, sin leer el reloj).
 */

export const SIN_REGISTRO = "Sin registro";

export interface CajetinUnilineal {
  proyecto?: string;
  propietario?: string;
  profesional?: string;
  /** Registro o clase del instalador. */
  registro?: string;
  /** Identificador de lámina, p. ej. «U-01». */
  lamina?: string;
  /** Fecha ya formateada para mostrar. */
  fecha?: string;
}

export interface CampoCajetin {
  etiqueta: string;
  valor: string;
}

const limpio = (v: string | undefined) => {
  const t = (v ?? "").trim();
  return t === "" ? SIN_REGISTRO : t;
};

/** Seis campos en el orden en que se dibujan (3 filas × 2 columnas). */
export function camposCajetin(c: CajetinUnilineal | undefined): CampoCajetin[] {
  const x = c ?? {};
  const profesional =
    limpio(x.profesional) === SIN_REGISTRO
      ? SIN_REGISTRO
      : x.registro?.trim()
        ? `${x.profesional!.trim()} · ${x.registro.trim()}`
        : x.profesional!.trim();
  return [
    { etiqueta: "Proyecto", valor: limpio(x.proyecto) },
    { etiqueta: "Lámina", valor: x.lamina?.trim() || "U-01" },
    { etiqueta: "Propietario", valor: limpio(x.propietario) },
    { etiqueta: "Fecha", valor: limpio(x.fecha) },
    { etiqueta: "Profesional", valor: profesional },
    { etiqueta: "Escala", valor: "Sin escala (esquemático)" },
  ];
}
