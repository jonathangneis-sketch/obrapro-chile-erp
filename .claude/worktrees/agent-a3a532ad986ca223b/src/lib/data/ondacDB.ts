export interface OndacItem {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: 'm3' | 'kg' | 'm2' | 'ml' | 'pza' | 'gl' | 'dia' | 'mes';
  tipoInsumo: 1 | 2 | 3; // 1=Mano Obra, 2=Equipos, 3=Materiales
  precioBase: number;
  porcentajeMerma?: number; // Para tipo 3
  leyesSociales?: number; // Para tipo 1
  desgasteHerramientas?: number; // Para tipo 2
}

export const insumosDB: OndacItem[] = [
  {
    id: "o_001",
    codigo: "HOR-H30",
    descripcion: "Hormigón H30 Bombeable",
    unidad: "m3",
    tipoInsumo: 3,
    precioBase: 85000,
    porcentajeMerma: 0.05
  },
  {
    id: "o_002",
    codigo: "ACE-AT56",
    descripcion: "Acero de Refuerzo AT56-50H",
    unidad: "kg",
    tipoInsumo: 3,
    precioBase: 1100,
    porcentajeMerma: 0.08
  },
  {
    id: "o_003",
    codigo: "TAB-METAL",
    descripcion: "Tabique Metalcon + Volcanita 15mm (Ambas caras)",
    unidad: "m2",
    tipoInsumo: 3,
    precioBase: 18500,
    porcentajeMerma: 0.10
  },
  {
    id: "o_004",
    codigo: "TUB-CU20",
    descripcion: "Tubería Cobre Tipo L 20mm (Sanitario)",
    unidad: "ml",
    tipoInsumo: 3,
    precioBase: 4200,
    porcentajeMerma: 0.05
  },
  {
    id: "o_005",
    codigo: "MO-ALB",
    descripcion: "Mano de Obra: Maestro Albañil de Primera",
    unidad: "dia",
    tipoInsumo: 1,
    precioBase: 45000,
    leyesSociales: 0.45
  },
  {
    id: "o_006",
    codigo: "MO-ELC",
    descripcion: "Mano de Obra: Instalador Eléctrico Autorizado",
    unidad: "dia",
    tipoInsumo: 1,
    precioBase: 60000,
    leyesSociales: 0.45
  },
  {
    id: "o_007",
    codigo: "EQ-BET",
    descripcion: "Arriendo: Betonera Eléctrica 150L",
    unidad: "dia",
    tipoInsumo: 2,
    precioBase: 15000,
    desgasteHerramientas: 0.15
  },
  {
    id: "o_008",
    codigo: "EQ-AND",
    descripcion: "Arriendo: Andamio Metálico (Cuerpo)",
    unidad: "dia",
    tipoInsumo: 2,
    precioBase: 5000,
    desgasteHerramientas: 0.05
  }
];
