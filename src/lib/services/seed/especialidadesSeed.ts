import {
  EstadoEspecialidad,
  IngenieriaElectrica,
  IngenieriaSanitaria,
  MecanicaSuelos,
  IngenieriaTopografia
} from "@/types/engineering/especialidades";

const NASA_PROJECT_ID = "licitacion-nasa-001";

export const seedEstadoEspecialidades: EstadoEspecialidad[] = [
  {
    id: "esp-elec-001",
    projectId: NASA_PROJECT_ID,
    modulo: "ELECTRICO",
    estado: "EN_PROCESO",
    fechaAprobacion: null,
    responsableId: "user-ing-01"
  },
  {
    id: "esp-san-001",
    projectId: NASA_PROJECT_ID,
    modulo: "SANITARIO",
    estado: "REVISION",
    fechaAprobacion: null,
    responsableId: "user-ing-02"
  },
  {
    id: "esp-sue-001",
    projectId: NASA_PROJECT_ID,
    modulo: "SUELOS",
    estado: "APROBADO",
    fechaAprobacion: "2026-07-20T14:30:00Z",
    responsableId: "user-ing-03"
  }
];

export const seedIngenieriaElectrica: IngenieriaElectrica = {
  especialidadId: "esp-elec-001",
  projectId: NASA_PROJECT_ID,
  potenciaTotalKw: 250.5,
  factorDemandaAplicado: 0.8,
  cantidadTableros: 4,
  cumpleNormaRic: true,
  requiereEmpalmeTrifasico: true,
  observacionesSec: "Pendiente certificación TE1 para el tablero general."
};

export const seedIngenieriaSanitaria: IngenieriaSanitaria = {
  especialidadId: "esp-san-001",
  projectId: NASA_PROJECT_ID,
  totalUehAlcantarillado: 450,
  caudalMaximoProbableLps: 15.2,
  diametroMatrizPrincipalMm: 110,
  presionRedMca: 25,
  cumpleNch2485: true
};

export const seedMecanicaSuelos: MecanicaSuelos = {
  especialidadId: "esp-sue-001",
  projectId: NASA_PROJECT_ID,
  clasificacionUscs: "GW",
  limiteLiquido: 25,
  limitePlasticoValido3mm: true,
  indicePlasticidad: 10,
  capacidadSoporteEstaticaKgcm2: 3.5,
  selloFundacionMetros: -2.5,
  napaFreaticaMetros: null
};

export const seedIngenieriaTopografia: IngenieriaTopografia = {
  especialidadId: "esp-top-001",
  projectId: NASA_PROJECT_ID,
  volumenCorteM3: 1200.5,
  volumenRellenoM3: 450.0,
  porcentajeEsponjamiento: 25,
  distanciaBotaderoKm: 15.5,
  requiereEntibacion: true
};
