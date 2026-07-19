export interface ElectricalDiagramModel {
  project: {
    name: string;
    owner: string;
    address: string;
    type: string;
  };
  installer: {
    name: string;
    rut: string;
    license: string;
  };
  service: {
    type: "Monofásico" | "Trifásico";
    voltage: number;
    frequency: number;
    shortCircuit: number; // kA
  };
  grounding: {
    electrode: string;
    resistance: number;
  };
  feeder: {
    section: string;
    material: string;
    length: number;
    voltageDrop: number;
  };
  mainBreaker: {
    poles: number;
    amps: number;
    curve: string;
    capacity: number; // kA
  };
  mainDifferential?: {
    poles: number;
    amps: number;
    sensitivity: number; // mA
  };
  circuits: CircuitModel[];
  powerData: {
    installedPowerW: number;
    maxDemandW: number;
    totalCurrent: number;
  };
}

export interface CircuitModel {
  id: number;
  name: string;
  loadType: "Alumbrado" | "Enchufe" | "Mixto" | "Fuerza" | "Clima" | string;
  powerW: number;
  currentA: number;
  breaker: {
    poles: number;
    amps: number;
    curve: string;
    capacity: number; // kA
  };
  differential?: {
    poles: number;
    amps: number;
    sensitivity: number; // mA
  };
  conductor: {
    section: string;
    type: string;
  };
  pipe: string;
  voltageDrop: number;
  length: number;
}
