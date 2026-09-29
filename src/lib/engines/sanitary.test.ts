import { describe, test, expect } from 'vitest';
import { SanitaryEngine, SanitarySegment } from './sanitary';

describe('Pruebas del Motor Sanitario ObraPro Chile', () => {

  test('Debe forzar caudales de excepción según NCh 2485 para 1, 2 y 3 UEH', () => {
    expect(SanitaryEngine.calculateQMP(1)).toBe(8.0);
    expect(SanitaryEngine.calculateQMP(2)).toBe(12.0);
    expect(SanitaryEngine.calculateQMP(3)).toBe(15.0);
  });

  test('Debe calcular mediante Curva de Hunter continua para cargas > 3 UEH', () => {
    const qmpCuatroUeh = SanitaryEngine.calculateQMP(4);
    // Verificamos que se aplique la curva continua y no un salto discreto
    expect(qmpCuatroUeh).toBeGreaterThan(15.0);
  });

  test('Debe descontar pérdidas de carga en el MAP e impactar la presión final', () => {
    const tramosDePrueba: SanitarySegment[] = [
      { id: 't1', tramo: 'MAP - A', artefactoId: 'wc', cantidad: 6, longitudCm: 1000, material: 'PVC', diametroIngresadoMm: 25 }
    ];

    const resultado = SanitaryEngine.auditNetwork("AGUA_FRIA", tramosDePrueba);
    
    // Asumimos presion inicial de 15 m.c.a. Si hay flujo, la presion residual debe ser < 15
    const presionResidualT1 = resultado.segmentsAudit[0].presionResidualMca;
    const perdidaT1 = resultado.segmentsAudit[0].perdidaCargaTramoMca;
    
    expect(presionResidualT1).toBeLessThan(15);
    expect(perdidaT1).toBeGreaterThan(0);
  });
});
