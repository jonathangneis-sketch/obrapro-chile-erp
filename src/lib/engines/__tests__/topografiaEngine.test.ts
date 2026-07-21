import { describe, it, expect } from "vitest";
import { TopografiaEngine } from "../topografiaEngine";
import { PuntoTopografico } from "../../domain/topografia/types";

describe("TopografiaEngine", () => {
  describe("calcularPoligono()", () => {
    it("calcula área y perímetro de un cuadrado 10x10", () => {
      const cuadrado: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 100, descripcion: "" },
        { id: "2", norte: 10, este: 0, cota: 100, descripcion: "" },
        { id: "3", norte: 10, este: 10, cota: 100, descripcion: "" },
        { id: "4", norte: 0, este: 10, cota: 100, descripcion: "" },
      ];

      const { area, perimetro } = TopografiaEngine.calcularPoligono(cuadrado);
      expect(area).toBe(100);
      expect(perimetro).toBe(40);
    });

    it("calcula área y perímetro de un triángulo rectángulo 3-4-5", () => {
      // Triángulo con base 3, altura 4. Hipotenusa = 5. Perímetro = 3+4+5 = 12. Área = (3*4)/2 = 6
      const triangulo: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 10, descripcion: "" },
        { id: "2", norte: 4, este: 0, cota: 10, descripcion: "" },
        { id: "3", norte: 0, este: 3, cota: 10, descripcion: "" },
      ];

      const { area, perimetro } = TopografiaEngine.calcularPoligono(triangulo);
      expect(area).toBe(6);
      expect(perimetro).toBe(12);
    });

    it("aplica valor absoluto al área cuando los puntos están en sentido horario", () => {
      // Sentido horario producirá área negativa antes del Math.abs en la fórmula de Shoelace estándar
      const horario: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 100, descripcion: "" },
        { id: "2", norte: 0, este: 10, cota: 100, descripcion: "" },
        { id: "3", norte: 10, este: 10, cota: 100, descripcion: "" },
        { id: "4", norte: 10, este: 0, cota: 100, descripcion: "" },
      ];

      const { area } = TopografiaEngine.calcularPoligono(horario);
      expect(area).toBe(100); // Debe ser positivo
    });

    it("lanza error si se provee un array vacío", () => {
      expect(() => TopografiaEngine.calcularPoligono([])).toThrowError(
        "Se requieren al menos 3 puntos",
      );
    });

    it("lanza error si se proveen menos de 3 puntos", () => {
      const linea: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 100, descripcion: "" },
        { id: "2", norte: 10, este: 0, cota: 100, descripcion: "" },
      ];
      expect(() => TopografiaEngine.calcularPoligono(linea)).toThrowError(
        "Se requieren al menos 3 puntos",
      );
    });
  });

  describe("calcularMovimientoTierras()", () => {
    it("escenario solo corte (cota de terreno > cota rasante en todos los puntos)", () => {
      const puntos: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 110, descripcion: "" }, // promedio cota = 110
        { id: "2", norte: 10, este: 0, cota: 110, descripcion: "" },
        { id: "3", norte: 10, este: 10, cota: 110, descripcion: "" },
      ];
      const rasante = 100;
      const area = 50;
      const esponjamiento = 25; // %

      const res = TopografiaEngine.calcularMovimientoTierras(
        puntos,
        area,
        rasante,
        esponjamiento,
      );

      // Diferencia = 110 - 100 = +10
      // Corte = 10 * 50 = 500
      expect(res.volumenCorteM3).toBe(500);
      expect(res.volumenTerraplenM3).toBe(0);
      expect(res.volumenNetoM3).toBe(500);

      // Botadero = 500 * 1.25 = 625
      expect(res.volumenTransportarM3).toBe(625);
    });

    it("escenario solo terraplén (cota de terreno < cota rasante)", () => {
      const puntos: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 90, descripcion: "" }, // promedio = 90
        { id: "2", norte: 10, este: 0, cota: 90, descripcion: "" },
        { id: "3", norte: 10, este: 10, cota: 90, descripcion: "" },
      ];
      const rasante = 100;
      const area = 50;

      const res = TopografiaEngine.calcularMovimientoTierras(
        puntos,
        area,
        rasante,
        20,
      );

      // Diferencia = 90 - 100 = -10
      // Terraplen = 10 * 50 = 500
      expect(res.volumenCorteM3).toBe(0);
      expect(res.volumenTerraplenM3).toBe(500);
      expect(res.volumenNetoM3).toBe(-500);
      expect(res.volumenTransportarM3).toBe(0); // Nada a botadero si falta tierra
    });

    it("escenario mixto o equilibrado simulado (promedio cota coincide con rasante)", () => {
      const puntos: PuntoTopografico[] = [
        { id: "1", norte: 0, este: 0, cota: 90, descripcion: "" },
        { id: "2", norte: 10, este: 0, cota: 110, descripcion: "" },
        { id: "3", norte: 10, este: 10, cota: 100, descripcion: "" },
      ]; // promedio = 100
      const rasante = 100;
      const area = 50;

      const res = TopografiaEngine.calcularMovimientoTierras(
        puntos,
        area,
        rasante,
      );

      // NOTA (jul-2026): esta expectativa se corrigió para reflejar el
      // método vigente del motor (cálculo por punto, no por promedio
      // previo — ver comentario en calcularMovimientoTierras). Con el
      // método anterior (promediar cotas antes de comparar contra la
      // rasante) este escenario "equilibrado" daba corte=0/terraplén=0
      // porque el promedio de 90/110/100 coincide con la rasante. Pero el
      // método correcto evalúa cada punto: el punto de cota 110 SÍ requiere
      // corte real (166.67 m³) y el de cota 90 SÍ requiere terraplén real
      // (166.67 m³) — ambos se cancelan en el NETO (0), que es lo que en
      // terreno realmente significa "equilibrado": se mueve tierra, pero
      // no hay excedente ni déficit neto. El test anterior validaba el
      // comportamiento del método viejo (ya reemplazado a propósito) y
      // quedó desalineado con el motor actual.
      expect(res.volumenCorteM3).toBe(166.67);
      expect(res.volumenTerraplenM3).toBe(166.67);
      expect(res.volumenNetoM3).toBe(0);
    });
  });
});
