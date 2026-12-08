import { UEH } from "./engines/hydraulic";

export interface CalculationResult {
  diametroSugerido: number;
  uehTotal: UEH; // unidad de equivalencia hidráulica (normativa chilena RIDDA)
  pendienteMinima: string;
  cumple: boolean;
}

/**
 * Realiza cálculos basados en el reglamento RIDDA usando UEH (unidad de equivalencia hidráulica).
 */
export const calcularRIDDA = (
  ueh: UEH,
  tipoTramo: "horizontal" | "vertical",
): CalculationResult => {
  void tipoTramo;
  // Lógica simplificada basada en tablas RIDDA
  let diametro = 40;
  let pendiente = "3%";

  if (ueh > 50) {
    diametro = 110;
    pendiente = "1%";
  } else if (ueh > 15) {
    diametro = 75;
    pendiente = "2%";
  } else if (ueh > 3) {
    diametro = 50;
    pendiente = "3%";
  }

  return {
    diametroSugerido: diametro,
    uehTotal: ueh,
    pendienteMinima: pendiente,
    cumple: true,
  };
};

export const NORMAS_CHILENAS = [
  {
    id: "ridda",
    titulo: "RIDDA",
    desc: "Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado.",
    cat: "Sanitario",
    year: "2021",
  },
  {
    id: "ric",
    titulo: "Pliegos RIC",
    desc: "Reglamento de Seguridad de Instalaciones Eléctricas.",
    cat: "Eléctrico",
    year: "2021",
  },
  {
    id: "oguc",
    titulo: "OGUC",
    desc: "Ordenanza General de Urbanismo y Construcciones.",
    cat: "Urbanismo",
    year: "2023",
  },
  {
    id: "nch430",
    titulo: "NCh 430",
    desc: "Hormigón Armado - Requisitos de diseño y cálculo.",
    cat: "Estructuras",
    year: "2008",
  },
  {
    id: "nch433",
    titulo: "NCh 433",
    desc: "Diseño Sísmico de Edificios.",
    cat: "Estructuras",
    year: "2012",
  },
];
