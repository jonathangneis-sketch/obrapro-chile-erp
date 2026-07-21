/**
 * RIC - Reglamento de Instalaciones de Consumo de Energía Eléctrica
 * Pliegos Técnicos Normativos SEC.
 */

export const RIC_TABLES = {
  CONDUCTORES: [
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°14AWG",
      amp: 25,
      sec: 2.08,
      r: 0.00861,
      de: 3.0,
    },
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°12AWG",
      amp: 30,
      sec: 3.31,
      r: 0.00543,
      de: 3.5,
    },
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°10AWG",
      amp: 40,
      sec: 5.26,
      r: 0.00341,
      de: 4.0,
    },
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°8AWG",
      amp: 55,
      sec: 8.37,
      r: 0.00214,
      de: 5.3,
    },
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°6AWG",
      amp: 75,
      sec: 13.3,
      r: 0.00138,
      de: 6.2,
    },
    {
      cod: "THHN_FLEX",
      tipo: "THHN Flex",
      cal: "N°4AWG",
      amp: 95,
      sec: 21.2,
      r: 0.000865,
      de: 7.8,
    },
  ],
  TUBERIAS: [
    { nom: '3/4" PVC/EMT', di: 19.1 },
    { nom: '1" PVC/EMT', di: 25.4 },
    { nom: '1¼" PVC/EMT', di: 31.8 },
    { nom: '1½" PVC/EMT', di: 38.1 },
    { nom: '2" PVC/EMT', di: 50.8 },
  ],
  DISYUNTORES: [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250],
  LIMITES: {
    CAIDA_TENSION_ALIMENTADOR: 3.0, // 3% según RIC 03
    CAIDA_TENSION_SUBALIMENTADOR: 2.0, // 2% según RIC 03
    FACTOR_POTENCIA_MIN: 0.93,
  },
} as const;
