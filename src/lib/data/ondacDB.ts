export interface OndacItem {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: 'm3' | 'kg' | 'm2' | 'ml' | 'pza' | 'gl';
  precioMaterial: number;
  precioManoObra: number;
  precioEquipos: number;
}

export const insumosDB: OndacItem[] = [
  {
    id: "o_001",
    codigo: "HOR-H30",
    descripcion: "Hormigón H30 Bombeable",
    unidad: "m3",
    precioMaterial: 85000,
    precioManoObra: 15000,
    precioEquipos: 5000
  },
  {
    id: "o_002",
    codigo: "ACE-AT56",
    descripcion: "Acero de Refuerzo AT56-50H",
    unidad: "kg",
    precioMaterial: 1100,
    precioManoObra: 350,
    precioEquipos: 50
  },
  {
    id: "o_003",
    codigo: "TAB-METAL",
    descripcion: "Tabique Metalcon + Volcanita 15mm (Ambas caras)",
    unidad: "m2",
    precioMaterial: 18500,
    precioManoObra: 12000,
    precioEquipos: 1500
  },
  {
    id: "o_004",
    codigo: "TUB-CU20",
    descripcion: "Tubería Cobre Tipo L 20mm (Sanitario)",
    unidad: "ml",
    precioMaterial: 4200,
    precioManoObra: 2800,
    precioEquipos: 200
  },
  {
    id: "o_005",
    codigo: "CAB-EVA25",
    descripcion: "Cable Cobre Libre Halógenos EVA 2.5 mm2",
    unidad: "ml",
    precioMaterial: 750,
    precioManoObra: 450,
    precioEquipos: 50
  },
  {
    id: "o_006",
    codigo: "PNT-LATX",
    descripcion: "Pintura Látex Interior (2 Manos)",
    unidad: "m2",
    precioMaterial: 3500,
    precioManoObra: 2800,
    precioEquipos: 300
  },
  {
    id: "o_007",
    codigo: "CER-PORC",
    descripcion: "Pavimento Porcelanato Esmaltado 60x60",
    unidad: "m2",
    precioMaterial: 16500,
    precioManoObra: 10000,
    precioEquipos: 1200
  },
  {
    id: "o_008",
    codigo: "CUB-ZINC",
    descripcion: "Cubierta Zinc Alum Acanalado 0.4mm",
    unidad: "m2",
    precioMaterial: 6800,
    precioManoObra: 4500,
    precioEquipos: 800
  }
];
