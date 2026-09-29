import { describe, test, expect } from 'vitest';
import { ElectricalEngine, RICTableroInput } from './electric';

describe('Pruebas del Motor Eléctrico ObraPro Chile (RIC 03 y RIC 04)', () => {

  test('Debe calcular la demanda máxima correcta para Casa Habitación', () => {
    // 4000 W totales:
    // Primeros 3000 W al 100% -> 3000
    // Excedente 1000 W al 35% -> 350
    // Total demandado = 3350 W
    const demanda = ElectricalEngine.calculateDemandedPower(4000, "CASA_HABITACION");
    expect(demanda).toBe(3350);
  });

  test('Debe asignar sección 1.5mm2 y 10A para circuito de iluminación pequeño', () => {
    const input: RICTableroInput = {
      id: "tab1",
      name: "TDA",
      phases: 1,
      circuits: [
        {
          id: "c1",
          name: "ILUM",
          powerWatts: 1000, // Id = 1000 / (220*0.93) = 4.88A
          lengthMeters: 10,
          cantidadCentros: 10,
          type: "ALUMBRADO",
          location: "INTERIOR",
          phases: 1
        }
      ]
    };

    const audit = ElectricalEngine.auditTablero(input);
    const circuitoCalculado = audit.computedTablero.circuits[0];
    const auditRes = audit.circuitResults[0];

    // Seccion mínima para alumbrado = 1.5 mm2
    expect(circuitoCalculado.sectionMm2).toBe(1.5);
    // In >= Id -> disyuntor estándar = 10A
    expect(circuitoCalculado.disyuntorAmp).toBe(10);
    // Verificamos regla de oro: Id < In <= Iz_corregida
    expect(auditRes.reglaOroOk).toBe(true);
  });

  test('Debe agrupar diferenciales como máximo cada 3 circuitos', () => {
    const input: RICTableroInput = {
      id: "tab1",
      name: "TDA",
      phases: 1,
      circuits: Array(4).fill(null).map((_, i) => ({
        id: `c${i}`,
        name: `C${i}`,
        powerWatts: 500,
        lengthMeters: 5,
        cantidadCentros: 2,
        type: "ENCHUFES",
        location: "INTERIOR",
        phases: 1
      }))
    };

    const audit = ElectricalEngine.auditTablero(input);
    // 4 circuitos -> 3 en el primer diferencial, 1 en el segundo diferencial
    expect(audit.computedTablero.diferenciales.length).toBe(2);
    expect(audit.computedTablero.diferenciales[0].circuitIds.length).toBe(3);
    expect(audit.computedTablero.diferenciales[1].circuitIds.length).toBe(1);
  });
});
