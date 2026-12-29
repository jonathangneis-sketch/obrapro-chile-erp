/** Escala de tiempo del Gantt: cuánto calendario se ve de una vez. */
export type EscalaGantt = "dia" | "semana" | "mes";

export const ESCALAS_GANTT: { id: EscalaGantt; etiqueta: string }[] = [
  { id: "dia", etiqueta: "Días" },
  { id: "semana", etiqueta: "Semanas" },
  { id: "mes", etiqueta: "Meses" },
];

/** Configuración de dhtmlx por escala. En día se sombrean los no laborables; en las otras no caben. */
export const CONFIG_ESCALA: Record<
  EscalaGantt,
  { anchoColumna: number; scales: { unit: string; step: number; format: string }[] }
> = {
  dia: {
    anchoColumna: 36,
    scales: [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "day", step: 1, format: "%d" },
    ],
  },
  semana: {
    anchoColumna: 40,
    scales: [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "week", step: 1, format: "%d" },
    ],
  },
  mes: {
    anchoColumna: 56,
    scales: [
      { unit: "year", step: 1, format: "%Y" },
      { unit: "month", step: 1, format: "%M" },
    ],
  },
};

/** Con la que se abre la obra: la más detallada que deja ver el conjunto. */
export function escalaInicial(inicioISO: string | null, terminoISO: string | null): EscalaGantt {
  if (!inicioISO || !terminoISO) return "dia";
  const dias = (Date.parse(terminoISO) - Date.parse(inicioISO)) / 86_400_000;
  if (!(dias > 31)) return "dia";
  return dias <= 240 ? "semana" : "mes";
}
